import type { TwoWordsPayload } from '../../types/twoWordsPayload.js';
import { onTwoWordsPayload } from '../twoWordsPipeline.js';

export interface PirateIdleTarget {
  applyIdleModifiers?: (timerMultiplier: number, crewBonus: number) => void;
}

export class PirateIdleAdapter {
  private unsubscribe: (() => void) | null = null;
  private latestPayload: TwoWordsPayload | null = null;

  private readonly target: PirateIdleTarget | undefined;

  constructor(target?: PirateIdleTarget) {
    this.target = target;
  }

  attach(): void {
    if (this.unsubscribe) return;
    this.unsubscribe = onTwoWordsPayload((payload) => {
      this.latestPayload = payload;
      this.target?.applyIdleModifiers?.(
        payload.pirateModifiers.idleTimerMultiplier,
        payload.pirateModifiers.crewEventBonus,
      );
    });
  }

  detach(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  getLatestPayload(): TwoWordsPayload | null {
    return this.latestPayload;
  }
}
