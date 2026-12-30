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

export const WATER_LEVEL_Y = 0;
export const MID_LEVEL_Y = -60;
export const SEABED_Y = -120;
export const BUILDING_BASE_Y = SEABED_Y;
export const STREET_Y = SEABED_Y + 0.15;

interface StreetSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  dx: number;
  dz: number;
  length: number;
  angle: number;
}

interface SubmergedCar {
  segIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  laneOffset: number;
}

const _carDummy = new THREE.Object3D();

/**
 * Renders the submerged real-world street network and buildings beneath the
 * translucent anime ocean (y < 0), strictly anchored to true GPS coordinates.
 */
export class SubmergedWorldManager {
  public readonly group = new THREE.Group();
  private streetsGroup = new THREE.Group();
  private buildingsGroup = new THREE.Group();
  private trafficGroup = new THREE.Group();
  private midLevelGroup = new THREE.Group();
  private streetSegments: StreetSegment[] = [];
  private cars: SubmergedCar[] = [];
  private carMesh: THREE.InstancedMesh | null = null;
  private loadedKey = '';

  constructor() {
    this.group.name = 'SubmergedRealWorld';
    this.group.add(this.streetsGroup);
    this.group.add(this.buildingsGroup);
    this.group.add(this.trafficGroup);
    this.group.add(this.midLevelGroup);

    // Deep seabed plane so underwater streets & buildings have high contrast
    const seabedGeo = new THREE.PlaneGeometry(2400, 2400);
    seabedGeo.rotateX(-Math.PI / 2);
    const seabedMat = new THREE.MeshBasicMaterial({
      color: 0x05182b,
    });
    const seabed = new THREE.Mesh(seabedGeo, seabedMat);
    seabed.position.y = SEABED_Y;
    this.group.add(seabed);

    this.buildMidLevelWorld();
  }

  /**
   * Builds the navigable mid-water Twilight Shelf at y = MID_LEVEL_Y (-60),
   * sitting halfway between the ocean surface (y = 0) and the sunken city floor (y = -120).
   */
  private buildMidLevelWorld(): void {
    this.midLevelGroup.name = 'MidWaterTwilightShelf';

    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.42,
      roughness: 0.35,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });
    const neonLineMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.9,
    });

    // Central mid-water ring plaza
    const ringGeo = new THREE.RingGeometry(42, 72, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, deckMat);
    ringMesh.position.y = MID_LEVEL_Y - 1.2;
    this.midLevelGroup.add(ringMesh);

    const innerRimGeo = new THREE.TorusGeometry(42, 0.35, 8, 64);
    innerRimGeo.rotateX(Math.PI / 2);
    const innerRim = new THREE.Mesh(innerRimGeo, neonLineMat);
    innerRim.position.y = MID_LEVEL_Y - 1.1;
    this.midLevelGroup.add(innerRim);

    const outerRimGeo = new THREE.TorusGeometry(72, 0.45, 8, 64);
    outerRimGeo.rotateX(Math.PI / 2);
    const outerRim = new THREE.Mesh(outerRimGeo, neonLineMat);
    outerRim.position.y = MID_LEVEL_Y - 1.1;
    this.midLevelGroup.add(outerRim);

    // 4 cardinal submerged aqua-highways extending out from the mid-water ring
    const roadGeo = new THREE.PlaneGeometry(18, 260);
    roadGeo.rotateX(-Math.PI / 2);
    const railGeo = new THREE.BoxGeometry(0.4, 0.4, 260);
    const archGeo = new THREE.TorusGeometry(10, 0.5, 8, 24, Math.PI);

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const arm = new THREE.Group();
      arm.rotation.y = angle;

      const road = new THREE.Mesh(roadGeo, deckMat);
      road.position.set(0, MID_LEVEL_Y - 1.2, -200);
      arm.add(road);

      const leftRail = new THREE.Mesh(railGeo, neonLineMat);
      leftRail.position.set(-9, MID_LEVEL_Y - 1.0, -200);
      arm.add(leftRail);

      const rightRail = new THREE.Mesh(railGeo, neonLineMat);
      rightRail.position.set(9, MID_LEVEL_Y - 1.0, -200);
      arm.add(rightRail);

      for (const dist of [100, 180, 260]) {
        const arch = new THREE.Mesh(archGeo, beaconMat);
        arch.position.set(0, MID_LEVEL_Y - 1.2, -dist);
        arm.add(arch);
      }

      this.midLevelGroup.add(arm);
    }

    // Floating mid-water navigation buoys/lanterns for depth landmarks
    const buoyGeo = new THREE.OctahedronGeometry(2.2, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 === 0 ? 115 : 165;
      const buoy = new THREE.Mesh(buoyGeo, beaconMat);
      buoy.position.set(Math.cos(a) * r, MID_LEVEL_Y + 4 + (i % 3) * 5, Math.sin(a) * r);
      this.midLevelGroup.add(buoy);
    }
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
      color: 0x0f3b4c,
      emissive: 0x0e7490,
      emissiveIntensity: 0.28,
      roughness: 0.55,
      metalness: 0.2,
    });
    const roofBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.55,
    });

    // Strict GPS anchoring (AGENTS.md): always project against the true origin.
    const anchorOrigin = origin;
    const count = buildings.length;
    const bodyInstanced = new THREE.InstancedMesh(boxGeo, wallMat, count);
    const roofInstanced = new THREE.InstancedMesh(boxGeo, roofBeaconMat, count);
    const sharedEdgesGeo = new THREE.EdgesGeometry(boxGeo);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const b = buildings[i];
      const pos = geoToWorld3D(
        { latitude: b.lat, longitude: b.lon },
        anchorOrigin
      );
      const rawH = b.height ?? (b.levels ? b.levels * 3.5 : 24);
      // Scale real-world GPS buildings to impressive full height while staying submerged below y = 0
      const maxSubmergedH = Math.abs(SEABED_Y) - 10;
      const h = Math.min(maxSubmergedH, Math.max(12, rawH * 0.85));
      const footprint = b.type === 'commercial' || b.type === 'office' ? 18 : 12;

      dummy.position.set(pos.x, BUILDING_BASE_Y + h / 2, pos.z);
      dummy.scale.set(footprint, h, footprint);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bodyInstanced.setMatrixAt(i, dummy.matrix);
      const isCommercial = b.type === 'commercial' || b.type === 'office';
      bodyInstanced.setColorAt(
        i,
        new THREE.Color(isCommercial ? 0x155e75 : 0x0f3b4c)
      );

      dummy.position.set(pos.x, BUILDING_BASE_Y + h + 0.18, pos.z);
      dummy.scale.set(footprint * 0.65, 0.35, footprint * 0.65);
      dummy.updateMatrix();
      roofInstanced.setMatrixAt(i, dummy.matrix);
      roofInstanced.setColorAt(
        i,
        new THREE.Color(h >= 36 ? 0x38bdf8 : 0x0284c7)
      );

      // Keep crisp outlines only on taller landmark towers, reusing one EdgesGeometry
      if (h >= 36) {
        const edges = new THREE.LineSegments(sharedEdgesGeo, edgeMat);
        edges.scale.set(footprint, h, footprint);
        edges.position.set(pos.x, BUILDING_BASE_Y + h / 2, pos.z);
        this.buildingsGroup.add(edges);
      }
    }

    bodyInstanced.instanceMatrix.needsUpdate = true;
    roofInstanced.instanceMatrix.needsUpdate = true;
    if (bodyInstanced.instanceColor) bodyInstanced.instanceColor.needsUpdate = true;
    if (roofInstanced.instanceColor) roofInstanced.instanceColor.needsUpdate = true;
    this.buildingsGroup.add(bodyInstanced);
    this.buildingsGroup.add(roofInstanced);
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
    this.clearGroup(this.trafficGroup);
    this.streetSegments = [];
    this.cars = [];
    this.carMesh = null;
    const positions: number[] = [];

    for (const way of ways) {
      for (let i = 0; i < way.length - 1; i++) {
        const a = geoToWorld3D({ latitude: way[i].lat, longitude: way[i].lon }, origin);
        const b = geoToWorld3D({ latitude: way[i + 1].lat, longitude: way[i + 1].lon }, origin);
        positions.push(a.x, STREET_Y, a.z, b.x, STREET_Y, b.z);
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const length = Math.hypot(dx, dz);
        if (length > 6) {
          this.streetSegments.push({
            ax: a.x,
            az: a.z,
            bx: b.x,
            bz: b.z,
            dx,
            dz,
            length,
            angle: Math.atan2(dx, dz),
          });
        }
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

    this.spawnSubmergedTraffic();
  }

  private spawnSubmergedTraffic(): void {
    if (this.streetSegments.length === 0) return;
    const carCount = Math.min(80, Math.max(24, this.streetSegments.length * 2));
    const carGeo = new THREE.BoxGeometry(1.6, 0.9, 3.4);
    const carMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mesh = new THREE.InstancedMesh(carGeo, carMat, carCount);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const palette = [
      new THREE.Color(0xfef08a), // warm headlights yellow
      new THREE.Color(0x38bdf8), // cyan hover-car
      new THREE.Color(0xfb7185), // coral taillight
      new THREE.Color(0x34d399), // emerald
      new THREE.Color(0xfbbf24), // amber
    ];

    for (let i = 0; i < carCount; i++) {
      const segIdx = i % this.streetSegments.length;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      this.cars.push({
        segIdx,
        t: (i * 0.37) % 1,
        dir,
        speed: 8 + (i % 5) * 3.2,
        laneOffset: dir === 1 ? 1.4 : -1.4,
      });
      mesh.setColorAt(i, palette[i % palette.length]);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    this.carMesh = mesh;
    this.trafficGroup.add(mesh);
    this.update(0);
  }

  public update(dt: number): void {
    if (!this.carMesh || this.cars.length === 0 || this.streetSegments.length === 0) return;
    const clampedDt = Math.min(dt, 0.1);

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const seg = this.streetSegments[car.segIdx];
      car.t += (car.dir * car.speed * clampedDt) / seg.length;
      if (car.t > 1) {
        car.t = 1;
        car.dir = -1;
        car.laneOffset = -1.4;
      } else if (car.t < 0) {
        car.t = 0;
        car.dir = 1;
        car.laneOffset = 1.4;
      }

      const nx = -seg.dz / seg.length;
      const nz = seg.dx / seg.length;
      const x = seg.ax + seg.dx * car.t + nx * car.laneOffset;
      const z = seg.az + seg.dz * car.t + nz * car.laneOffset;

      _carDummy.position.set(x, STREET_Y + 0.55, z);
      _carDummy.rotation.set(0, car.dir === 1 ? seg.angle : seg.angle + Math.PI, 0);
      _carDummy.updateMatrix();
      this.carMesh.setMatrixAt(i, _carDummy.matrix);
    }
    this.carMesh.instanceMatrix.needsUpdate = true;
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
    this.clearGroup(this.trafficGroup);
    this.clearGroup(this.midLevelGroup);
    this.clearGroup(this.group);
    this.group.removeFromParent();
  }
}
