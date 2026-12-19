import type { EntityComponent, EntityHostLike } from './component';

/**
 * Reusable component container attachable to the player or any world entity.
 */
export class EntityHost implements EntityHostLike {
  public readonly id: string;
  private readonly components = new Map<string, EntityComponent>();

  constructor(id: string) {
    this.id = id;
  }

  addComponent<T extends EntityComponent>(component: T): T {
    if (this.components.has(component.type)) {
      this.removeComponent(component.type);
    }
    this.components.set(component.type, component);
    component.onAttach?.(this);
    return component;
  }

  getComponent<T extends EntityComponent>(type: string): T | undefined {
    return this.components.get(type) as T | undefined;
  }

  removeComponent(type: string): boolean {
    const existing = this.components.get(type);
    if (!existing) return false;
    existing.onDetach?.();
    return this.components.delete(type);
  }

  update(dt: number): void {
    for (const comp of this.components.values()) {
      comp.onUpdate?.(dt);
    }
  }
}
