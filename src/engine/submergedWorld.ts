import * as THREE from 'three';
import { geoToWorld3D } from './spatialIndex';
import { applyAnimeRimLighting, createToonGradientMap } from './shipRenderer';

type GeoCoordinates = Parameters<typeof geoToWorld3D>[0];

/** Buildings keep full detail (bodies + roof caps + edge outlines) inside this camera radius. */
export const BUILDING_LOD_RADIUS_M = 220;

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

export interface DepthAtmosphere {
  fogColor: THREE.Color;
  fogDensity: number;
  hemiIntensity: number;
}

interface DepthBand {
  depthY: number;
  fogColor: string;
  fogDensity: number;
  hemiIntensity: number;
}

/** Smooth 0m (surface) / -60m (Twilight Shelf) / -120m (seabed) strata for fog + ambient light. */
const DEPTH_BANDS: readonly DepthBand[] = [
  { depthY: 0, fogColor: '#082f49', fogDensity: 0.0, hemiIntensity: 1.15 },
  { depthY: -60, fogColor: '#082f49', fogDensity: 0.006, hemiIntensity: 0.9 },
  { depthY: -120, fogColor: '#030e1a', fogDensity: 0.016, hemiIntensity: 0.8 },
];

const _bandA = new THREE.Color();
const _bandB = new THREE.Color();

/**
 * Samples the depth-band atmosphere at the camera's world Y, easing smoothly across the
 * three strata. Writes into `out` so the per-frame call allocates nothing.
 */
export function sampleDepthAtmosphere(cameraY: number, out: DepthAtmosphere): DepthAtmosphere {
  const y = Math.min(0, cameraY);
  let lower = DEPTH_BANDS[0];
  let upper = DEPTH_BANDS[DEPTH_BANDS.length - 1];
  for (let i = 0; i < DEPTH_BANDS.length - 1; i++) {
    const a = DEPTH_BANDS[i];
    const b = DEPTH_BANDS[i + 1];
    if (y <= a.depthY && y >= b.depthY) {
      lower = a;
      upper = b;
      break;
    }
  }
  const span = upper.depthY - lower.depthY;
  const t = THREE.MathUtils.clamp(span === 0 ? 0 : (y - lower.depthY) / span, 0, 1);
  const smooth = t * t * (3 - 2 * t);
  _bandA.set(lower.fogColor);
  _bandB.set(upper.fogColor);
  out.fogColor.copy(_bandA).lerp(_bandB, smooth);
  out.fogDensity = THREE.MathUtils.lerp(lower.fogDensity, upper.fogDensity, smooth);
  out.hemiIntensity = THREE.MathUtils.lerp(lower.hemiIntensity, upper.hemiIntensity, smooth);
  return out;
}

interface BuildingLayout {
  x: number;
  z: number;
  h: number;
  footprint: number;
}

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
  private causticMaterial: THREE.ShaderMaterial | null = null;
  private causticTime = 0;
  private buildingLayout: BuildingLayout[] = [];
  private edgeEntries: Array<{ mesh: THREE.LineSegments; index: number }> = [];
  private roofInstanced: THREE.InstancedMesh | null = null;
  private lodKey = '';
  private camera: THREE.Camera | null = null;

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

    this.buildCaustics();

    this.buildMidLevelWorld();
  }

  /**
   * Procedural scrolling caustics on the seabed (y = SEABED_Y). Pure shader math — no
   * external textures — with a gentle vertex offset so the floor reads as an undulating
   * surface instead of a flat unlit disc. Additive and depth-writes-off, so it never
   * occludes the street geometry beneath it.
   */
  private buildCaustics(): void {
    const SEGS = 64;
    const geo = new THREE.PlaneGeometry(2400, 2400, SEGS, SEGS);
    geo.rotateX(-Math.PI / 2);

    const causticField = `
      float causticField(vec2 uv, float time) {
        vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
        vec2 i = p;
        float c = 1.0;
        float inten = 0.005;
        for (int n = 0; n < 5; n++) {
          float t = time * (1.0 - (3.5 / float(n + 1)));
          i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
          c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
        }
        c /= 5.0;
        c = 1.17 - pow(c, 1.4);
        return pow(abs(c), 8.0);
      }
    `;

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x0a3346) },
        uShallowColor: { value: new THREE.Color(0x1b7f9e) },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;

        ${causticField}

        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          float c = causticField(world.xz * 0.045, uTime * 0.16);
          world.y += c * 0.45; // subtle vertex offset
          vWorldPos = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        varying vec3 vWorldPos;

        ${causticField}

        void main() {
          float c = causticField(vWorldPos.xz * 0.045, uTime * 0.16);
          vec3 color = mix(uDeepColor, uShallowColor, smoothstep(0.35, 1.0, c));
          gl_FragColor = vec4(color * (0.04 + 0.35 * c), 1.0);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const caustics = new THREE.Mesh(geo, mat);
    caustics.position.y = SEABED_Y + 0.06;
    caustics.renderOrder = 1;
    this.group.add(caustics);
    this.causticMaterial = mat;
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
    const beaconMat = applyAnimeRimLighting(
      new THREE.MeshToonMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.6,
        gradientMap: createToonGradientMap(),
      }),
      '#a5f3fc',
      0.75
    );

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
    this.buildingLayout.length = 0;
    this.edgeEntries.length = 0;
    this.lodKey = '';

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const toonGradient = createToonGradientMap();
    const wallMat = applyAnimeRimLighting(
      new THREE.MeshToonMaterial({
        color: 0x0f3b4c,
        emissive: 0x0e7490,
        emissiveIntensity: 0.25,
        gradientMap: toonGradient,
      }),
      '#7dd3fc',
      0.55
    );
    const landmarkWallMat = applyAnimeRimLighting(
      new THREE.MeshToonMaterial({
        color: 0x0e7490,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.85,
        gradientMap: toonGradient,
      }),
      '#a5f3fc',
      0.7
    );
    const roofMat = applyAnimeRimLighting(
      new THREE.MeshToonMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.35,
        gradientMap: toonGradient,
      }),
      '#bae6fd',
      0.6
    );
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.55,
    });

    // Strict GPS anchoring (AGENTS.md): always project against the true origin.
    const anchorOrigin = origin;
    const count = buildings.length;
    const layouts: BuildingLayout[] = [];
    const isLandmark: boolean[] = [];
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
      layouts.push({ x: pos.x, z: pos.z, h, footprint });
      isLandmark.push(h >= 36 || b.type === 'commercial' || b.type === 'office');
    }
    this.buildingLayout.push(...layouts);

    const normalIndices: number[] = [];
    const landmarkIndices: number[] = [];
    layouts.forEach((_, i) => (isLandmark[i] ? landmarkIndices : normalIndices).push(i));

    // Base walls are dim (0.25 emissive); tall/commercial towers get a separate bright
    // instanced pass so depth cues still compress at the seabed.
    const bodyInstanced = new THREE.InstancedMesh(boxGeo, wallMat, normalIndices.length);
    const landmarkInstanced = new THREE.InstancedMesh(boxGeo, landmarkWallMat, landmarkIndices.length);
    const roofInstanced = new THREE.InstancedMesh(boxGeo, roofMat, count);
    this.roofInstanced = roofInstanced;
    const sharedEdgesGeo = new THREE.EdgesGeometry(boxGeo);

    const placeBody = (
      target: THREE.InstancedMesh,
      slot: number,
      index: number,
      bright: boolean
    ): void => {
      const l = layouts[index];
      dummy.position.set(l.x, BUILDING_BASE_Y + l.h / 2, l.z);
      dummy.scale.set(l.footprint, l.h, l.footprint);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      target.setMatrixAt(slot, dummy.matrix);
      target.setColorAt(slot, new THREE.Color(bright ? 0x155e75 : 0x0f3b4c));
    };

    normalIndices.forEach((index, slot) => placeBody(bodyInstanced, slot, index, false));
    landmarkIndices.forEach((index, slot) => placeBody(landmarkInstanced, slot, index, true));

    for (let i = 0; i < count; i++) {
      const l = layouts[i];
      dummy.position.set(l.x, BUILDING_BASE_Y + l.h + 0.18, l.z);
      dummy.scale.set(l.footprint * 0.65, 0.35, l.footprint * 0.65);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      roofInstanced.setMatrixAt(i, dummy.matrix);
      roofInstanced.setColorAt(i, new THREE.Color(l.h >= 36 ? 0x38bdf8 : 0x0284c7));
    }

    // Keep crisp outlines only on taller landmark towers, reusing one EdgesGeometry
    for (let i = 0; i < count; i++) {
      if (layouts[i].h < 36) continue;
      const l = layouts[i];
      const edges = new THREE.LineSegments(sharedEdgesGeo, edgeMat);
      edges.scale.set(l.footprint, l.h, l.footprint);
      edges.position.set(l.x, BUILDING_BASE_Y + l.h / 2, l.z);
      this.buildingsGroup.add(edges);
      this.edgeEntries.push({ mesh: edges, index: i });
    }

    bodyInstanced.instanceMatrix.needsUpdate = true;
    landmarkInstanced.instanceMatrix.needsUpdate = true;
    roofInstanced.instanceMatrix.needsUpdate = true;
    if (bodyInstanced.instanceColor) bodyInstanced.instanceColor.needsUpdate = true;
    if (landmarkInstanced.instanceColor) landmarkInstanced.instanceColor.needsUpdate = true;
    if (roofInstanced.instanceColor) roofInstanced.instanceColor.needsUpdate = true;
    this.buildingsGroup.add(bodyInstanced);
    this.buildingsGroup.add(landmarkInstanced);
    this.buildingsGroup.add(roofInstanced);

    // Full detail until the first LOD pass (the camera drives the tier switch).
    roofInstanced.count = count;
    for (const entry of this.edgeEntries) entry.mesh.visible = true;
    this.updateLod();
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

  public setCamera(camera: THREE.Camera): void {
    this.camera = camera;
  }

  /**
   * 2-tier LOD: inside BUILDING_LOD_RADIUS_M buildings keep roofs + edge outlines, at or
   * beyond it only bodies are drawn. Geometry is never deleted — the roof instance count and
   * the edge visibility flags are re-evaluated against the camera each frame.
   */
  private updateLod(): void {
    const camera = this.camera;
    const roofInstanced = this.roofInstanced;
    if (!camera || !roofInstanced) return;
    const cam = camera.position;
    const dists: number[] = new Array(this.buildingLayout.length);
    const nearIndices: number[] = [];
    for (let i = 0; i < this.buildingLayout.length; i++) {
      const l = this.buildingLayout[i];
      const dist = Math.hypot(l.x - cam.x, l.z - cam.z);
      dists[i] = dist;
      if (dist < BUILDING_LOD_RADIUS_M) nearIndices.push(i);
    }
    const key = nearIndices.join(',');
    if (key === this.lodKey) return;
    this.lodKey = key;

    const dummy = new THREE.Object3D();
    for (let j = 0; j < nearIndices.length; j++) {
      const l = this.buildingLayout[nearIndices[j]];
      dummy.position.set(l.x, BUILDING_BASE_Y + l.h + 0.18, l.z);
      dummy.scale.set(l.footprint * 0.65, 0.35, l.footprint * 0.65);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      roofInstanced.setMatrixAt(j, dummy.matrix);
    }
    roofInstanced.count = nearIndices.length;
    roofInstanced.instanceMatrix.needsUpdate = true;
    for (const entry of this.edgeEntries) {
      entry.mesh.visible = dists[entry.index] < BUILDING_LOD_RADIUS_M;
    }
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.1);
    this.causticTime += clampedDt;
    if (this.causticMaterial) {
      this.causticMaterial.uniforms.uTime.value = this.causticTime;
    }
    this.updateLod();
    if (!this.carMesh || this.cars.length === 0 || this.streetSegments.length === 0) return;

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
