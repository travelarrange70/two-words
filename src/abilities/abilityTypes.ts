import type { ActionId } from '../input/inputRouter';

export type AbilityTag =
  | 'state.surface'
  | 'state.submerged'
  | 'state.onFoot'
  | 'state.stunned'
  | 'ability.dashing'
  | 'ability.firing';

export interface AbilityResourceCost {
  resource: 'stamina' | 'doubloons' | 'energy';
  amount: number;
}

export interface AbilityContext {
  actorId: string;
  activeTags: Set<AbilityTag>;
  getResource?: (resource: AbilityResourceCost['resource']) => number;
  spendResource?: (resource: AbilityResourceCost['resource'], amount: number) => boolean;
}

export interface AbilityDefinition {
  id: string;
  name: string;
  cooldownSec: number;
  cost?: AbilityResourceCost;
  requiredTags?: AbilityTag[];
  blockedByTags?: AbilityTag[];
  grantsTags?: AbilityTag[];
  triggerAction?: ActionId;
  execute: (ctx: AbilityContext) => void;
}
