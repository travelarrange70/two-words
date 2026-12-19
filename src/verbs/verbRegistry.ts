import { gameEventBus } from '../core/eventBus';
import type { InteractionVerbKind, VerbContext, VerbDefinition } from './verbTypes';

/**
 * Data-driven registry for universal player & entity verbs (touch, pickup, alter, inspect).
 */
export class VerbRegistry {
  private readonly verbs = new Map<string, VerbDefinition>();

  register(def: VerbDefinition): void {
    this.verbs.set(def.id, def);
  }

  unregister(id: string): void {
    this.verbs.delete(id);
  }

  execute(id: string, ctx: VerbContext): boolean {
    const def = this.verbs.get(id);
    if (!def) return false;
    def.execute(ctx);
    gameEventBus.emit('world:interact', {
      targetId: ctx.targetId ?? 'world',
      kind: def.verb,
      name: def.label,
    });
    return true;
  }

  getByVerb(verb: InteractionVerbKind): VerbDefinition[] {
    return Array.from(this.verbs.values()).filter((v) => v.verb === verb);
  }
}
