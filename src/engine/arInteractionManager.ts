import * as THREE from 'three';

export type InteractableTier = 'prop' | 'ship' | 'landmark' | 'building' | 'sky';

export interface InteractionResult {
  id: string;
  kind: InteractableTier;
  label: string;
  actionLabel: string;
  worldPos: THREE.Vector3;
  doubloons?: number;
  bonusSpin?: boolean;
  openModal?: string;
  message?: string;
}

export interface InteractableEntry {
  id: string;
  tier: InteractableTier;
  label: string;
  actionLabel: string;
  object: THREE.Object3D;
  cooldownMs?: number;
  onInteract?: (hitPoint: THREE.Vector3) => Partial<InteractionResult> | void;
}

const TIER_PRIORITY: Record<InteractableTier, number> = {
  ship: 0,
  prop: 1,
  landmark: 2,
  building: 3,
  sky: 4,
};

/**
 * Unified AR / 3D touch & raycast manager.
 * Register every touchable object (ships, fish, rocks, landmarks, submerged
 * buildings, sky lanterns/birds) so players can tap or inspect 100% of the world.
 */
export class ArInteractionManager {
  private entries = new Map<string, InteractableEntry>();
  private cooldowns = new Map<string, number>();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  register(entry: InteractableEntry): void {
    entry.object.userData = {
      ...entry.object.userData,
      arInteractId: entry.id,
      arInteractTier: entry.tier,
      arInteractLabel: entry.label,
      arInteractAction: entry.actionLabel,
    };
    this.entries.set(entry.id, entry);
  }

  unregister(id: string): void {
    this.entries.delete(id);
    this.cooldowns.delete(id);
  }

  /**
   * Raycast at screen coordinates (clientX, clientY) and return the highest-priority
   * interactable entry under the pointer without triggering its cooldown.
   */
  pick(
    clientX: number,
    clientY: number,
    domElement: HTMLElement,
    camera: THREE.Camera
  ): { entry: InteractableEntry; hitPoint: THREE.Vector3 } | null {
    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || this.entries.size === 0) return null;

    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, camera);

    const targets = Array.from(this.entries.values()).map((e) => e.object);
    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length === 0) return null;

    let best: { entry: InteractableEntry; hitPoint: THREE.Vector3; rank: number } | null = null;
    for (const hit of hits) {
      let node: THREE.Object3D | null = hit.object;
      while (node && !node.userData?.arInteractId) {
        node = node.parent;
      }
      if (!node) continue;
      const entry = this.entries.get(node.userData.arInteractId as string);
      if (!entry) continue;
      const rank = TIER_PRIORITY[entry.tier];
      if (!best || rank < best.rank) {
        best = { entry, hitPoint: hit.point.clone(), rank };
      }
    }

    return best ? { entry: best.entry, hitPoint: best.hitPoint } : null;
  }

  /**
   * Attempt to interact with the highest-priority object under the pointer.
   * Respects per-entry cooldowns and returns a structured result for HUD/SFX.
   */
  tryInteract(
    clientX: number,
    clientY: number,
    domElement: HTMLElement,
    camera: THREE.Camera
  ): InteractionResult | null {
    const picked = this.pick(clientX, clientY, domElement, camera);
    if (!picked) return null;

    const { entry, hitPoint } = picked;
    const now = Date.now();
    const readyAt = this.cooldowns.get(entry.id) ?? 0;
    if (now < readyAt) return null;

    if (entry.cooldownMs && entry.cooldownMs > 0) {
      this.cooldowns.set(entry.id, now + entry.cooldownMs);
    }

    const custom = entry.onInteract?.(hitPoint) ?? {};
    return {
      id: entry.id,
      kind: entry.tier,
      label: entry.label,
      actionLabel: entry.actionLabel,
      worldPos: hitPoint,
      ...custom,
    };
  }

  getRegisteredCount(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
    this.cooldowns.clear();
  }
}
