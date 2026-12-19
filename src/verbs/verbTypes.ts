import type { ActionId } from '../input/inputRouter';

export type InteractionVerbKind = 'touch' | 'pickup' | 'alter' | 'inspect';

export interface VerbContext {
  actorId: string;
  targetId?: string;
  verb: InteractionVerbKind;
  metadata?: Record<string, unknown>;
}

export interface VerbDefinition {
  id: string;
  verb: InteractionVerbKind;
  label: string;
  actionId?: ActionId;
  execute: (ctx: VerbContext) => void;
}
