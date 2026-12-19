import * as THREE from 'three';
import type { World3DCoordinates } from '../../types/gameEntities';
import { getAnimeWaveHeight } from './shaders/animeWater';
import { world3DToGeo } from './spatialIndex';

export type ViewMode = 'chase' | 'map' | 'fps' | '2dmap' | 'streetview' | 'camera';
export type ControlMode = 'ship' | 'foot';

/**
 * Manages player ship sailing physics, on-foot disembark mode, dash/cannon cooldowns, and camera state machine.
 */
export class PlayerController {
  world: World3DCoordinates = { x: 0, y: 0, z: 0 };
  heading = 0;
  speed = 0;
  dashTimer = 0;
  dashCooldown = 0;
  cannonCooldown = 0;
  viewMode: ViewMode = 'chase';
  mode: ControlMode = 'ship';
  dockedShipPos: World3DCoordinates | null = null;
  speedMultiplier = 1;
  cannonCooldownDuration = 0.45;

  private wasUnderwater = false;
  private verticalVelocity = 0;
  public pitch = 0;

  applyLookDelta(dx: number, dy: number): void {
    this.heading -= dx * 0.0045;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.004, -1.15, 1.15);
  }

  toggleDisembark(shipMesh: THREE.Group, avatarMesh: THREE.Group): ControlMode {
    if (this.mode === 'ship') {
      this.mode = 'foot';
      this.dockedShipPos = { ...this.world };
      this.speed = 0;
      this.world.x += Math.cos(this.heading) * 3.0;
      this.world.z -= Math.sin(this.heading) * 3.0;
      avatarMesh.visible = true;
      avatarMesh.position.set(this.world.x, 0.2, this.world.z);
      return 'foot';
    }
    this.mode = 'ship';
    if (this.dockedShipPos) {
      this.world = { ...this.dockedShipPos };
      shipMesh.position.set(this.world.x, 0, this.world.z);
    }
    avatarMesh.visible = false;
    return 'ship';
  }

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
    this.cannonCooldown = this.cannonCooldownDuration;
  }

  cycleViewMode(): ViewMode {
    const modes: ViewMode[] = ['chase', 'map', 'fps', '2dmap', 'streetview', 'camera'];
    this.viewMode = modes[(modes.indexOf(this.viewMode) + 1) % modes.length];
    return this.viewMode;
  }

  setViewMode(mode: ViewMode): ViewMode {
    this.viewMode = mode;
    return this.viewMode;
  }

  update(
    dt: number,
    elapsed: number,
    keysPressed: Set<string>,
    playerMesh: THREE.Group,
    avatarMesh: THREE.Group,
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

    const turnRate = this.mode === 'foot' ? 3.4 : 2.4;
    this.heading += turnInput * turnRate * dt;

    const baseMax = this.mode === 'foot' ? (this.dashTimer > 0 ? 18 : 9) : this.dashTimer > 0 ? 34 : 16;
    const maxSpeed = baseMax * (this.mode === 'ship' ? this.speedMultiplier : 1);
    const accel = this.mode === 'foot' ? 45 : this.dashTimer > 0 ? 60 : 28;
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

    if (this.mode === 'foot') {
      const walkBob = Math.abs(this.speed) > 0.3 ? Math.abs(Math.sin(elapsed * 11)) * 0.25 : 0;
      const jumpArc = this.dashTimer > 0 ? Math.sin((this.dashTimer / 0.45) * Math.PI) * 1.4 : 0;
      avatarMesh.position.set(this.world.x, 0.15 + walkBob + jumpArc, this.world.z);
      avatarMesh.rotation.y = this.heading;
      avatarMesh.rotation.z = turnInput * 0.1;
      return;
    }

    const waveY = getAnimeWaveHeight(this.world.x, this.world.z, elapsed);
    const WATER_LEVEL = 0;
    const HYSTERESIS = 0.25;
    const isUnderwater =
      this.world.y < (this.wasUnderwater ? WATER_LEVEL + HYSTERESIS : WATER_LEVEL - HYSTERESIS);
    this.wasUnderwater = isUnderwater;

    const verticalInput =
      (keysPressed.has('e') ? 1 : 0) - (keysPressed.has('c') || keysPressed.has('q') ? 1 : 0);
    const drag = isUnderwater ? 4.5 : 2.5;
    const targetVy = verticalInput * (isUnderwater ? 10 : 8);
    this.verticalVelocity = THREE.MathUtils.lerp(
      this.verticalVelocity,
      targetVy,
      1 - Math.exp(-drag * dt)
    );

    if (verticalInput !== 0 || Math.abs(this.pitch) > 0.08 || this.world.y < -0.05) {
      const pitchVy = Math.sin(this.pitch) * this.speed;
      this.world.y = THREE.MathUtils.clamp(
        this.world.y + (this.verticalVelocity + pitchVy) * dt,
        -12,
        4.0
      );
    } else {
      this.world.y = 0;
    }

    const shipY = Math.abs(this.world.y) > 0.05 ? this.world.y : waveY;
    playerMesh.position.set(this.world.x, shipY, this.world.z);
    playerMesh.rotation.y = this.heading;
    playerMesh.rotation.z = THREE.MathUtils.lerp(
      playerMesh.rotation.z,
      turnInput * 0.16 + Math.sin(elapsed * 1.4) * 0.04,
      0.12
    );
    playerMesh.rotation.x =
      this.pitch * 0.45 + Math.cos(elapsed * 1.1) * 0.035 - (this.dashTimer > 0 ? 0.08 : 0);
  }

  updateCamera(camera: THREE.PerspectiveCamera): void {
    const isFirstPerson = this.viewMode === 'fps' || this.viewMode === 'camera';
    const camDist = this.dashTimer > 0 ? 20 : 18;
    const baseY = this.world.y;
    const targetCamPos =
      this.viewMode === 'map'
        ? new THREE.Vector3(this.world.x, baseY + 46, this.world.z + 12)
        : isFirstPerson
          ? new THREE.Vector3(
              this.world.x - Math.sin(this.heading) * 0.6,
              baseY + 2.8,
              this.world.z - Math.cos(this.heading) * 0.6
            )
          : new THREE.Vector3(
              this.world.x + Math.sin(this.heading) * camDist * Math.cos(this.pitch * 0.5),
              baseY + 11.5 - Math.sin(this.pitch) * 8,
              this.world.z + Math.cos(this.heading) * camDist * Math.cos(this.pitch * 0.5)
            );

    camera.position.lerp(targetCamPos, isFirstPerson ? 0.35 : 0.08);
    if (isFirstPerson) {
      camera.lookAt(
        this.world.x - Math.sin(this.heading) * 20 * Math.cos(this.pitch),
        baseY + 2.2 + Math.sin(this.pitch) * 20,
        this.world.z - Math.cos(this.heading) * 20 * Math.cos(this.pitch)
      );
    } else {
      camera.lookAt(this.world.x, baseY + 1.2 + Math.sin(this.pitch) * 4, this.world.z);
    }

    const targetFov = this.dashTimer > 0 ? 70 : 60;
    if (Math.abs(camera.fov - targetFov) > 0.2) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.12);
      camera.updateProjectionMatrix();
    }
  }
}
