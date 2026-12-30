export type EntityState = 'active' | 'cooldown' | 'interacted';
export type EntityKind = 'spawn_point' | 'item' | 'map_node';
export type TeamId = 'corsairs' | 'vanguard' | 'aegis';
export type AvatarArchetype = 'navigator' | 'scout' | 'titan';

export interface GeoCoord {
  lat: number;
  lng: number;
  altitude?: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BaseEntity {
  id: string;
  kind: EntityKind;
  name: string;
  geo: GeoCoord;
  worldPos: Vec3;
  state: EntityState;
  radiusMeters: number;
  cooldownUntil: number;
  metadata: Record<string, string | number | boolean>;
}

export interface SpawnPoint extends BaseEntity {
  kind: 'spawn_point';
  teamOwner: TeamId | 'neutral';
  waveIntervalSec: number;
  dangerLevel: 1 | 2 | 3 | 4 | 5;
}

export interface Item extends BaseEntity {
  kind: 'item';
  itemType: 'beacon' | 'relic' | 'medkit' | 'battery';
  rarity: 'common' | 'rare' | 'epic';
  value: number;
}

export interface MapNode extends BaseEntity {
  kind: 'map_node';
  nodeType: 'relay' | 'shrine' | 'port';
  linkedIds: string[];
}

export type GameEntity = SpawnPoint | Item | MapNode;

export interface PlayerStats {
  speed: number;
  armor: number;
  scanRange: number;
}

export interface PlayerProfile {
  id: string;
  displayName: string;
  archetype: AvatarArchetype;
  team: TeamId;
  primaryColor: string;
  accentColor: string;
  stats: PlayerStats;
  geo: GeoCoord;
  worldPos: Vec3;
}

export interface GeoStatus {
  mode: 'live' | 'fallback';
  accuracyMeters: number;
  lastUpdated: number;
  error: string | null;
}

export interface GameStateSnapshot {
  activePlayer: PlayerProfile | null;
  origin: GeoCoord | null;
  geoStatus: GeoStatus;
  entities: Map<string, GameEntity>;
  visibleEntityIds: Set<string>;
  renderRadiusMeters: number;
}
