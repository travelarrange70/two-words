import * as THREE from 'three';
import type { World3DCoordinates } from '../../types/gameEntities';
import { getAnimeWaveHeight } from './shaders/animeWater';
import { SpriteAnimator } from './spriteAnimator';

interface Projectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface ImpactRing {
  mesh: THREE.Mesh;
  life: number;
}

interface WindTrailParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface BurstSprite {
  animator: SpriteAnimator;
  life: number;
}

/**
 * Manages cannon projectiles, anime water impact rings, and wind trail particles.
 */
export class CombatVfxManager {
  private readonly scene: THREE.Scene;
  private projectiles: Projectile[] = [];
  private impactRings: ImpactRing[] = [];
  private windTrails: WindTrailParticle[] = [];
  private burstSprites: BurstSprite[] = [];
  private readonly burstTexture: THREE.CanvasTexture;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.burstTexture = this.createAnimeBurstTexture();
  }

  private createAnimeBurstTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const colors = ['#ffffff', '#fde047', '#fb923c', '#ef4444'];
    for (let frame = 0; frame < 4; frame++) {
      const cx = frame * 64 + 32;
      const cy = 32;
      const r = 10 + frame * 6;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = colors[frame];
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const spikes = 8;
      for (let i = 0; i < spikes * 2; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const ang = (i * Math.PI) / spikes + frame * 0.2;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    return tex;
  }

  fireCannon(origin: World3DCoordinates, heading: number): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 12),
      new THREE.MeshBasicMaterial({ color: '#f97316' })
    );
    const dirX = -Math.sin(heading);
    const dirZ = -Math.cos(heading);
    mesh.position.set(origin.x + dirX * 2.5, 1.4, origin.z + dirZ * 2.5);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      vel: new THREE.Vector3(dirX * 42, 4.5, dirZ * 42),
      life: 1.8,
    });
  }

  private spawnImpactRing(pos: THREE.Vector3): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 1.4, 6),
      new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide, transparent: true, opacity: 1 })
    );
    ring.position.copy(pos);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    this.impactRings.push({ mesh: ring, life: 1 });

    const animator = new SpriteAnimator(this.burstTexture, {
      columns: 4,
      rows: 1,
      fps: 12,
      alphaTest: 0.1,
      scale: 3.4,
    });
    animator.sprite.position.set(pos.x, pos.y + 1.1, pos.z);
    this.scene.add(animator.sprite);
    this.burstSprites.push({ animator, life: 0.34 });
  }

  spawnWindTrail(origin: World3DCoordinates, heading: number, isDashing = false): void {
    const streak = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.06, isDashing ? 2.1 : 1.3),
      new THREE.MeshBasicMaterial({
        color: isDashing ? '#7dd3fc' : '#e0f2fe',
        transparent: true,
        opacity: isDashing ? 0.78 : 0.48,
      })
    );
    const backX = Math.sin(heading);
    const backZ = Math.cos(heading);
    const sideOffset = (Math.random() - 0.5) * 1.6;
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);
    streak.position.set(
      origin.x + backX * 2.1 + rightX * sideOffset,
      0.55 + Math.random() * 1.1,
      origin.z + backZ * 2.1 + rightZ * sideOffset
    );
    streak.rotation.y = heading;
    this.scene.add(streak);
    this.windTrails.push({
      mesh: streak,
      vel: new THREE.Vector3(backX * (isDashing ? 12 : 6), 0.35, backZ * (isDashing ? 12 : 6)),
      life: isDashing ? 0.55 : 0.4,
    });
  }

  /**
   * Akira (1988) Neo-Tokyo long-exposure light trail (Kaneda Crimson / Esper Cyan).
   */
  spawnAkiraLightTrail(origin: World3DCoordinates, heading: number, isDashing = true): void {
    const color = Math.random() > 0.35 ? '#ef4444' : '#38bdf8';
    const streak = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.08, isDashing ? 3.2 : 1.8),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: isDashing ? 0.88 : 0.6,
      })
    );
    const backX = Math.sin(heading);
    const backZ = Math.cos(heading);
    streak.position.set(origin.x + backX * 2.2, 0.65, origin.z + backZ * 2.2);
    streak.rotation.y = heading;
    this.scene.add(streak);
    this.windTrails.push({
      mesh: streak,
      vel: new THREE.Vector3(backX * (isDashing ? 16 : 8), 0.15, backZ * (isDashing ? 16 : 8)),
      life: isDashing ? 0.65 : 0.45,
    });
  }

  /**
   * Advances projectiles, impact rings, and wind trail particles. Returns true if a cannonball impacted this frame.
   */
  update(dt: number, elapsed: number): boolean {
    let impacted = false;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 14 * dt;
      p.life -= dt;
      const waterY = getAnimeWaveHeight(p.mesh.position.x, p.mesh.position.z, elapsed);
      if (p.mesh.position.y <= waterY || p.life <= 0) {
        this.spawnImpactRing(new THREE.Vector3(p.mesh.position.x, waterY + 0.25, p.mesh.position.z));
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
        impacted = true;
      }
    }

    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      const r = this.impactRings[i];
      r.life -= dt * 3.2;
      // Stepped "On Twos" 12fps anime keyframe quantization for crisp 1988 AKIRA impact snap.
      const steppedLife = Math.floor(Math.max(0, r.life) * 12) / 12;
      const s = 1 + (1 - steppedLife) * 3.5;
      r.mesh.scale.setScalar(s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.life);
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.impactRings.splice(i, 1);
      }
    }

    for (let i = this.windTrails.length - 1; i >= 0; i--) {
      const w = this.windTrails[i];
      w.mesh.position.addScaledVector(w.vel, dt);
      w.life -= dt;
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, w.life * 1.5);
      if (w.life <= 0) {
        this.scene.remove(w.mesh);
        w.mesh.geometry.dispose();
        (w.mesh.material as THREE.Material).dispose();
        this.windTrails.splice(i, 1);
      }
    }

    for (let i = this.burstSprites.length - 1; i >= 0; i--) {
      const b = this.burstSprites[i];
      b.animator.update(dt);
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.animator.sprite);
        b.animator.dispose();
        this.burstSprites.splice(i, 1);
      }
    }

    return impacted;
  }

  dispose(): void {
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    }
    for (const r of this.impactRings) {
      this.scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      (r.mesh.material as THREE.Material).dispose();
    }
    for (const w of this.windTrails) {
      this.scene.remove(w.mesh);
      w.mesh.geometry.dispose();
      (w.mesh.material as THREE.Material).dispose();
    }
    for (const b of this.burstSprites) {
      this.scene.remove(b.animator.sprite);
      b.animator.dispose();
    }
    this.burstTexture.dispose();
    this.projectiles = [];
    this.impactRings = [];
    this.windTrails = [];
    this.burstSprites = [];
  }
}
