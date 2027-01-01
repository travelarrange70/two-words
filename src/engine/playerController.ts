import * as THREE from 'three';
import type { World3DCoordinates } from '../../types/gameEntities';
import { getAnimeWaveHeight } from './shaders/animeWater';
import { world3DToGeo } from './spatialIndex';
import { AbilitySystem } from '../abilities/abilitySystem';
import { StateMachine } from '../state/stateMachine';
import { PLAYER_STATES, resolveDesiredPlayerState, type PlayerStateContext } from '../state/playerStates';
import { DIVE_STEPS, SEA_LEVEL_Y, SEABED_Y } from './depthConstants';

const VENT_DEPTH_M = -40;
const VENT_BOOST_MPS = 4;
const VENT_RAMP_M = 80;
const ATM_PER_METER = 0.1;
const AIR_RESERVE_DEPTH_M = 120;
const GAUGE_EMIT_DEPTH_M = 0.25;

export interface DiveGaugeState {
  depthY: number;
  submerged: boolean;
  pressureAtm: number;
  airRatio: number;
  ascentBoost: number;
  pitchDeg: number;
  rollDeg: number;
}

/**
 * Small depth-derived observable for the dive air/pressure gauge.
 * pressureAtm rises with depth (1 atm per 10 m); airRatio is the depth-scaled
 * air reserve (1 at surface, 0 at the -320m seabed), not a consumable timer.
 */
export class DiveGauge {
  private state: DiveGaugeState = {
    depthY: 0,
    submerged: false,
    pressureAtm: 1,
    airRatio: 1,
    ascentBoost: 0,
    pitchDeg: 0,
    rollDeg: 0,
  };
  private readonly listeners = new Set<(state: DiveGaugeState) => void>();

  get snapshot(): Readonly<DiveGaugeState> {
    return this.state;
  }

  subscribe(handler: (state: DiveGaugeState) => void): () => void {
    this.listeners.add(handler);
    handler(this.state);
    return () => {
      this.listeners.delete(handler);
    };
  }

  update(depthY: number, ascentBoost: number, pitchRad = 0, rollRad = 0): void {
    const submerged = depthY < -0.5;
    const pressureAtm = 1 + Math.max(0, -depthY) * ATM_PER_METER;
    const airRatio = THREE.MathUtils.clamp(
      1 - Math.max(0, -depthY) / AIR_RESERVE_DEPTH_M,
      0,
      1
    );
    const pitchDeg = Math.round(THREE.MathUtils.radToDeg(pitchRad));
    const rollDeg = Math.round(THREE.MathUtils.radToDeg(rollRad));
    const previous = this.state;
    if (
      Math.abs(depthY - previous.depthY) < GAUGE_EMIT_DEPTH_M &&
      Math.abs(pressureAtm - previous.pressureAtm) < 0.002 &&
      Math.abs(airRatio - previous.airRatio) < 0.002 &&
      ascentBoost === previous.ascentBoost &&
      pitchDeg === previous.pitchDeg &&
      rollDeg === previous.rollDeg
    ) {
      return;
    }
    this.state = { depthY, submerged, pressureAtm, airRatio, ascentBoost, pitchDeg, rollDeg };
    for (const handler of this.listeners) handler(this.state);
  }
}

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
  private strafeVelocity = 0;
  private diveTargetY: number | null = null;
  public pitch = 0;
  public roll = 0;
  public readonly stateMachine = new StateMachine<PlayerStateContext>('SurfaceSailing', PLAYER_STATES);
  public readonly abilitySystem = new AbilitySystem();
  public readonly diveGauge = new DiveGauge();

  constructor() {
    this.abilitySystem.registerAbility({
      id: 'wind.dash',
      name: 'Wind Dash',
      cooldownSec: 1.6,
      execute: () => {
        this.dashTimer = 0.45;
        this.dashCooldown = 1.6;
      },
    });
    this.abilitySystem.registerAbility({
      id: 'cannon.fire',
      name: 'Fire Cannon',
      cooldownSec: this.cannonCooldownDuration,
      execute: () => {
        this.cannonCooldown = this.cannonCooldownDuration;
      },
    });
  }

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
      avatarMesh.position.set(this.world.x, this.world.y + 0.2, this.world.z);
      return 'foot';
    }
    this.mode = 'ship';
    if (this.dockedShipPos) {
      this.world = { ...this.dockedShipPos };
      shipMesh.position.set(this.world.x, this.world.y, this.world.z);
    }
    avatarMesh.visible = false;
    return 'ship';
  }

  toggleSubmersible(): boolean {
    this.verticalVelocity = 0;
    this.pitch = 0;
    this.roll = 0;
    // Step through the shared dive waypoints (0 -> -160 -> -320 -> 0). The next target is
    // chosen from the nearest waypoint so pressing I mid-dive reverses sensibly instead of
    // stacking targets, and the final stop is the real ocean floor (SEABED_Y = -320).
    const currentY = this.diveTargetY ?? this.world.y;
    let nearest = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < DIVE_STEPS.length; i++) {
      const distance = Math.abs(DIVE_STEPS[i] - currentY);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = i;
      }
    }
    const next = (nearest + 1) % DIVE_STEPS.length;
    if (next === 0) {
      this.diveTargetY = SEA_LEVEL_Y;
      this.wasUnderwater = false;
      return false;
    }
    this.diveTargetY = DIVE_STEPS[next];
    this.wasUnderwater = true;
    return true;
  }

  triggerDash(): boolean {
    if (this.dashCooldown > 0) return false;
    return this.abilitySystem.tryActivate('wind.dash', { actorId: 'player' });
  }

  canFireCannon(): boolean {
    return this.cannonCooldown <= 0 && this.abilitySystem.getCooldownRemaining('cannon.fire') <= 0;
  }

  consumeCannonCooldown(): void {
    this.abilitySystem.tryActivate('cannon.fire', { actorId: 'player' });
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

  private isVentAscending(
    ascendInput: boolean,
    diveInput: boolean,
    pitchVy: number,
    verticalVelocity: number
  ): boolean {
    if (this.mode !== 'ship') return false;
    if (diveInput) return false;
    if (ascendInput) return true;
    return pitchVy > 0.5 || verticalVelocity > 0.5;
  }

  /**
   * Thermal-vent / bubble buoyancy while ascending from below -40m (up input
   * or upward momentum), ramping from 0 at the threshold to VENT_BOOST_MPS at
   * the seabed. Never fights a dive or a neutral hold.
   */
  private computeVentBoost(depthY: number, ascending: boolean): number {
    if (!ascending || depthY >= VENT_DEPTH_M) return 0;
    const ramp = THREE.MathUtils.clamp((VENT_DEPTH_M - depthY) / VENT_RAMP_M, 0, 1);
    return VENT_BOOST_MPS * ramp;
  }

  update(
    dt: number,
    elapsed: number,
    keysPressed: Set<string>,
    playerMesh: THREE.Group,
    avatarMesh: THREE.Group,
    onGeoUpdated: (geo: ReturnType<typeof world3DToGeo>) => void,
    origin?: Parameters<typeof world3DToGeo>[1]
  ): void {
    this.abilitySystem.tick(dt);
    if (this.cannonCooldown > 0) this.cannonCooldown = Math.max(0, this.cannonCooldown - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);

    const stateCtx: PlayerStateContext = {
      depthY: this.world.y,
      mode: this.mode,
      speed: this.speed,
    };
    const desiredState = resolveDesiredPlayerState(stateCtx);
    this.stateMachine.transitionTo(desiredState, stateCtx);
    this.stateMachine.update(stateCtx, dt);

    const turnInput =
      (keysPressed.has('a') || keysPressed.has('arrowleft') ? 1 : 0) -
      (keysPressed.has('d') || keysPressed.has('arrowright') ? 1 : 0);
    const throttleInput =
      (keysPressed.has('w') || keysPressed.has('arrowup') ? 1 : 0) -
      (keysPressed.has('s') || keysPressed.has('arrowdown') ? 0.5 : 0);
    const strafeInput =
      (keysPressed.has('x') ? 1 : 0) - (keysPressed.has('z') ? 1 : 0);
    const pitchInput =
      (keysPressed.has('o') ? 1 : 0) - (keysPressed.has('k') ? 1 : 0);
    const rollInput =
      (keysPressed.has('j') ? 1 : 0) - (keysPressed.has('l') ? 1 : 0);
    const verticalInput =
      (keysPressed.has('u') || keysPressed.has('pageup') ? 1 : 0) -
      (keysPressed.has('c') || keysPressed.has('q') || keysPressed.has('pagedown') ? 1 : 0);

    const turnRate = this.mode === 'foot' ? 3.4 : 2.4;
    this.heading += turnInput * turnRate * dt;
    if (pitchInput !== 0) {
      this.pitch = THREE.MathUtils.clamp(this.pitch + pitchInput * 1.6 * dt, -1.25, 1.25);
    }
    if (rollInput !== 0) {
      this.roll = THREE.MathUtils.clamp(this.roll + rollInput * 2.2 * dt, -Math.PI, Math.PI);
    } else {
      this.roll = THREE.MathUtils.lerp(this.roll, 0, 1 - Math.exp(-3.5 * dt));
    }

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

    const targetStrafe = strafeInput * (this.mode === 'foot' ? 8 : 12);
    this.strafeVelocity = THREE.MathUtils.lerp(
      this.strafeVelocity,
      targetStrafe,
      1 - Math.exp(-6 * dt)
    );

    const WATER_LEVEL = 0;
    const HYSTERESIS = 0.25;
    const isUnderwater =
      this.world.y < (this.wasUnderwater ? WATER_LEVEL + HYSTERESIS : WATER_LEVEL - HYSTERESIS);
    this.wasUnderwater = isUnderwater;

    const drag = isUnderwater ? 4.5 : 2.5;
    const targetVy = verticalInput * (isUnderwater ? 22 : 8);
    const previousVy = this.verticalVelocity;
    this.verticalVelocity = THREE.MathUtils.lerp(
      this.verticalVelocity,
      targetVy,
      1 - Math.exp(-drag * dt)
    );
    const pitchVy = Math.sin(this.pitch) * this.speed;
    const ventAscending = this.isVentAscending(
      keysPressed.has('u') || keysPressed.has('pageup'),
      keysPressed.has('c') || keysPressed.has('q') || keysPressed.has('pagedown'),
      pitchVy,
      previousVy
    );
    let ventBoost = 0;

    const movedHorizontal =
      Math.abs(this.speed) > 0.05 || Math.abs(this.strafeVelocity) > 0.05;
    if (movedHorizontal) {
      const forwardScale = isUnderwater ? Math.cos(this.pitch) : 1;
      this.world.x +=
        (-Math.sin(this.heading) * this.speed * forwardScale +
          Math.cos(this.heading) * this.strafeVelocity) *
        dt;
      this.world.z +=
        (-Math.cos(this.heading) * this.speed * forwardScale -
          Math.sin(this.heading) * this.strafeVelocity) *
        dt;
      onGeoUpdated(world3DToGeo(this.world, origin));
    }

    if (verticalInput !== 0 || Math.abs(this.pitch) > 0.08) {
      this.diveTargetY = null;
    }

    if (this.diveTargetY !== null) {
      this.world.y = THREE.MathUtils.lerp(this.world.y, this.diveTargetY, 1 - Math.exp(-3.8 * dt));
      if (Math.abs(this.world.y - this.diveTargetY) < 0.05) {
        this.world.y = this.diveTargetY;
        this.diveTargetY = null;
      }
    } else if (verticalInput !== 0 || Math.abs(this.pitch) > 0.08 || this.world.y < -0.05) {
      ventBoost = this.computeVentBoost(this.world.y, ventAscending);
      this.world.y = THREE.MathUtils.clamp(
        this.world.y + (this.verticalVelocity + pitchVy + ventBoost) * dt,
        SEABED_Y,
        SEA_LEVEL_Y
      );
    } else {
      this.world.y = SEA_LEVEL_Y;
    }

    this.diveGauge.update(this.world.y, ventBoost, this.pitch, this.roll);

    if (this.mode === 'foot') {
      const walkBob = Math.abs(this.speed) > 0.3 ? Math.abs(Math.sin(elapsed * 11)) * 0.25 : 0;
      const jumpArc = this.dashTimer > 0 ? Math.sin((this.dashTimer / 0.45) * Math.PI) * 1.4 : 0;
      const footBaseY = Math.abs(this.world.y) > 0.05 ? this.world.y : 0.15;
      avatarMesh.position.set(this.world.x, footBaseY + walkBob + jumpArc, this.world.z);
      avatarMesh.rotation.y = this.heading;
      avatarMesh.rotation.x = isUnderwater ? this.pitch * 0.35 : 0;
      avatarMesh.rotation.z = turnInput * 0.1 + this.roll * 0.4;
      return;
    }

    const waveY = getAnimeWaveHeight(this.world.x, this.world.z, elapsed);
    const submersion = THREE.MathUtils.clamp(-this.world.y / 1.5, 0, 1);
    const surfaceFactor = 1 - submersion;
    const targetShipY = this.world.y + waveY * surfaceFactor;
    const shipY = Number.isFinite(targetShipY) ? targetShipY : 0;
    playerMesh.position.set(this.world.x, shipY, this.world.z);
    playerMesh.rotation.y = this.heading;
    playerMesh.rotation.z = THREE.MathUtils.lerp(
      playerMesh.rotation.z,
      turnInput * 0.16 + this.roll + Math.sin(elapsed * 1.4) * 0.04 * surfaceFactor,
      0.12
    );
    playerMesh.rotation.x =
      this.pitch * 0.45 +
      Math.cos(elapsed * 1.1) * 0.035 * surfaceFactor -
      (this.dashTimer > 0 ? 0.08 : 0);
  }

  updateCamera(camera: THREE.PerspectiveCamera): void {
    const isFirstPerson = this.viewMode === 'fps' || this.viewMode === 'camera';
    const camDist = this.dashTimer > 0 ? 20 : 18;
    const baseY = this.world.y;
    const isSubmerged = baseY < -0.5;
    const chaseCamHeight = isSubmerged ? baseY + 4.5 : baseY + 11.5;
    // Sea-chart view is a top-down overview: never let it sink below the waterline or
    // inside the sunken towers when the boat is at depth.
    const mapCamY = Math.max(baseY + 46, 34);
    const targetCamPos =
      this.viewMode === 'map'
        ? new THREE.Vector3(this.world.x, mapCamY, this.world.z + 12)
        : isFirstPerson
          ? new THREE.Vector3(
              this.world.x - Math.sin(this.heading) * 0.6,
              baseY + (isSubmerged ? 1.6 : 2.8),
              this.world.z - Math.cos(this.heading) * 0.6
            )
          : new THREE.Vector3(
              this.world.x + Math.sin(this.heading) * camDist * Math.cos(this.pitch * 0.5),
              chaseCamHeight - Math.sin(this.pitch) * 8,
              this.world.z + Math.cos(this.heading) * camDist * Math.cos(this.pitch * 0.5)
            );

    camera.position.lerp(targetCamPos, isFirstPerson ? 0.35 : 0.14);
    // Only nudge the camera off the water plane at the surface; at depth a camera near
    // y=0 is a legitimate mid-dive chase position and must not be snapped.
    if (baseY > -0.5 && Math.abs(camera.position.y) < 0.25) {
      camera.position.y = 0.35;
    }
    // Hard safety net: the camera never clips through the seabed.
    camera.position.y = Math.max(camera.position.y, SEABED_Y + 1);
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
