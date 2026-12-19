export interface EntityComponent {
  readonly type: string;
  onAttach?: (host: EntityHostLike) => void;
  onUpdate?: (dt: number) => void;
  onDetach?: () => void;
}

export interface EntityHostLike {
  readonly id: string;
  addComponent<T extends EntityComponent>(component: T): T;
  getComponent<T extends EntityComponent>(type: string): T | undefined;
  removeComponent(type: string): boolean;
}
