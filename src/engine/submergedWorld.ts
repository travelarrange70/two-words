import * as THREE from 'three';
import { geoToWorld3D, haversineMeters } from './spatialIndex';
import { applyAnimeRimLighting, createToonGradientMap } from './shipRenderer';
import { MID_LEVEL_Y, SEABED_Y, STREET_Y } from './depthConstants';
import { MidWaterLife } from './midWaterLife';

export { MID_LEVEL_Y, SEA_LEVEL_Y, SEABED_Y, STREET_Y } from './depthConstants';

type GeoCoordinates = Parameters<typeof geoToWorld3D>[0];

/** Buildings keep full detail (bodies + roof caps + edge outlines) inside this camera radius. */
export const BUILDING_LOD_RADIUS_M = 220;

/** Radius of the map survey around the player. */
export const SURVEY_RADIUS_M = 600;

/** Re-survey once the player drifts this far from the centre of the loaded survey. */
export const RELOAD_RADIUS_M = 350;

/** Vertical layout of the submerged layers (see depthConstants.ts for the shared values). */
export const ROAD_Y = STREET_Y;
export const PARK_Y = STREET_Y - 0.09;
export const CAR_Y = STREET_Y + 0.55;

const METERS_PER_DEG_LAT = 111320;
const MAX_STREET_ROUTES = 1200;
const MAX_PARK_POLYGONS = 200;

interface BuildingRecord {
  id: number | string;
  name?: string;
  type?: string;
  lat: number;
  lon: number;
  height?: number;
  levels?: number;
}

interface GeoPoint {
  lat: number;
  lon: number;
}

interface StreetRoute {
  points: GeoPoint[];
  highway?: string;
}

interface ParkPolygon {
  points: GeoPoint[];
  kind?: string;
}

interface BuildingResult {
  records: BuildingRecord[];
  ok: boolean;
}

interface TerrainData {
  streets: StreetRoute[];
  parks: ParkPolygon[];
}

interface TerrainResult extends TerrainData {
  ok: boolean;
}

export type SubmergedDataStatus = 'idle' | 'loading' | 'ready' | 'partial' | 'offline';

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

/** Width of the road ribbon for each OSM highway class. */
const ROAD_WIDTH_M: Record<string, number> = {
  motorway: 9,
  motorway_link: 5,
  trunk: 8,
  trunk_link: 5,
  primary: 7,
  primary_link: 4.5,
  secondary: 6,
  secondary_link: 4,
  tertiary: 5,
  tertiary_link: 3.5,
  unclassified: 3.6,
  residential: 3.4,
  living_street: 3,
  service: 2.4,
  pedestrian: 2.6,
  track: 2,
  path: 1.6,
  footway: 1.6,
  cycleway: 1.8,
  steps: 1.4,
  road: 3.4,
};

const DEFAULT_ROAD_WIDTH_M = 3;

/** Park style → colours, so real parks read as vegetation instead of grey fill. */
const PARK_COLORS: Record<string, number> = {
  park: 0x1d6b52,
  garden: 0x256b4a,
  nature_reserve: 0x173f2e,
  playground: 0x6b5a2b,
  grass: 0x2b6b45,
  meadow: 0x2f6b45,
  grassland: 0x2b6b45,
  recreation_ground: 0x3b6b3f,
  village_green: 0x2b6b45,
  forest: 0x173f2e,
  wood: 0x1b4533,
  scrub: 0x24452f,
};

const PARK_TAG_RULES: ReadonlyArray<{ matches: (tags: Record<string, string>) => boolean; kind: string }> = [
  { matches: (t) => t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'nature_reserve' || t.leisure === 'playground', kind: 'park' },
  { matches: (t) => t.landuse === 'grass' || t.landuse === 'meadow' || t.landuse === 'recreation_ground' || t.landuse === 'village_green' || t.landuse === 'grassland', kind: 'grass' },
  { matches: (t) => t.landuse === 'forest' || t.natural === 'wood' || t.natural === 'scrub', kind: 'forest' },
  { matches: (t) => t.place === 'park', kind: 'park' },
];

function classifyPark(tags: Record<string, string>): string | null {
  for (const rule of PARK_TAG_RULES) if (rule.matches(tags)) return rule.kind;
  return null;
}

/** Overpass bbox for a radius around a coordinate, cos(lat)-corrected for longitude. */
function bboxForRadius(lat: number, lon: number, radiusM: number): string {
  const dLat = radiusM / METERS_PER_DEG_LAT;
  const dLng = radiusM / (METERS_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
  return `(${lat - dLat},${lon - dLng},${lat + dLat},${lon + dLng})`;
}

async function overpassJson(query: string, timeoutMs = 25000): Promise<{ elements?: Array<Record<string, any>> }> {
  const resp = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    // Overpass/nginx rejects requests without a descriptive UA (406 Not Acceptable).
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      'User-Agent': 'TwoWords/1.0',
    },
    body: `data=${encodeURIComponent(query)}`,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!resp.ok) throw new Error(`Overpass responded ${resp.status}`);
  return (await resp.json()) as { elements?: Array<Record<string, any>> };
}

/**
 * Real buildings from the backend (which caches/serves OSM data). Returns null when the
 * endpoint is unreachable so the caller can fall back to a direct Overpass query.
 * A response with zero buildings is still a valid answer (open water), not a failure.
 */
async function fetchBuildingsFromServer(
  origin: GeoCoordinates,
  radiusM: number
): Promise<BuildingRecord[] | null> {
  try {
    const resp = await fetch(
      `/api/buildings?lat=${encodeURIComponent(String(origin.latitude))}&lon=${encodeURIComponent(String(origin.longitude))}&radius=${radiusM}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as { buildings?: BuildingRecord[] };
    if (!Array.isArray(data?.buildings)) return null;
    return data.buildings.filter(
      (b): b is BuildingRecord =>
        Boolean(b) && Number.isFinite(b?.lat) && Number.isFinite(b?.lon)
    );
  } catch {
    return null;
  }
}

/** Direct Overpass building query (CORS is open) used when the backend is unavailable. */
async function fetchBuildingsFromOverpass(
  origin: GeoCoordinates,
  radiusM: number
): Promise<BuildingRecord[]> {
  const query = `[out:json][timeout:25];way["building"]${bboxForRadius(
    origin.latitude,
    origin.longitude,
    radiusM
  )};out center tags;`;
  const data = await overpassJson(query);
  const buildings: BuildingRecord[] = [];
  for (const el of data.elements ?? []) {
    const center = el.center;
    const tags = (el.tags ?? {}) as Record<string, string>;
    if (!center || !Number.isFinite(center.lat) || !Number.isFinite(center.lon)) continue;
    const levels = Number.parseInt(tags['building:levels'] ?? '', 10);
    const parsedHeight = Number.parseFloat(tags.height ?? '');
    const height =
      Number.isFinite(parsedHeight) && parsedHeight > 0
        ? parsedHeight
        : Number.isFinite(levels) && levels > 0
          ? levels * 3.5
          : 12;
    buildings.push({
      id: el.id,
      name: tags.name,
      type: tags.building,
      lat: center.lat,
      lon: center.lon,
      height,
      levels: Number.isFinite(levels) && levels > 0 ? levels : undefined,
    });
  }
  return buildings;
}

/** Streets + real park polygons in one Overpass pass (ways with geometry). */
async function fetchTerrainFromOverpass(
  origin: GeoCoordinates,
  radiusM: number
): Promise<TerrainData> {
  const bbox = bboxForRadius(origin.latitude, origin.longitude, radiusM);
  const query = `[out:json][timeout:30];
(
  way["highway"]${bbox};
  way["leisure"~"^(park|garden|nature_reserve|playground)$"]${bbox};
  way["landuse"~"^(grass|forest|meadow|recreation_ground|village_green|grassland)$"]${bbox};
  way["natural"~"^(wood|scrub|grassland)$"]${bbox};
  way["place"="park"]${bbox};
);
out geom;`;
  const data = await overpassJson(query);

  const streets: StreetRoute[] = [];
  const parks: ParkPolygon[] = [];
  for (const el of data.elements ?? []) {
    const raw = el.geometry;
    if (!Array.isArray(raw) || raw.length < 2) continue;
    const points: GeoPoint[] = [];
    for (const p of raw) {
      if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) points.push({ lat: p.lat, lon: p.lon });
    }
    if (points.length < 2) continue;
    const tags = (el.tags ?? {}) as Record<string, string>;
    if (tags.highway && !/^(proposed|construction|abandoned|razed)$/i.test(tags.highway)) {
      streets.push({ points, highway: tags.highway });
    } else {
      const kind = classifyPark(tags);
      if (kind) parks.push({ points, kind });
    }
  }
  return { streets: streets.slice(0, MAX_STREET_ROUTES), parks: parks.slice(0, MAX_PARK_POLYGONS) };
}

function toGeoCoordinates(point: GeoPoint): GeoCoordinates {
  return { latitude: point.lat, longitude: point.lon, altitudeMeters: 0 };
}

function distanceToOriginMeters(
  origin: GeoCoordinates,
  lat: number,
  lon: number
): number {
  return haversineMeters(
    { latitude: origin.latitude, longitude: origin.longitude, altitudeMeters: 0 },
    { latitude: lat, longitude: lon, altitudeMeters: 0 }
  );
}

async function loadBuildingRecords(origin: GeoCoordinates): Promise<BuildingResult> {
  const fromServer = await fetchBuildingsFromServer(origin, SURVEY_RADIUS_M);
  const serverUsable = Boolean(
    fromServer && fromServer.some((b) => distanceToOriginMeters(origin, b.lat, b.lon) <= SURVEY_RADIUS_M + 75)
  );
  if (serverUsable) return { records: fromServer as BuildingRecord[], ok: true };

  try {
    const records = await fetchBuildingsFromOverpass(origin, SURVEY_RADIUS_M);
    return {
      records: records.filter((b) => distanceToOriginMeters(origin, b.lat, b.lon) <= SURVEY_RADIUS_M + 75),
      ok: true,
    };
  } catch {
    // Never invent buildings: if both sources fail, leave the layer empty instead.
    return { records: [], ok: false };
  }
}

async function loadTerrain(origin: GeoCoordinates): Promise<TerrainResult> {
  try {
    return { ...(await fetchTerrainFromOverpass(origin, SURVEY_RADIUS_M)), ok: true };
  } catch {
    return { streets: [], parks: [], ok: false };
  }
}

function decimateRing(points: GeoPoint[], maxPoints: number): GeoPoint[] {
  if (points.length <= maxPoints) return points;
  const step = points.length / maxPoints;
  const out: GeoPoint[] = [];
  for (let i = 0; i < points.length; i += Math.max(1, Math.floor(step))) out.push(points[i]);
  const last = points[points.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

function signedArea(points: Array<{ x: number; y: number }>): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

/**
 * Renders the submerged real-world street network and buildings beneath the
 * translucent anime ocean (y < 0), strictly anchored to true GPS coordinates.
 *
 * Data is real OSM/Overpass content (buildings via the backend, streets+parks via
 * Overpass). If a source is unavailable the corresponding layer stays empty — the
 * manager never substitutes procedural "Sunken District" blocks or fake street grids.
 */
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

/** Smooth 0m (surface) / MID_LEVEL_Y (Twilight Shelf) / SEABED_Y (seabed) strata for fog + ambient light. */
const DEPTH_BANDS: readonly DepthBand[] = [
  { depthY: 0, fogColor: '#082f49', fogDensity: 0.0, hemiIntensity: 1.15 },
  { depthY: MID_LEVEL_Y, fogColor: '#082f49', fogDensity: 0.0035, hemiIntensity: 0.9 },
  { depthY: SEABED_Y, fogColor: '#030e1a', fogDensity: 0.009, hemiIntensity: 0.8 },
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

export class SubmergedWorldManager {
  public readonly group = new THREE.Group();
  private streetsGroup = new THREE.Group();
  private buildingsGroup = new THREE.Group();
  private trafficGroup = new THREE.Group();
  private parksGroup = new THREE.Group();
  private midLevelGroup = new THREE.Group();
  private streetSegments: StreetSegment[] = [];
  private cars: SubmergedCar[] = [];
  private carMesh: THREE.InstancedMesh | null = null;
  private loadedOrigin: GeoCoordinates | null = null;
  private loadToken = 0;
  private inflightKey = '';
  private lastAttemptAt = 0;
  private lastStatus: SubmergedDataStatus = 'idle';
  private midLevelDeck: THREE.Mesh | null = null;
  private midWaterLife: MidWaterLife | null = null;
  private parkMeshCount = 0;
  private parkMaterials = new Map<string, THREE.MeshStandardMaterial>();
  private causticMaterial: THREE.ShaderMaterial | null = null;
  private causticTime = 0;
  private buildingLayout: BuildingLayout[] = [];
  private edgeEntries: Array<{ mesh: THREE.LineSegments; index: number }> = [];
  private roofInstanced: THREE.InstancedMesh | null = null;
  private lodKey = '';
  private camera: THREE.Camera | null = null;

  /**
   * Retry cooldown after a failed survey so an offline backend does not get hammered
   * by every GPS tick. Tests can set it to 0.
   */
  public retryCooldownMs = 10_000;

  /** Called whenever the survey status changes (loading/ready/partial/offline). */
  public onDataStatus: ((status: SubmergedDataStatus, message: string) => void) | null = null;

  constructor() {
    this.group.name = 'SubmergedRealWorld';
    this.group.add(this.streetsGroup);
    this.group.add(this.buildingsGroup);
    this.group.add(this.trafficGroup);
    this.group.add(this.parksGroup);
    this.group.add(this.midLevelGroup);

    // Deep seabed plane so underwater streets & buildings have high contrast
    const seabedGeo = new THREE.PlaneGeometry(2400, 2400);
    seabedGeo.rotateX(-Math.PI / 2);
    const seabedMat = new THREE.MeshBasicMaterial({ color: 0x05182b });
    const seabed = new THREE.Mesh(seabedGeo, seabedMat);
    seabed.position.y = SEABED_Y;
    this.group.add(seabed);

    this.buildCaustics();

    this.buildMidLevelWorld();
  }

  get status(): SubmergedDataStatus {
    return this.lastStatus;
  }

  get buildingCount(): number {
    return this.buildingLayout.length;
  }

  /** Read-only copy of the placed building layouts (x/z/h/footprint) for tests/debug. */
  get buildingLayoutSnapshot(): ReadonlyArray<{ x: number; z: number; h: number; footprint: number }> {
    return this.buildingLayout;
  }

  get streetSegmentCount(): number {
    return this.streetSegments.length;
  }

  get parkCount(): number {
    return this.parkMeshCount;
  }

  /** Height of the mid-level shelf deck (should stay below the -60m dive waypoint). */
  get midLevelDeckY(): number {
    return this.midLevelDeck ? this.midLevelDeck.position.y : Number.NaN;
  }

  get isMidLevelNavigable(): boolean {
    return this.midLevelGroup.userData.navigable === true;
  }

  private setStatus(status: SubmergedDataStatus, message: string): void {
    if (this.lastStatus === status) return;
    this.lastStatus = status;
    this.onDataStatus?.(status, message);
  }

  public async loadAroundOrigin(origin: GeoCoordinates): Promise<void> {
    if (this.loadedOrigin && haversineMeters(this.loadedOrigin, origin) < RELOAD_RADIUS_M) return;
    if (this.inflightKey) return;
    if (!this.loadedOrigin && this.lastAttemptAt && Date.now() - this.lastAttemptAt < this.retryCooldownMs) {
      return;
    }

    this.inflightKey = 'survey';
    const token = ++this.loadToken;
    this.setStatus('loading', 'Surveying submerged map data (OSM/Overpass)…');

    try {
      const [buildings, terrain] = await Promise.all([
        loadBuildingRecords(origin),
        loadTerrain(origin),
      ]);
      if (token !== this.loadToken) return;

      if (buildings.ok) this.applyBuildings(buildings.records, origin);
      if (terrain.ok) this.applyTerrain(terrain, origin);

      const anyOk = buildings.ok || terrain.ok;
      if (anyOk) this.loadedOrigin = { ...origin };

      if (!buildings.ok && !terrain.ok) {
        this.setStatus('offline', 'No live map data for this area — submerged layers left empty.');
      } else if (buildings.ok && terrain.ok) {
        this.setStatus(
          'ready',
          `Submerged map: ${buildings.records.length} buildings, ${terrain.streets.length} street routes, ${terrain.parks.length} parks.`
        );
      } else {
        this.setStatus('partial', 'Partial map data: one submerged layer is unavailable.');
      }
    } finally {
      if (token === this.loadToken) this.inflightKey = '';
      this.lastAttemptAt = Date.now();
    }
  }

  private applyBuildings(records: BuildingRecord[], origin: GeoCoordinates): void {
    this.clearGroup(this.buildingsGroup);
    this.buildingLayout.length = 0;
    this.edgeEntries.length = 0;
    this.lodKey = '';
    this.roofInstanced = null;

    if (records.length === 0) return;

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
    const count = records.length;
    const layouts: BuildingLayout[] = [];
    const isLandmark: boolean[] = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const b = records[i];
      const pos = geoToWorld3D({ latitude: b.lat, longitude: b.lon }, anchorOrigin);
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
      dummy.position.set(l.x, SEABED_Y + l.h / 2, l.z);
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
      dummy.position.set(l.x, SEABED_Y + l.h + 0.18, l.z);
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
      edges.position.set(l.x, SEABED_Y + l.h / 2, l.z);
      this.buildingsGroup.add(edges);
      this.edgeEntries.push({ mesh: edges, index: i });
    }

    bodyInstanced.instanceMatrix.needsUpdate = true;
    landmarkInstanced.instanceMatrix.needsUpdate = true;
    roofInstanced.instanceMatrix.needsUpdate = true;
    if (bodyInstanced.instanceColor) bodyInstanced.instanceColor.needsUpdate = true;
    if (landmarkInstanced.instanceColor) landmarkInstanced.instanceColor.needsUpdate = true;
    if (roofInstanced.instanceColor) roofInstanced.instanceColor.needsUpdate = true;
    if (normalIndices.length > 0) this.buildingsGroup.add(bodyInstanced);
    if (landmarkIndices.length > 0) this.buildingsGroup.add(landmarkInstanced);
    this.buildingsGroup.add(roofInstanced);

    // Full detail until the first LOD pass (the camera drives the tier switch).
    roofInstanced.count = count;
    for (const entry of this.edgeEntries) entry.mesh.visible = true;
    this.updateLod();
  }

  private applyTerrain(terrain: TerrainResult, origin: GeoCoordinates): void {
    this.renderStreetRoutes(terrain.streets, origin);
    this.renderParks(terrain.parks, origin);
  }

  private renderStreetRoutes(routes: StreetRoute[], origin: GeoCoordinates): void {
    this.clearGroup(this.streetsGroup);
    this.clearGroup(this.trafficGroup);
    this.streetSegments = [];
    this.cars = [];
    this.carMesh = null;

    const ribbonPositions: number[] = [];
    const centerlinePositions: number[] = [];

    for (const route of routes) {
      for (let i = 0; i < route.points.length - 1; i++) {
        const a = geoToWorld3D(toGeoCoordinates(route.points[i]), origin);
        const b = geoToWorld3D(toGeoCoordinates(route.points[i + 1]), origin);
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const length = Math.hypot(dx, dz);
        if (length < 4) continue;

        const nx = -dz / length;
        const nz = dx / length;
        const half = (ROAD_WIDTH_M[route.highway ?? ''] ?? DEFAULT_ROAD_WIDTH_M) / 2;

        // Flat asphalt ribbon (two triangles) so streets read as surfaces, not hairlines.
        ribbonPositions.push(
          a.x - nx * half, ROAD_Y, a.z - nz * half,
          a.x + nx * half, ROAD_Y, a.z + nz * half,
          b.x + nx * half, ROAD_Y, b.z + nz * half,
          a.x - nx * half, ROAD_Y, a.z - nz * half,
          b.x + nx * half, ROAD_Y, b.z + nz * half,
          b.x - nx * half, ROAD_Y, b.z - nz * half
        );
        // Faint cyan centre-line keeps the cartographic look.
        centerlinePositions.push(a.x, ROAD_Y + 0.05, a.z, b.x, ROAD_Y + 0.05, b.z);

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

    if (ribbonPositions.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPositions, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshBasicMaterial({ color: 0x0d2b3a, side: THREE.DoubleSide });
      this.streetsGroup.add(new THREE.Mesh(geo, mat));

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(centerlinePositions, 3));
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.35,
      });
      this.streetsGroup.add(new THREE.LineSegments(lineGeo, lineMat));
    }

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

  private renderParks(parks: ParkPolygon[], origin: GeoCoordinates): void {
    this.clearGroup(this.parksGroup);
    this.parkMeshCount = 0;
    if (parks.length === 0) return;

    for (const park of parks.slice(0, MAX_PARK_POLYGONS)) {
      const ring = decimateRing(park.points, 220);
      if (ring.length < 3) continue;

      // Build the shape in (x, -z) so that after rotateX(-PI/2) it lands in the XZ
      // plane with an upward normal and unmirrored coordinates.
      const flat: Array<{ x: number; y: number }> = [];
      for (const p of ring) {
        const w = geoToWorld3D(toGeoCoordinates(p), origin);
        flat.push({ x: w.x, y: -w.z });
      }
      if (flat.length > 1 && flat[0].x === flat[flat.length - 1].x && flat[0].y === flat[flat.length - 1].y) {
        flat.pop();
      }
      if (flat.length < 3) continue;
      if (signedArea(flat) < 0) flat.reverse();

      const shape = new THREE.Shape();
      shape.moveTo(flat[0].x, flat[0].y);
      for (let i = 1; i < flat.length; i++) shape.lineTo(flat[i].x, flat[i].y);
      shape.closePath();

      const geo = new THREE.ShapeGeometry(shape, 1);
      geo.rotateX(-Math.PI / 2);

      let mat = this.parkMaterials.get(park.kind ?? 'park');
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: PARK_COLORS[park.kind ?? 'park'] ?? PARK_COLORS.park,
          emissive: 0x06231b,
          emissiveIntensity: 0.7,
          roughness: 1,
          metalness: 0,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.96,
        });
        this.parkMaterials.set(park.kind ?? 'park', mat);
      }

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = PARK_Y;
      mesh.name = `park_${this.parkCount}`;
      this.parksGroup.add(mesh);
      this.parkMeshCount++;
    }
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
   *
   * The deck is a low, translucent ruin at MID_LEVEL_Y - 2 so the -60m dive waypoint
   * clears it with 2m to spare, and the group is flagged non-solid/navigable: there is
   * no collision volume in the submerged world, so the boat can pass through the ruin
   * when diving deeper and continue to the -120m floor.
   */
  private buildMidLevelWorld(): void {
    this.midLevelGroup.name = 'MidWaterTwilightShelf';
    this.midLevelGroup.userData.navigable = true;
    this.midWaterLife = new MidWaterLife();
    this.midLevelGroup.add(this.midWaterLife.group);

    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.3,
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

    // Central mid-water ring plaza (2m below the -60m waypoint, non-solid).
    const deckY = MID_LEVEL_Y - 2;
    const ringGeo = new THREE.RingGeometry(42, 72, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, deckMat);
    ringMesh.position.y = deckY;
    ringMesh.name = 'TwilightShelfDeck';
    this.midLevelDeck = ringMesh;
    this.midLevelGroup.add(ringMesh);

    const innerRimGeo = new THREE.TorusGeometry(42, 0.35, 8, 64);
    innerRimGeo.rotateX(Math.PI / 2);
    const innerRim = new THREE.Mesh(innerRimGeo, neonLineMat);
    innerRim.position.y = deckY + 0.1;
    this.midLevelGroup.add(innerRim);

    const outerRimGeo = new THREE.TorusGeometry(72, 0.45, 8, 64);
    outerRimGeo.rotateX(Math.PI / 2);
    const outerRim = new THREE.Mesh(outerRimGeo, neonLineMat);
    outerRim.position.y = deckY + 0.1;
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
      road.position.set(0, deckY, -200);
      arm.add(road);

      const leftRail = new THREE.Mesh(railGeo, neonLineMat);
      leftRail.position.set(-9, deckY + 0.2, -200);
      arm.add(leftRail);

      const rightRail = new THREE.Mesh(railGeo, neonLineMat);
      rightRail.position.set(9, deckY + 0.2, -200);
      arm.add(rightRail);

      for (const dist of [100, 180, 260]) {
        const arch = new THREE.Mesh(archGeo, beaconMat);
        arch.position.set(0, deckY, -dist);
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
      dummy.position.set(l.x, SEABED_Y + l.h + 0.18, l.z);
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
    this.midWaterLife?.update(clampedDt);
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

      _carDummy.position.set(x, CAR_Y, z);
      _carDummy.rotation.set(0, car.dir === 1 ? seg.angle : seg.angle + Math.PI, 0);
      _carDummy.updateMatrix();
      this.carMesh.setMatrixAt(i, _carDummy.matrix);
    }
    this.carMesh.instanceMatrix.needsUpdate = true;
  }

  private clearGroup(g: THREE.Group): void {
    // Shared geometries/materials (e.g. one EdgesGeometry for many towers) must only be
    // disposed once, otherwise the first disposal frees a buffer still referenced elsewhere.
    const disposedGeometry = new Set<THREE.BufferGeometry>();
    const disposedMaterial = new Set<THREE.Material>();
    while (g.children.length > 0) {
      const child = g.children[0];
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.LineSegments) {
          if (obj.geometry && !disposedGeometry.has(obj.geometry)) {
            disposedGeometry.add(obj.geometry);
            obj.geometry.dispose();
          }
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const material of materials) {
            if (material && !disposedMaterial.has(material)) {
              disposedMaterial.add(material);
              material.dispose();
            }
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
    this.clearGroup(this.parksGroup);
    this.midWaterLife?.dispose();
    this.midWaterLife = null;
    this.clearGroup(this.midLevelGroup);
    this.clearGroup(this.group);
    this.group.removeFromParent();
    this.causticMaterial = null;
    this.roofInstanced = null;
    this.parkMaterials.clear();
  }
}