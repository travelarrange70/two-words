export type GameEventMap = {
  'state:changed': { from: string; to: string };
  'ability:activated': { abilityId: string; actorId: string };
  'ability:blocked': { abilityId: string; reason: string };
  'world:interact': { targetId: string; kind: string; name: string };
  'world:prompt': { targetId: string; label: string; action: string } | null;
  'plugin:registered': { pluginId: string; version: string };
  'plugin:unregistered': { pluginId: string };
};

type Handler<T> = (payload: T) => void;

/**
 * Lightweight typed pub/sub event bus decoupling gameplay systems, VFX/SFX, and HUD.
 */
export class EventBus {
  private readonly listeners = new Map<keyof GameEventMap, Set<Handler<unknown>>>();

  on<K extends keyof GameEventMap>(event: K, handler: Handler<GameEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<unknown>);
    return () => this.off(event, handler);
  }

  off<K extends keyof GameEventMap>(event: K, handler: Handler<GameEventMap[K]>): void {
    this.listeners.get(event)?.delete(handler as Handler<unknown>);
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of set) {
      (handler as Handler<GameEventMap[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const gameEventBus = new EventBus();
