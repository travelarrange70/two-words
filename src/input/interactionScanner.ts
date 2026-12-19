import { gameEventBus } from '../core/eventBus';

export interface InteractableCandidate {
  targetId: string;
  label: string;
  actionKey: string;
  distanceMeters: number;
  trigger: () => void;
}

/**
 * Ranks nearby spatial/raycast interactables and emits context-sensitive prompts.
 */
export class InteractionScanner {
  private currentBest: InteractableCandidate | null = null;

  update(candidates: InteractableCandidate[]): InteractableCandidate | null {
    if (candidates.length === 0) {
      if (this.currentBest !== null) {
        this.currentBest = null;
        gameEventBus.emit('world:prompt', null);
      }
      return null;
    }

    const sorted = [...candidates].sort((a, b) => a.distanceMeters - b.distanceMeters);
    const best = sorted[0];
    if (this.currentBest?.targetId !== best.targetId) {
      this.currentBest = best;
      gameEventBus.emit('world:prompt', {
        targetId: best.targetId,
        label: best.label,
        action: best.actionKey,
      });
    }
    return best;
  }

  triggerCurrent(): boolean {
    if (!this.currentBest) return false;
    this.currentBest.trigger();
    return true;
  }
}
