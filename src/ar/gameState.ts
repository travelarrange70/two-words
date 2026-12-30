import { GameEntity, GameStateSnapshot, GeoCoord, GeoStatus, PlayerProfile } from './types';

type EventMap = {
  'player:changed': PlayerProfile;
  'origin:set': GeoCoord;
  'geo:status': GeoStatus;
  'entities:updated': GameEntity[];
  'visibility:changed': Set<string>;
  'entity:interacted': GameEntity;
};

type Listener<T> = (payload: T) => void;

export class GameStateStore {
  private listeners: { [K in keyof EventMap]?: Set<Listener<EventMap[K]>> } = {};

  public readonly state: GameStateSnapshot = {
    activePlayer: null,
    origin: null,
    geoStatus: {
      mode: 'fallback',
      accuracyMeters: 0,
      lastUpdated: 0,
      error: null,
    },
    entities: new Map<string, GameEntity>(),
    visibleEntityIds: new Set<string>(),
    renderRadiusMeters: 100,
  };

  on<K extends keyof EventMap>(event: K, listener: Listener<EventMap[K]>): () => void {
    if (!this.listeners[event]) {
      this.listeners[event] = new Set() as never;
    }
    this.listeners[event]!.add(listener);
    return () => this.listeners[event]?.delete(listener);
  }

  private emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    this.listeners[event]?.forEach((fn) => fn(payload));
  }

  setOrigin(origin: GeoCoord): void {
    this.state.origin = origin;
    this.emit('origin:set', origin);
  }

  setActivePlayer(profile: PlayerProfile): void {
    this.state.activePlayer = profile;
    this.emit('player:changed', profile);
  }

  setGeoStatus(status: GeoStatus): void {
    this.state.geoStatus = status;
    this.emit('geo:status', status);
  }

  setEntities(entities: GameEntity[]): void {
    this.state.entities.clear();
    for (const entity of entities) {
      this.state.entities.set(entity.id, entity);
    }
    this.emit('entities:updated', entities);
  }

  setVisibleEntities(ids: Set<string>): void {
    this.state.visibleEntityIds = ids;
    this.emit('visibility:changed', ids);
  }

  interactWithEntity(id: string): void {
    const entity = this.state.entities.get(id);
    if (!entity || entity.state !== 'active') return;
    entity.state = 'interacted';
    entity.cooldownUntil = Date.now() + 30_000;
    this.emit('entity:interacted', entity);
  }
}

export const gameState = new GameStateStore();
