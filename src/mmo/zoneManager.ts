export type ZoneId = 'surface_harbor' | 'twilight_trench' | 'submerged_city' | 'abyss_plaza';

export interface ZoneShard {
  zoneId: ZoneId;
  shardIndex: number;
  maxPlayers: number;
  activePlayers: number;
}

/**
 * Maps 3D depth (y) and GPS region to MMO zone shards.
 */
export class ZoneManager {
  private currentZone: ZoneId = 'surface_harbor';
  private currentShard = 1;

  resolveZoneByDepth(depthY: number): ZoneId {
    if (depthY <= -12.5) return 'abyss_plaza';
    if (depthY <= -9.0) return 'submerged_city';
    if (depthY <= -4.0) return 'twilight_trench';
    return 'surface_harbor';
  }

  updateDepth(depthY: number): { changed: boolean; zoneId: ZoneId; shardIndex: number } {
    const next = this.resolveZoneByDepth(depthY);
    const changed = next !== this.currentZone;
    this.currentZone = next;
    return { changed, zoneId: this.currentZone, shardIndex: this.currentShard };
  }

  setShard(shardIndex: number): void {
    this.currentShard = Math.max(1, shardIndex);
  }

  getCurrent(): { zoneId: ZoneId; shardIndex: number } {
    return { zoneId: this.currentZone, shardIndex: this.currentShard };
  }
}
