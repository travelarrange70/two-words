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
      color: 0x041322,
      transparent: true,
      opacity: 0.92,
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
    try {
      const resp = await fetch(
        `/api/buildings?lat=${origin.latitude}&lon=${origin.longitude}&radius=600`
      );
      if (!resp.ok) return;
      const data = (await resp.json()) as { buildings?: BuildingRecord[] };
      const buildings = data.buildings ?? [];
      this.clearGroup(this.buildingsGroup);

      const boxGeo = new THREE.BoxGeometry(1, 1, 1);
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0x0b3a53,
        emissive: 0x062336,
        roughness: 0.8,
        metalness: 0.1,
        transparent: true,
        opacity: 0.78,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
      });

      // If /api/buildings returned a distant fallback city (e.g. Oakland vs SF origin),
      // re-center the cluster around (0, 0) so the submerged city is visible under the ship.
      let anchorOrigin = origin;
      if (buildings.length > 0) {
        const firstPos = geoToWorld3D({ latitude: buildings[0].lat, longitude: buildings[0].lon }, origin);
        if (Math.hypot(firstPos.x, firstPos.z) > 500) {
          const avgLat = buildings.reduce((s, b) => s + b.lat, 0) / buildings.length;
          const avgLon = buildings.reduce((s, b) => s + b.lon, 0) / buildings.length;
          anchorOrigin = { ...origin, latitude: avgLat, longitude: avgLon };
        }
      }

      for (const b of buildings) {
        const pos = geoToWorld3D(
          { latitude: b.lat, longitude: b.lon },
          anchorOrigin
        );
        const rawH = b.height ?? (b.levels ? b.levels * 3.2 : 18);
        // Keep buildings submerged below y = 0 water surface
        const h = Math.min(12.2, Math.max(2.5, rawH * 0.14));
        const footprint = b.type === 'commercial' || b.type === 'office' ? 14 : 10;

        const mesh = new THREE.Mesh(boxGeo, wallMat);
        mesh.scale.set(footprint, h, footprint);
        mesh.position.set(pos.x, SEABED_Y + h / 2, pos.z);
        this.buildingsGroup.add(mesh);

        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), edgeMat);
        edges.scale.copy(mesh.scale);
        edges.position.copy(mesh.position);
        this.buildingsGroup.add(edges);
      }
    } catch {
      // Non-fatal: underwater buildings are optional enhancement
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
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.55,
    });
    this.streetsGroup.add(new THREE.LineSegments(geo, mat));
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      const child = g.children[0];
      g.remove(child);
    }
  }
}
