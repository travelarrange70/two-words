import type { StateNode } from './stateMachine';

export type PlayerStateId =
  | 'SurfaceSailing'
  | 'SubmergedExploring'
  | 'OnFoot'
  | 'AbilityOverride';

export interface PlayerStateContext {
  depthY: number;
  mode: 'ship' | 'foot';
  speed: number;
}

export const PLAYER_STATES: StateNode<PlayerStateContext>[] = [
  { id: 'SurfaceSailing' },
  { id: 'SubmergedExploring' },
  { id: 'OnFoot' },
  { id: 'AbilityOverride' },
];

export function resolveDesiredPlayerState(ctx: PlayerStateContext): PlayerStateId {
  if (ctx.mode === 'foot') return 'OnFoot';
  if (ctx.depthY < -0.25) return 'SubmergedExploring';
  return 'SurfaceSailing';
}
