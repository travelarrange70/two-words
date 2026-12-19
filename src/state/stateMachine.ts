import { gameEventBus } from '../core/eventBus';

export interface StateNode<TContext> {
  id: string;
  parentId?: string;
  onEnter?: (ctx: TContext) => void;
  onUpdate?: (ctx: TContext, dt: number) => void;
  onExit?: (ctx: TContext) => void;
  canTransitionTo?: (nextStateId: string, ctx: TContext) => boolean;
}

/**
 * Lightweight Hierarchical Finite State Machine (HFSM) with transition guards and event emission.
 */
export class StateMachine<TContext> {
  private readonly states = new Map<string, StateNode<TContext>>();
  private currentId: string;

  constructor(initialStateId: string, states: StateNode<TContext>[]) {
    for (const state of states) {
      this.states.set(state.id, state);
    }
    if (!this.states.has(initialStateId)) {
      throw new Error(`Initial state "${initialStateId}" is not registered.`);
    }
    this.currentId = initialStateId;
  }

  get currentStateId(): string {
    return this.currentId;
  }

  get currentState(): StateNode<TContext> {
    return this.states.get(this.currentId)!;
  }

  isInState(stateId: string): boolean {
    let cursor: StateNode<TContext> | undefined = this.states.get(this.currentId);
    while (cursor) {
      if (cursor.id === stateId) return true;
      cursor = cursor.parentId ? this.states.get(cursor.parentId) : undefined;
    }
    return false;
  }

  transitionTo(nextStateId: string, ctx: TContext): boolean {
    if (nextStateId === this.currentId) return false;
    const next = this.states.get(nextStateId);
    if (!next) return false;

    const current = this.states.get(this.currentId);
    if (current?.canTransitionTo && !current.canTransitionTo(nextStateId, ctx)) {
      return false;
    }

    const prevId = this.currentId;
    current?.onExit?.(ctx);
    this.currentId = nextStateId;
    next.onEnter?.(ctx);
    gameEventBus.emit('state:changed', { from: prevId, to: nextStateId });
    return true;
  }

  update(ctx: TContext, dt: number): void {
    const current = this.states.get(this.currentId);
    if (!current) return;
    if (current.parentId) {
      this.states.get(current.parentId)?.onUpdate?.(ctx, dt);
    }
    current.onUpdate?.(ctx, dt);
  }
}
