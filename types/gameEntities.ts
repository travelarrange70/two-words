/**
 * gameEntities.ts - TypeScript Interfaces for TwoWords Location-Based AR Engine
 * Fully specified interfaces with zero placeholders.
 */

export type EntityStateType = 'active' | 'cooldown' | 'interacted' | 'despawned';

/**
 * Standard GameEntity interface
 */
export interface GameEntity {
  id: string;
  latitude: number;
  longitude: number;
  x: number;
  y: number;
  z: number;
  state: 'active' | 'cooldown' | 'interacted';
}

export type EntityCategory = 'spawn_point' | 'item' | 'map_node' | 'avatar' | 'npc_ship';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type FactionId = 'black_flag_corsairs' | 'kraken_syndicate' | 'royal_armada' | 'neutral';

export interface GeoCoordinates {
  latitude: number;
  longitude: number;
  altitudeMeters?: number;
  accuracyMeters?: number;
}

export interface World3DCoordinates {
  x: number; // East (+) / West (-) in meters relative to player origin
  y: number; // Altitude / Elevation in meters (Three.js Up axis)
  z: number; // South (+) / North (-) in meters relative to player origin
}

/**
 * Base Game Entity interface
 */
export interface BaseGameEntity {
  id: string;
  category: EntityCategory;
  name: string;
  geoCoordinates: GeoCoordinates;
  worldCoordinates: World3DCoordinates;
  state: EntityStateType;
  boundingRadiusMeters: number;
  createdAtTimestamp: number;
  lastStateChangeTimestamp: number;
  metadata: Record<string, string | number | boolean>;
}

/**
 * SpawnPoint entity interface
 */
export interface SpawnPointEntity extends BaseGameEntity {
  category: 'spawn_point';
  respawnIntervalMs: number;
  maxActiveSpawns: number;
  currentActiveSpawns: number;
  dropTableId: string;
  requiredPlayerLevel: number;
  isDepleted: boolean;
}

/**
 * World Item / Collectible entity interface
 */
export interface ItemEntity extends BaseGameEntity {
  category: 'item';
  itemType: 'doubloons' | 'cannonball' | 'repair_kit' | 'ancient_relic' | 'rum_cask' | 'pirate_sword' | 'wooden_leg' | 'captain_hat' | 'spyglass';
  rarity: ItemRarity;
  stackSize: number;
  valueDoubloons: number;
  pickupRadiusMeters: number;
  glowColorHex: string;
}

/**
 * Map Node / Point of Interest / Beacon entity interface
 */
export interface MapNodeEntity extends BaseGameEntity {
  category: 'map_node';
  nodeType: 'lighthouse' | 'fortress' | 'trading_post' | 'shipwreck' | 'harbor';
  controllingFaction: FactionId;
  captureProgressPercent: number;
  defenseRating: number;
  interactionRadiusMeters: number;
  connectedNodeIds: string[];
}

/**
 * Player Profile & Loadout interface
 */
export interface PlayerLoadout {
  primaryWeapon: string;
  secondaryWeapon: string;
  hullArmor: string;
  figurehead: string;
  sailEmblem: string;
}

export interface PlayerStats {
  hp: number;
  maxHp: number;
  attackPower: number;
  defenseRating: number;
  sailingSpeedKnots: number;
  stealthBonus: number;
}

export interface PlayerProfile {
  id: string;
  displayName: string;
  faction: FactionId;
  teamColorHex: string;
  avatarModelType: 'corsair_frigate' | 'kraken_brigantine' | 'royal_galleon' | 'skiff_scout';
  stats: PlayerStats;
  loadout: PlayerLoadout;
  geoCoordinates: GeoCoordinates;
  worldCoordinates: World3DCoordinates;
  level: number;
  doubloons: number;
  state: EntityStateType;
}

/**
 * Geolocation Tracking State
 */
export interface GeolocationState {
  currentPosition: GeoCoordinates | null;
  originPosition: GeoCoordinates | null;
  headingDegrees: number | null;
  speedMps: number | null;
  trackingStatus: 'initializing' | 'tracking' | 'drift_detected' | 'permission_denied' | 'unavailable';
  errorMessage: string | null;
  lastFixTimestamp: number;
}

/**
 * Centralized Game State Store definition
 */
export interface RootGameState {
  activePlayer: PlayerProfile;
  geolocation: GeolocationState;
  entities: Map<string, BaseGameEntity>;
  renderedEntityIds: Set<string>;
  renderRadiusMeters: number;
  debugMode: boolean;
}
