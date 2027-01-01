import type { TwoWordsPayload } from '../../types/twoWordsPayload.js';
import { onTwoWordsPayload } from '../twoWordsPipeline.js';

export interface ARPipelineTarget {
  setThemeAccent?: (accentColor: string, moodTags: string[]) => void;
}

export class ARTwoWordsAdapter {
  private unsubscribe: (() => void) | null = null;
  private latestPayload: TwoWordsPayload | null = null;

  private readonly target: ARPipelineTarget | undefined;

  constructor(target?: ARPipelineTarget) {
    this.target = target;
  }

  attach(): void {
    if (this.unsubscribe) return;
    this.unsubscribe = onTwoWordsPayload((payload) => {
      this.latestPayload = payload;
      this.target?.setThemeAccent?.(payload.theme.accentColor, payload.theme.moodTags);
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
