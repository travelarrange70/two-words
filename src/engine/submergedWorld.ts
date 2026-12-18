import * as THREE from 'three';
import { geoToWorld3D } from './spatialIndex';

type GeoCoordinates = Parameters<typeof geoToWorld3D>[0];

interface BuildingRecord {
  id: number | string;
  name?: string;
  type?: string;
  lat: number;
  lon: number;
  height?: number;
  levels?: number;
}

const SEABED_Y = -14;
const STREET_Y = -11.5;

/**
 * Renders the submerged real-world street network and buildings beneath the
 * translucent anime ocean (y < 0), strictly anchored to true GPS coordinates.
 */
export class SubmergedWorldManager {
  public readonly group = new THREE.Group();
  private streetsGroup = new THREE.Group();
  private buildingsGroup = new THREE.Group();
  private loadedKey = '';

  constructor() {
    this.group.name = 'SubmergedRealWorld';
    this.group.add(this.streetsGroup);
    this.group.add(this.buildingsGroup);

    // Deep seabed plane so underwater streets & buildings have high contrast
    const seabedGeo = new THREE.PlaneGeometry(2400, 2400);
    seabedGeo.rotateX(-Math.PI / 2);
    const seabedMat = new THREE.MeshBasicMaterial({
      color: 0x05182b,
    });
    const seabed = new THREE.Mesh(seabedGeo, seabedMat);
    seabed.position.y = SEABED_Y;
    this.group.add(seabed);
  }

  public async loadAroundOrigin(origin: GeoCoordinates): Promise<void> {
    const key = `${origin.latitude.toFixed(3)},${origin.longitude.toFixed(3)}`;
    if (this.loadedKey === key) return;
    this.loadedKey = key;

    await Promise.allSettled([
      this.loadSubmergedBuildings(origin),
      this.loadSubmergedStreets(origin),
    ]);
  }

  private async loadSubmergedBuildings(origin: GeoCoordinates): Promise<void> {
    let buildings: BuildingRecord[] = [];
    try {
      const resp = await fetch(
        `/api/buildings?lat=${origin.latitude}&lon=${origin.longitude}&radius=600`
      );
      if (resp.ok) {
        const data = (await resp.json()) as { buildings?: BuildingRecord[] };
        buildings = data.buildings ?? [];
      }
    } catch {
      // Fall back to procedural submerged city skyline below
    }

    if (buildings.length === 0) {
      const step = 0.00055;
      let idx = 0;
      for (let gx = -3; gx <= 3; gx++) {
        for (let gz = -3; gz <= 3; gz++) {
          if (gx === 0 && gz === 0) continue;
          idx++;
          buildings.push({
            id: `sub_city_${idx}`,
            name: `Sunken District ${idx}`,
            type: idx % 3 === 0 ? 'commercial' : 'residential',
            lat: origin.latitude + gz * step,
            lon: origin.longitude + gx * step,
            height: 22 + ((idx * 17) % 58),
          });
        }
      }
    }

    this.clearGroup(this.buildingsGroup);

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x164e63,
      emissive: 0x0e7490,
      emissiveIntensity: 0.55,
      roughness: 0.55,
      metalness: 0.2,
    });
    const roofBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.85,
    });

    // Strict GPS anchoring (AGENTS.md): always project against the true origin.
    const anchorOrigin = origin;

    for (const b of buildings) {
      const pos = geoToWorld3D(
        { latitude: b.lat, longitude: b.lon },
        anchorOrigin
      );
      const rawH = b.height ?? (b.levels ? b.levels * 3.2 : 18);
      // Keep buildings submerged below y = 0 water surface
      const h = Math.min(12.2, Math.max(3.2, rawH * 0.16));
      const footprint = b.type === 'commercial' || b.type === 'office' ? 14 : 10;

      const mesh = new THREE.Mesh(boxGeo, wallMat);
      mesh.scale.set(footprint, h, footprint);
      mesh.position.set(pos.x, SEABED_Y + h / 2, pos.z);
      this.buildingsGroup.add(mesh);

      const roofCap = new THREE.Mesh(boxGeo, roofBeaconMat);
      roofCap.scale.set(footprint * 0.65, 0.35, footprint * 0.65);
      roofCap.position.set(pos.x, SEABED_Y + h + 0.18, pos.z);
      this.buildingsGroup.add(roofCap);

      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), edgeMat);
      edges.scale.copy(mesh.scale);
      edges.position.copy(mesh.position);
      this.buildingsGroup.add(edges);
    }
  }

  private async loadSubmergedStreets(origin: GeoCoordinates): Promise<void> {
    const { latitude: lat, longitude: lon } = origin;
    const d = 0.0045; // ~500m radius
    const query = `[out:json][timeout:8];way["highway"](${lat - d},${lon - d},${lat + d},${lon + d});out geom;`;

    try {
      const resp = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        body: `data=${encodeURIComponent(query)}`,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      if (!resp.ok) throw new Error(`Overpass ${resp.status}`);
      const data = (await resp.json()) as {
        elements?: Array<{ geometry?: Array<{ lat: number; lon: number }> }>;
      };
      const ways = (data.elements ?? []).filter((e) => (e.geometry?.length ?? 0) >= 2);
      if (ways.length === 0) throw new Error('No OSM ways');

      this.renderStreetPolylines(
        ways.map((w) => w.geometry!.map((pt) => ({ lat: pt.lat, lon: pt.lon }))),
        origin
      );
    } catch {
      // Offline/rate-limited fallback: GPS-anchored street grid around origin
      const fallbackWays: Array<Array<{ lat: number; lon: number }>> = [];
      const step = 0.0012;
      for (let i = -3; i <= 3; i++) {
        fallbackWays.push([
          { lat: lat + i * step, lon: lon - 3 * step },
          { lat: lat + i * step, lon: lon + 3 * step },
        ]);
        fallbackWays.push([
          { lat: lat - 3 * step, lon: lon + i * step },
          { lat: lat + 3 * step, lon: lon + i * step },
        ]);
      }
      this.renderStreetPolylines(fallbackWays, origin);
    }
  }

  private renderStreetPolylines(
    ways: Array<Array<{ lat: number; lon: number }>>,
    origin: GeoCoordinates
  ): void {
    this.clearGroup(this.streetsGroup);
    const positions: number[] = [];

    for (const way of ways) {
      for (let i = 0; i < way.length - 1; i++) {
        const a = geoToWorld3D({ latitude: way[i].lat, longitude: way[i].lon }, origin);
        const b = geoToWorld3D({ latitude: way[i + 1].lat, longitude: way[i + 1].lon }, origin);
        positions.push(a.x, STREET_Y, a.z, b.x, STREET_Y, b.z);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
    });
    this.streetsGroup.add(new THREE.LineSegments(geo, mat));
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      const child = g.children[0];
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      g.remove(child);
    }
  }

  public dispose(): void {
    this.clearGroup(this.buildingsGroup);
    this.clearGroup(this.streetsGroup);
    this.clearGroup(this.group);
    this.group.removeFromParent();
  }
}
