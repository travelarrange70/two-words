import * as THREE from 'three';

export interface SpriteSheetConfig {
  columns: number;
  rows: number;
  fps?: number;
  alphaTest?: number;
  scale?: number;
}

/**
 * Lightweight 2.5D Anime Billboard Sprite Animator (inspired by three-SpriteMixer).
 * Uses UV offset/repeat on a THREE.SpriteMaterial with alphaTest for crisp anime edges.
 */
export class SpriteAnimator {
  public readonly sprite: THREE.Sprite;
  private readonly texture: THREE.Texture;
  private readonly columns: number;
  private readonly rows: number;
  private readonly fps: number;
  private elapsed = 0;
  private currentFrame = 0;
  private startFrame = 0;
  private endFrame: number;

  constructor(texture: THREE.Texture, config: SpriteSheetConfig) {
    this.texture = texture.clone();
    this.texture.needsUpdate = true;
    this.texture.wrapS = THREE.RepeatWrapping;
    this.texture.wrapT = THREE.RepeatWrapping;

    this.columns = Math.max(1, config.columns);
    this.rows = Math.max(1, config.rows);
    this.fps = config.fps ?? 10;
    this.endFrame = this.columns * this.rows - 1;

    this.texture.repeat.set(1 / this.columns, 1 / this.rows);

    const material = new THREE.SpriteMaterial({
      map: this.texture,
      transparent: true,
      alphaTest: config.alphaTest ?? 0.1,
    });

    this.sprite = new THREE.Sprite(material);
    const scale = config.scale ?? 2.5;
    this.sprite.scale.set(scale, scale, 1);
    this.applyFrame(0);
  }

  /** Play a specific row/range of frames (e.g. idle, walk, quest-emote). */
  playRange(startFrame: number, endFrame: number): void {
    this.startFrame = Math.max(0, startFrame);
    this.endFrame = Math.min(this.columns * this.rows - 1, endFrame);
    if (this.currentFrame < this.startFrame || this.currentFrame > this.endFrame) {
      this.currentFrame = this.startFrame;
      this.applyFrame(this.currentFrame);
    }
  }

  update(dt: number): void {
    this.elapsed += dt;
    const frameDuration = 1 / this.fps;
    if (this.elapsed >= frameDuration) {
      this.elapsed %= frameDuration;
      const span = Math.max(1, this.endFrame - this.startFrame + 1);
      this.currentFrame = this.startFrame + ((this.currentFrame - this.startFrame + 1) % span);
      this.applyFrame(this.currentFrame);
    }
  }

  private applyFrame(frame: number): void {
    const col = frame % this.columns;
    const row = Math.floor(frame / this.columns);
    this.texture.offset.x = col / this.columns;
    this.texture.offset.y = (this.rows - 1 - row) / this.rows;
  }

  dispose(): void {
    this.texture.dispose();
    this.sprite.material.dispose();
  }
}
