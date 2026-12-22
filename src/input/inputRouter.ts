export type ActionId =
  | 'move.forward'
  | 'move.backward'
  | 'move.left'
  | 'move.right'
  | 'move.strafeLeft'
  | 'move.strafeRight'
  | 'move.ascend'
  | 'move.dive'
  | 'move.pitchDown'
  | 'move.pitchUp'
  | 'move.rollLeft'
  | 'move.rollRight'
  | 'ability.dash'
  | 'ability.cannon'
  | 'world.interact'
  | 'player.disembark'
  | 'player.toggleSubmersible'
  | 'camera.cycleView'
  | 'audio.toggleAmbient'
  | 'world.shiftTime'
  | 'ui.toggleControls'
  | 'ui.toggleReducedMotion';

export type ActionCallback = (action: ActionId, key: string) => void;

const DEFAULT_KEY_BINDINGS: Record<string, ActionId[]> = {
  w: ['move.forward'],
  arrowup: ['move.forward'],
  s: ['move.backward'],
  arrowdown: ['move.backward'],
  a: ['move.left'],
  arrowleft: ['move.left'],
  d: ['move.right'],
  arrowright: ['move.right'],
  z: ['move.strafeLeft'],
  x: ['move.strafeRight'],
  e: ['world.interact'],
  u: ['move.ascend'],
  pageup: ['move.ascend'],
  q: ['move.dive'],
  c: ['move.dive'],
  pagedown: ['move.dive'],
  i: ['player.toggleSubmersible'],
  o: ['move.pitchUp'],
  k: ['move.pitchDown'],
  j: ['move.rollLeft'],
  l: ['move.rollRight'],
  ' ': ['ability.dash'],
  f: ['ability.cannon'],
  g: ['player.disembark'],
  v: ['camera.cycleView'],
  m: ['audio.toggleAmbient'],
  t: ['world.shiftTime'],
  h: ['ui.toggleControls'],
  r: ['ui.toggleReducedMotion'],
};

/**
 * Decouples raw keyboard bindings from semantic gameplay actions.
 */
export class InputRouter {
  private readonly bindings = new Map<string, ActionId[]>();
  private readonly handlers = new Map<ActionId, Set<ActionCallback>>();

  constructor(initialBindings: Record<string, ActionId[]> = DEFAULT_KEY_BINDINGS) {
    for (const [key, actions] of Object.entries(initialBindings)) {
      this.bindings.set(key.toLowerCase(), [...actions]);
    }
  }

  bindKey(key: string, action: ActionId): void {
    const k = key.toLowerCase();
    const existing = this.bindings.get(k) ?? [];
    if (!existing.includes(action)) {
      this.bindings.set(k, [...existing, action]);
    }
  }

  onAction(action: ActionId, cb: ActionCallback): () => void {
    let set = this.handlers.get(action);
    if (!set) {
      set = new Set();
      this.handlers.set(action, set);
    }
    set.add(cb);
    return () => set?.delete(cb);
  }

  dispatchKeyDown(rawKey: string): ActionId[] {
    const key = rawKey.toLowerCase();
    const actions = this.bindings.get(key) ?? [];
    for (const action of actions) {
      const set = this.handlers.get(action);
      if (set) {
        for (const cb of set) cb(action, key);
      }
    }
    return actions;
  }

  getActionsForKey(rawKey: string): ActionId[] {
    return this.bindings.get(rawKey.toLowerCase()) ?? [];
  }
}
