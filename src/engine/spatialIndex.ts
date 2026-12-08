import type { BaseGameEntity, GeoCoordinates, World3DCoordinates } from '../../types/gameEntities';

export const DEFAULT_ORIGIN: GeoCoordinates = {
  latitude: 37.804456,
  longitude: -122.271356,
  altitudeMeters: 0
};

const METERS_PER_DEG_LAT = 111320;

/**
 * Converts GPS coordinates into Three.js right-handed Y-up meters relative to origin.
 * X = East (+), Y = Up (+), Z = South (+).
 */
export function geoToWorld3D(
  geo: GeoCoordinates,
  origin: GeoCoordinates = DEFAULT_ORIGIN
): World3DCoordinates {
  const cosLat = Math.cos((origin.latitude * Math.PI) / 180);
  const x = (geo.longitude - origin.longitude) * METERS_PER_DEG_LAT * cosLat;
  const z = (origin.latitude - geo.latitude) * METERS_PER_DEG_LAT;
  const y = (geo.altitudeMeters ?? 0) - (origin.altitudeMeters ?? 0);
  return { x, y, z };
}

/**
 * Converts Three.js right-handed Y-up meters relative to origin back into GPS coordinates.
 */
export function world3DToGeo(
  world: World3DCoordinates,
  origin: GeoCoordinates = DEFAULT_ORIGIN
): GeoCoordinates {
  const cosLat = Math.cos((origin.latitude * Math.PI) / 180) || 1;
  const latitude = origin.latitude - world.z / METERS_PER_DEG_LAT;
  const longitude = origin.longitude + world.x / (METERS_PER_DEG_LAT * cosLat);
  const altitudeMeters = (origin.altitudeMeters ?? 0) + world.y;
  return { latitude, longitude, altitudeMeters };
}

/**
 * Haversine distance in meters between two GPS coordinates.
 */
export function haversineMeters(a: GeoCoordinates, b: GeoCoordinates): number {
  const R = 6371000;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Grid-based spatial index for fast radius queries in 3D world space.
 */
export class SpatialIndex<T extends BaseGameEntity = BaseGameEntity> {
  private readonly cellSize: number;
  private readonly cells = new Map<string, Set<string>>();
  private readonly items = new Map<string, T>();

  constructor(cellSizeMeters = 25) {
    this.cellSize = Math.max(1, cellSizeMeters);
  }

  private cellKey(x: number, z: number): string {
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    return `${cx},${cz}`;
  }

  insert(entity: T): void {
    this.remove(entity.id);
    this.items.set(entity.id, entity);
    const key = this.cellKey(entity.worldCoordinates.x, entity.worldCoordinates.z);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = new Set<string>();
      this.cells.set(key, bucket);
    }
    bucket.add(entity.id);
  }

  remove(id: string): void {
    const existing = this.items.get(id);
    if (!existing) return;
    const key = this.cellKey(existing.worldCoordinates.x, existing.worldCoordinates.z);
    const bucket = this.cells.get(key);
    if (bucket) {
      bucket.delete(id);
      if (bucket.size === 0) this.cells.delete(key);
    }
    this.items.delete(id);
  }

  clear(): void {
    this.cells.clear();
    this.items.clear();
  }

  queryRadius(center: World3DCoordinates, radiusMeters: number): T[] {
    const cellSpan = Math.ceil(radiusMeters / this.cellSize);
    const cx0 = Math.floor(center.x / this.cellSize);
    const cz0 = Math.floor(center.z / this.cellSize);
    const rSq = radiusMeters * radiusMeters;
    const results: T[] = [];

    for (let dx = -cellSpan; dx <= cellSpan; dx++) {
      for (let dz = -cellSpan; dz <= cellSpan; dz++) {
        const bucket = this.cells.get(`${cx0 + dx},${cz0 + dz}`);
        if (!bucket) continue;
        for (const id of bucket) {
          const item = this.items.get(id);
          if (!item) continue;
          const ex = item.worldCoordinates.x - center.x;
          const ez = item.worldCoordinates.z - center.z;
          if (ex * ex + ez * ez <= rSq) {
            results.push(item);
          }
        }
      }
    }
    return results;
  }

  getAll(): T[] {
    return Array.from(this.items.values());
  }
}
