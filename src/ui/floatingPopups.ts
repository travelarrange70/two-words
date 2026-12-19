import * as THREE from 'three';

interface ActivePopup {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  life: number;
  maxLife: number;
}

/**
 * Diegetic 3D-to-2D projected floating anime popups (e.g. +Doubloons, Quest Claims, Impacts).
 * Crisp native text without blurry WebGL texture scaling, respecting reduced-motion.
 */
export class FloatingPopupManager {
  private readonly container: HTMLElement;
  private readonly layer: HTMLDivElement;
  private popups: ActivePopup[] = [];
  private readonly projVec = new THREE.Vector3();
  private reducedMotion = false;

  constructor(container: HTMLElement) {
    this.container = container;
    this.layer = document.createElement('div');
    this.layer.style.cssText =
      'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:25;';
    this.container.appendChild(this.layer);
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  spawn(text: string, worldPos: THREE.Vector3, accentHex = '#facc15'): void {
    // Motion-first: strip prose/words and render pure animated visual reaction icons
    const iconMatch = text.match(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u);
    const visual = iconMatch ? iconMatch[0] : '✨';
    const el = document.createElement('div');
    el.textContent = visual;
    el.style.cssText = [
      'position:absolute',
      'left:0',
      'top:0',
      'font-size:26px',
      `filter:drop-shadow(0 0 10px ${accentHex})`,
      'white-space:nowrap',
      'transform:translate(-50%,-50%) scale(1.15)',
      'will-change:transform,opacity',
    ].join(';');

    this.layer.appendChild(el);
    this.popups.push({
      el,
      worldPos: worldPos.clone(),
      life: 1.15,
      maxLife: 1.15,
    });
  }

  update(dt: number, camera: THREE.Camera): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      if (!this.reducedMotion) {
        p.worldPos.y += dt * 2.2;
      }

      if (p.life <= 0) {
        p.el.remove();
        this.popups.splice(i, 1);
        continue;
      }

      this.projVec.copy(p.worldPos).project(camera);
      if (this.projVec.z > 1) {
        p.el.style.opacity = '0';
        continue;
      }

      const x = (this.projVec.x * 0.5 + 0.5) * width;
      const y = (-this.projVec.y * 0.5 + 0.5) * height;
      const t = 1 - p.life / p.maxLife;
      const scale = this.reducedMotion ? 1 : 1 + Math.sin(Math.min(1, t * 3) * Math.PI) * 0.22;
      const opacity = p.life < 0.3 ? Math.max(0, p.life / 0.3) : 1;

      p.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
      p.el.style.opacity = opacity.toFixed(2);
    }
  }

  dispose(): void {
    for (const p of this.popups) p.el.remove();
    this.popups = [];
    this.layer.remove();
  }
}
