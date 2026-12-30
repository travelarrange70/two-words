import { GameEntity, GeoCoord, Item, MapNode, SpawnPoint, Vec3 } from './types';

const EARTH_RADIUS_M = 6378137;
const DEG_TO_RAD = Math.PI / 180;

/**
 * Converts a target GPS coordinate to local Three.js meters relative to `origin`.
 * +X = East, +Y = Up (altitude delta), -Z = North (right-handed Three.js).
 */
export function geoToLocal3D(target: GeoCoord, origin: GeoCoord): Vec3 {
  const dLat = (target.lat - origin.lat) * DEG_TO_RAD;
  const dLng = (target.lng - origin.lng) * DEG_TO_RAD;
  const meanLatRad = ((target.lat + origin.lat) * 0.5) * DEG_TO_RAD;

  const eastMeters = dLng * Math.cos(meanLatRad) * EARTH_RADIUS_M;
  const northMeters = dLat * EARTH_RADIUS_M;
  const upMeters = (target.altitude ?? 0) - (origin.altitude ?? 0);

  return {
    x: eastMeters,
    y: upMeters,
    z: -northMeters,
  };
}

/** Haversine distance in meters between two GPS coordinates. */
export function haversineMeters(a: GeoCoord, b: GeoCoord): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function offsetGeo(origin: GeoCoord, eastM: number, northM: number): GeoCoord {
  const dLat = (northM / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLng =
    (eastM / (EARTH_RADIUS_M * Math.cos(origin.lat * DEG_TO_RAD))) * (180 / Math.PI);
  return {
    lat: origin.lat + dLat,
    lng: origin.lng + dLng,
    altitude: 0,
  };
}

/**
 * Generates dynamic entities within a 1 km radius of `origin`
 * (keeping at least 6 within 100 m so the initial view is populated).
 */
export function generateMockEntities(origin: GeoCoord, count = 24): GameEntity[] {
  const entities: GameEntity[] = [];
  const itemTypes: Item['itemType'][] = ['beacon', 'relic', 'medkit', 'battery'];
  const rarities: Item['rarity'][] = ['common', 'rare', 'epic'];
  const nodeTypes: MapNode['nodeType'][] = ['relay', 'shrine', 'port'];
  const teams: SpawnPoint['teamOwner'][] = ['corsairs', 'vanguard', 'aegis', 'neutral'];

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    const distanceM = i < 6 ? 18 + Math.random() * 72 : 120 + Math.random() * 880;
    const eastM = Math.cos(angle) * distanceM;
    const northM = Math.sin(angle) * distanceM;
    const geo = offsetGeo(origin, eastM, northM);
    const worldPos = geoToLocal3D(geo, origin);
    const id = `ent_${i + 1}`;
    const bucket = i % 3;

    if (bucket === 0) {
      const sp: SpawnPoint = {
        id,
        kind: 'spawn_point',
        name: `Sector Gate ${i + 1}`,
        geo,
        worldPos,
        state: 'active',
        radiusMeters: 15,
        cooldownUntil: 0,
        teamOwner: teams[i % teams.length],
        waveIntervalSec: 30 + (i % 4) * 15,
        dangerLevel: ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5,
        metadata: { activeWaves: 1 },
      };
      entities.push(sp);
    } else if (bucket === 1) {
      const itemType = itemTypes[i % itemTypes.length];
      const item: Item = {
        id,
        kind: 'item',
        name: `${itemType.toUpperCase()} #${i + 1}`,
        geo,
        worldPos,
        state: 'active',
        radiusMeters: 6,
        cooldownUntil: 0,
        itemType,
        rarity: rarities[i % rarities.length],
        value: 25 * ((i % 4) + 1),
        metadata: { pickupable: true },
      };
      entities.push(item);
    } else {
      const nodeType = nodeTypes[i % nodeTypes.length];
      const node: MapNode = {
        id,
        kind: 'map_node',
        name: `${nodeType.toUpperCase()} Node ${i + 1}`,
        geo,
        worldPos,
        state: i % 6 === 2 ? 'cooldown' : 'active',
        radiusMeters: 12,
        cooldownUntil: i % 6 === 2 ? Date.now() + 60_000 : 0,
        nodeType,
        linkedIds: [],
        metadata: { signalStrength: 0.75 },
      };
      entities.push(node);
    }
  }

  const nodeIds = entities.filter((e) => e.kind === 'map_node').map((e) => e.id);
  for (const e of entities) {
    if (e.kind === 'map_node') {
      e.linkedIds = nodeIds.filter((nid) => nid !== e.id).slice(0, 2);
    }
  }

  return entities;
}
