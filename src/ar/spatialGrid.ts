import { GameEntity, Vec3 } from './types';

export class SpatialGrid {
  private readonly cellSizeMeters: number;
  private readonly cells = new Map<string, Set<string>>();
  private readonly entityCell = new Map<string, string>();
  private readonly entities = new Map<string, GameEntity>();

  constructor(cellSizeMeters = 50) {
    this.cellSizeMeters = cellSizeMeters;
  }

  private key(cx: number, cz: number): string {
    return `${cx}:${cz}`;
  }

  private toCell(x: number, z: number): [number, number] {
    return [Math.floor(x / this.cellSizeMeters), Math.floor(z / this.cellSizeMeters)];
  }

  upsert(entity: GameEntity): void {
    const prevKey = this.entityCell.get(entity.id);
    const [cx, cz] = this.toCell(entity.worldPos.x, entity.worldPos.z);
    const nextKey = this.key(cx, cz);

    if (prevKey && prevKey !== nextKey) {
      this.cells.get(prevKey)?.delete(entity.id);
    }

    if (!this.cells.has(nextKey)) {
      this.cells.set(nextKey, new Set());
    }
    this.cells.get(nextKey)!.add(entity.id);
    this.entityCell.set(entity.id, nextKey);
    this.entities.set(entity.id, entity);
  }

  clear(): void {
    this.cells.clear();
    this.entityCell.clear();
    this.entities.clear();
  }

  rebuild(entities: GameEntity[]): void {
    this.clear();
    for (const e of entities) {
      this.upsert(e);
    }
  }

  queryRadius(center: Vec3, radiusMeters: number): GameEntity[] {
    const [minCx, minCz] = this.toCell(center.x - radiusMeters, center.z - radiusMeters);
    const [maxCx, maxCz] = this.toCell(center.x + radiusMeters, center.z + radiusMeters);
    const rSq = radiusMeters * radiusMeters;
    const results: GameEntity[] = [];

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.cells.get(this.key(cx, cz));
        if (!bucket) continue;

        for (const id of bucket) {
          const entity = this.entities.get(id);
          if (!entity) continue;
          const dx = entity.worldPos.x - center.x;
          const dz = entity.worldPos.z - center.z;
          if (dx * dx + dz * dz <= rSq) {
            results.push(entity);
          }
        }
      }
    }
    return results;
  }
}
