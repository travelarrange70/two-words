import { gameEventBus } from '../core/eventBus';
import type { AbilityContext, AbilityDefinition, AbilityTag } from './abilityTypes';

/**
 * Data-driven Gameplay Ability System (GAS) supporting cooldowns, resource costs, and tag checks.
 */
export class AbilitySystem {
  private readonly definitions = new Map<string, AbilityDefinition>();
  private readonly cooldowns = new Map<string, number>();
  public readonly activeTags = new Set<AbilityTag>();

  registerAbility(def: AbilityDefinition): void {
    this.definitions.set(def.id, def);
  }

  unregisterAbility(id: string): void {
    this.definitions.delete(id);
    this.cooldowns.delete(id);
  }

  getCooldownRemaining(id: string): number {
    return this.cooldowns.get(id) ?? 0;
  }

  tick(dt: number): void {
    for (const [id, remaining] of this.cooldowns.entries()) {
      const next = Math.max(0, remaining - dt);
      if (next <= 0) {
        this.cooldowns.delete(id);
      } else {
        this.cooldowns.set(id, next);
      }
    }
  }

  canActivate(id: string, ctx: Omit<AbilityContext, 'activeTags'>): { ok: boolean; reason?: string } {
    const def = this.definitions.get(id);
    if (!def) return { ok: false, reason: 'unknown_ability' };

    if ((this.cooldowns.get(id) ?? 0) > 0) {
      return { ok: false, reason: 'on_cooldown' };
    }

    if (def.requiredTags?.some((tag) => !this.activeTags.has(tag))) {
      return { ok: false, reason: 'missing_required_tag' };
    }

    if (def.blockedByTags?.some((tag) => this.activeTags.has(tag))) {
      return { ok: false, reason: 'blocked_by_tag' };
    }

    if (def.cost && ctx.getResource && ctx.getResource(def.cost.resource) < def.cost.amount) {
      return { ok: false, reason: 'insufficient_resource' };
    }

    return { ok: true };
  }

  tryActivate(id: string, ctx: Omit<AbilityContext, 'activeTags'>): boolean {
    const check = this.canActivate(id, ctx);
    if (!check.ok) {
      gameEventBus.emit('ability:blocked', { abilityId: id, reason: check.reason ?? 'blocked' });
      return false;
    }

    const def = this.definitions.get(id)!;
    if (def.cost && ctx.spendResource && !ctx.spendResource(def.cost.resource, def.cost.amount)) {
      gameEventBus.emit('ability:blocked', { abilityId: id, reason: 'insufficient_resource' });
      return false;
    }

    if (def.cooldownSec > 0) {
      this.cooldowns.set(id, def.cooldownSec);
    }

    def.grantsTags?.forEach((t) => this.activeTags.add(t));
    def.execute({ ...ctx, activeTags: this.activeTags });
    gameEventBus.emit('ability:activated', { abilityId: id, actorId: ctx.actorId });
    return true;
  }

  listAbilities(): AbilityDefinition[] {
    return Array.from(this.definitions.values());
  }
}
