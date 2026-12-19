import type { EntityComponent } from '../core/ecs/component';
import { gameEventBus } from '../core/eventBus';
import type { InteractionVerbKind } from '../verbs/verbTypes';

export interface InteractionComponentOptions {
  targetId: string;
  kind: string;
  label: string;
  promptAction?: string;
  radiusMeters?: number;
  supportedVerbs?: InteractionVerbKind[];
  onInteract: (verb?: InteractionVerbKind, actorId?: string) => void;
  onAlter?: (actorId: string, payload?: Record<string, unknown>) => void;
}

/**
 * Reusable ECS component making any entity or world prop touchable, pickable, and alterable.
 */
export class InteractionComponent implements EntityComponent {
  public readonly type = 'interaction';
  public readonly targetId: string;
  public readonly kind: string;
  public readonly label: string;
  public readonly promptAction: string;
  public readonly radiusMeters: number;
  public readonly supportedVerbs: InteractionVerbKind[];
  private readonly onInteractCb: (verb?: InteractionVerbKind, actorId?: string) => void;
  private readonly onAlterCb?: (actorId: string, payload?: Record<string, unknown>) => void;

  constructor(opts: InteractionComponentOptions) {
    this.targetId = opts.targetId;
    this.kind = opts.kind;
    this.label = opts.label;
    this.promptAction = opts.promptAction ?? 'E';
    this.radiusMeters = opts.radiusMeters ?? 10;
    this.supportedVerbs = opts.supportedVerbs ?? ['touch', 'pickup', 'alter', 'inspect'];
    this.onInteractCb = opts.onInteract;
    this.onAlterCb = opts.onAlter;
  }

  interact(verb: InteractionVerbKind = 'touch', actorId = 'player'): void {
    this.onInteractCb(verb, actorId);
    gameEventBus.emit('world:interact', {
      targetId: this.targetId,
      kind: `${this.kind}:${verb}`,
      name: this.label,
    });
  }

  alter(actorId = 'player', payload?: Record<string, unknown>): void {
    if (this.onAlterCb) {
      this.onAlterCb(actorId, payload);
    } else {
      this.onInteractCb('alter', actorId);
    }
    gameEventBus.emit('world:interact', {
      targetId: this.targetId,
      kind: `${this.kind}:alter`,
      name: this.label,
    });
  }
}
