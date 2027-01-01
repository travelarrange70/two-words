import type { TwoWordsPayload } from '../../types/twoWordsPayload.js';
import { onTwoWordsPayload } from '../twoWordsPipeline.js';

export interface MapOverlayTarget {
  applyTwoWordsFilter?: (category: string, accentColor: string, spawnWeight: number) => void;
}

export class MapTwoWordsAdapter {
  private unsubscribe: (() => void) | null = null;
  private latestPayload: TwoWordsPayload | null = null;

  private readonly target: MapOverlayTarget | undefined;

  constructor(target?: MapOverlayTarget) {
    this.target = target;
  }

  attach(): void {
    if (this.unsubscribe) return;
    this.unsubscribe = onTwoWordsPayload((payload) => {
      this.latestPayload = payload;
      this.target?.applyTwoWordsFilter?.(
        payload.theme.primaryCategory,
        payload.theme.accentColor,
        payload.pirateModifiers.poiSpawnWeight,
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
