import * as THREE from 'three';
import type { World3DCoordinates } from '../../types/gameEntities';
import { getAnimeWaveHeight } from './shaders/animeWater';

interface Projectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface ImpactRing {
  mesh: THREE.Mesh;
  life: number;
}

/**
 * Manages cannon projectiles and anime water impact rings.
 */
export class CombatVfxManager {
  private readonly scene: THREE.Scene;
  private projectiles: Projectile[] = [];
  private impactRings: ImpactRing[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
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
  }

  /**
   * Advances projectiles and impact rings. Returns true if a cannonball impacted this frame.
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
        this.projectiles.splice(i, 1);
        impacted = true;
      }
    }

    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      const r = this.impactRings[i];
      r.life -= dt * 3.2;
      const s = 1 + (1 - Math.max(0, r.life)) * 3.5;
      r.mesh.scale.setScalar(s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.life);
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        this.impactRings.splice(i, 1);
      }
    }

    return impacted;
  }

  dispose(): void {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const r of this.impactRings) this.scene.remove(r.mesh);
    this.projectiles = [];
    this.impactRings = [];
  }
}
