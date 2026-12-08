import * as THREE from 'three';
import type { World3DCoordinates } from '../../types/gameEntities';
import { getAnimeWaveHeight } from './shaders/animeWater';
import { world3DToGeo } from './spatialIndex';

export type ViewMode = 'chase' | 'map' | 'fps';

/**
 * Manages player ship sailing physics, dash/cannon cooldowns, and camera state machine.
 */
export class PlayerController {
  world: World3DCoordinates = { x: 0, y: 0, z: 0 };
  heading = 0;
  speed = 0;
  dashTimer = 0;
  dashCooldown = 0;
  cannonCooldown = 0;
  viewMode: ViewMode = 'chase';

  triggerDash(): boolean {
    if (this.dashCooldown > 0) return false;
    this.dashTimer = 0.45;
    this.dashCooldown = 1.6;
    return true;
  }

  canFireCannon(): boolean {
    return this.cannonCooldown <= 0;
  }

  consumeCannonCooldown(): void {
    this.cannonCooldown = 0.45;
  }

  cycleViewMode(): ViewMode {
    const modes: ViewMode[] = ['chase', 'map', 'fps'];
    this.viewMode = modes[(modes.indexOf(this.viewMode) + 1) % modes.length];
    return this.viewMode;
  }

  update(
    dt: number,
    elapsed: number,
    keysPressed: Set<string>,
    playerMesh: THREE.Group,
    onGeoUpdated: (geo: ReturnType<typeof world3DToGeo>) => void
  ): void {
    if (this.cannonCooldown > 0) this.cannonCooldown = Math.max(0, this.cannonCooldown - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);

    const turnInput =
      (keysPressed.has('a') || keysPressed.has('arrowleft') ? 1 : 0) -
      (keysPressed.has('d') || keysPressed.has('arrowright') ? 1 : 0);
    const throttleInput =
      (keysPressed.has('w') || keysPressed.has('arrowup') ? 1 : 0) -
      (keysPressed.has('s') || keysPressed.has('arrowdown') ? 0.5 : 0);

    const turnRate = 2.4;
    this.heading += turnInput * turnRate * dt;

    const maxSpeed = this.dashTimer > 0 ? 34 : 16;
    const accel = this.dashTimer > 0 ? 60 : 28;
    if (throttleInput !== 0) {
      this.speed += throttleInput * accel * dt;
    } else if (this.dashTimer > 0) {
      this.speed = maxSpeed;
    } else {
      this.speed *= Math.pow(0.08, dt);
    }
    this.speed = THREE.MathUtils.clamp(this.speed, -6, maxSpeed);

    if (Math.abs(this.speed) > 0.05) {
      this.world.x += -Math.sin(this.heading) * this.speed * dt;
      this.world.z += -Math.cos(this.heading) * this.speed * dt;
      onGeoUpdated(world3DToGeo(this.world));
    }

    const waveY = getAnimeWaveHeight(this.world.x, this.world.z, elapsed);
    playerMesh.position.set(this.world.x, waveY, this.world.z);
    playerMesh.rotation.y = this.heading;
    playerMesh.rotation.z = THREE.MathUtils.lerp(
      playerMesh.rotation.z,
      turnInput * 0.16 + Math.sin(elapsed * 1.4) * 0.04,
      0.12
    );
    playerMesh.rotation.x = Math.cos(elapsed * 1.1) * 0.035 - (this.dashTimer > 0 ? 0.08 : 0);
  }

  updateCamera(camera: THREE.PerspectiveCamera): void {
    const camDist = this.dashTimer > 0 ? 20 : 18;
    const targetCamPos =
      this.viewMode === 'map'
        ? new THREE.Vector3(this.world.x, 46, this.world.z + 12)
        : this.viewMode === 'fps'
          ? new THREE.Vector3(
              this.world.x - Math.sin(this.heading) * 0.6,
              2.8,
              this.world.z - Math.cos(this.heading) * 0.6
            )
          : new THREE.Vector3(
              this.world.x + Math.sin(this.heading) * camDist,
              11.5,
              this.world.z + Math.cos(this.heading) * camDist
            );

    camera.position.lerp(targetCamPos, this.viewMode === 'fps' ? 0.35 : 0.08);
    if (this.viewMode === 'fps') {
      camera.lookAt(
        this.world.x - Math.sin(this.heading) * 20,
        2.2,
        this.world.z - Math.cos(this.heading) * 20
      );
    } else {
      camera.lookAt(this.world.x, 1.2, this.world.z);
    }

    const targetFov = this.dashTimer > 0 ? 70 : 60;
    if (Math.abs(camera.fov - targetFov) > 0.2) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.12);
      camera.updateProjectionMatrix();
    }
  }
}
