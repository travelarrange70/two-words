import * as THREE from 'three';
import { ARButton } from 'three/examples/jsm/webxr/ARButton.js';
import type { ItemEntity, PlayerProfile, World3DCoordinates } from '../../types/gameEntities';
import { EntityManager } from './entityManager';
import { GPSController } from './gpsController';
import {
  type AnimeWaterHandle,
  createAnimeSkyDome,
  createAnimeWaterMesh,
  getAnimeWaveHeight,
} from './shaders/animeWater';
import { DEFAULT_ORIGIN, geoToWorld3D, SpatialIndex, world3DToGeo } from './spatialIndex';
import { openEncounterModal } from '../ui/encounterModal';

export interface EngineCallbacks {
  onDoubloonsChanged?: (doubloons: number, collected: ItemEntity) => void;
  onStatusChanged?: (statusText: string) => void;
}

/**
 * Modular WebXR / Three.js GameEngine orchestrator.
 */
export class GameEngine {
  private readonly container: HTMLElement;
  private readonly player: PlayerProfile;
  private readonly callbacks: EngineCallbacks;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly spatialIndex = new SpatialIndex(25);
  private readonly gps = new GPSController(DEFAULT_ORIGIN);
  private readonly entityManager: EntityManager;
  private readonly playerMesh: THREE.Group;
  private animeWater!: AnimeWaterHandle;
  private skyDome!: THREE.Mesh;

  private playerWorld: World3DCoordinates = { x: 0, y: 0, z: 0 };
  private playerHeading = 0;
  private playerSpeed = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private cannonCooldown = 0;
  private hitstopFrames = 0;
  private viewMode: 'chase' | 'map' | 'fps' = 'chase';
  private projectiles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
  private impactRings: Array<{ mesh: THREE.Mesh; life: number }> = [];
  private readonly keysPressed = new Set<string>();
  private clock = new THREE.Clock();
  private running = false;

  constructor(container: HTMLElement, player: PlayerProfile, callbacks: EngineCallbacks = {}) {
    this.container = container;
    this.player = player;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#4fc3ff');
    this.scene.fog = new THREE.FogExp2('#b4f4ff', 0.0045);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 400);
    this.camera.position.set(0, 12, 18);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.xr.enabled = true;
    this.renderer.xr.addEventListener('sessionstart', () => {
      this.skyDome.visible = false;
      this.animeWater.mesh.visible = false;
      this.callbacks.onStatusChanged?.('🥽 WebXR AR Active');
    });
    this.renderer.xr.addEventListener('sessionend', () => {
      this.skyDome.visible = true;
      this.animeWater.mesh.visible = true;
      this.callbacks.onStatusChanged?.('⚓ Desktop 3D Mode');
    });
    const arBtn = ARButton.createButton(this.renderer, { optionalFeatures: ['hit-test', 'local-floor'] });
    arBtn.style.bottom = '14px';
    arBtn.style.right = '18px';
    arBtn.style.left = 'auto';
    arBtn.style.transform = 'none';
    this.container.appendChild(arBtn);
    container.appendChild(this.renderer.domElement);

    this.setupEnvironment();
    this.playerMesh = this.createPlayerShip(player.teamColorHex);
    this.scene.add(this.playerMesh);

    this.entityManager = new EntityManager(this.scene, this.spatialIndex, 100);
    this.entityManager.seedAroundOrigin(DEFAULT_ORIGIN);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.gps.subscribe((geoState) => {
      if (geoState.currentPosition && geoState.originPosition) {
        this.playerWorld = geoToWorld3D(geoState.currentPosition, geoState.originPosition);
      }
      this.callbacks.onStatusChanged?.(
        `GPS: ${geoState.trackingStatus} (${this.playerWorld.x.toFixed(1)}m, ${this.playerWorld.z.toFixed(1)}m)`
      );
    });
  }

  private setupEnvironment(): void {
    const hemi = new THREE.HemisphereLight('#ffffff', '#19b5e5', 1.15);
    const dir = new THREE.DirectionalLight('#fff7d6', 1.5);
    dir.position.set(25, 45, 20);
    this.scene.add(hemi, dir);

    this.skyDome = createAnimeSkyDome();
    this.scene.add(this.skyDome);

    this.animeWater = createAnimeWaterMesh();
    this.scene.add(this.animeWater.mesh);
  }

  private createToonGradientMap(): THREE.DataTexture {
    const colors = new Uint8Array([95, 175, 255]);
    const texture = new THREE.DataTexture(colors, colors.length, 1, THREE.RedFormat);
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }

  private addInkOutline(mesh: THREE.Mesh, thickness = 1.045): void {
    const outlineMat = new THREE.MeshBasicMaterial({
      color: '#121826',
      side: THREE.BackSide,
    });
    const outline = new THREE.Mesh(mesh.geometry, outlineMat);
    outline.scale.setScalar(thickness);
    mesh.add(outline);
  }

  private createPlayerShip(colorHex: string): THREE.Group {
    const group = new THREE.Group();
    const gradientMap = this.createToonGradientMap();

    const hullMat = new THREE.MeshToonMaterial({ color: colorHex, gradientMap });
    const deckMat = new THREE.MeshToonMaterial({ color: '#d99b52', gradientMap });
    const trimMat = new THREE.MeshToonMaterial({ color: '#facc15', gradientMap });
    const mastMat = new THREE.MeshToonMaterial({ color: '#8b5a2b', gradientMap });
    const sailMat = new THREE.MeshToonMaterial({
      color: '#fffdf7',
      gradientMap,
      side: THREE.DoubleSide,
    });

    // Main hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 3.4), hullMat);
    hull.position.y = 0.42;
    this.addInkOutline(hull, 1.05);

    // Tapered anime prow
    const prow = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.4, 4), hullMat);
    prow.rotation.x = Math.PI / 2;
    prow.rotation.y = Math.PI / 4;
    prow.position.set(0, 0.48, -2.35);
    this.addInkOutline(prow, 1.06);

    // Wooden deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 3.1), deckMat);
    deck.position.y = 0.88;

    // Gold anime gunwale trim
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.14, 3.48), trimMat);
    trim.position.y = 0.82;

    // Mast & crow's nest
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.8, 8), mastMat);
    mast.position.y = 2.75;
    this.addInkOutline(mast, 1.08);

    const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.32, 8), deckMat);
    crowsNest.position.y = 4.15;
    this.addInkOutline(crowsNest, 1.07);

    // Billowing curved main sail
    const sailGeo = new THREE.PlaneGeometry(2.3, 2.1, 8, 8);
    const posAttr = sailGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const curve = Math.cos((x / 1.15) * (Math.PI / 2)) * 0.38 + Math.cos((y / 1.05) * (Math.PI / 2)) * 0.15;
      posAttr.setZ(i, -curve);
    }
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.position.set(0, 2.65, -0.15);

    // Masthead anime pennant
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.42),
      new THREE.MeshToonMaterial({ color: '#ef4444', gradientMap, side: THREE.DoubleSide })
    );
    flag.position.set(0.5, 4.55, 0);

    group.add(hull, prow, deck, trim, mast, crowsNest, sail, flag);
    return group;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.gps.start();
    this.renderer.setAnimationLoop(() => {
      if (this.hitstopFrames > 0) {
        this.hitstopFrames--;
        this.camera.position.x += (Math.random() - 0.5) * 0.35;
        this.camera.position.y += (Math.random() - 0.5) * 0.35;
        this.renderer.render(this.scene, this.camera);
        return;
      }

      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;
      if (this.cannonCooldown > 0) this.cannonCooldown = Math.max(0, this.cannonCooldown - dt);

      // Smooth 3D sailing physics: steering, acceleration, drag, and Spacebar Dash
      const turnInput =
        (this.keysPressed.has('a') || this.keysPressed.has('arrowleft') ? 1 : 0) -
        (this.keysPressed.has('d') || this.keysPressed.has('arrowright') ? 1 : 0);
      const throttleInput =
        (this.keysPressed.has('w') || this.keysPressed.has('arrowup') ? 1 : 0) -
        (this.keysPressed.has('s') || this.keysPressed.has('arrowdown') ? 0.5 : 0);

      if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);

      const turnRate = 2.4;
      this.playerHeading += turnInput * turnRate * dt;

      const maxSpeed = this.dashTimer > 0 ? 34 : 16;
      const accel = this.dashTimer > 0 ? 60 : 28;
      if (throttleInput !== 0) {
        this.playerSpeed += throttleInput * accel * dt;
      } else if (this.dashTimer > 0) {
        this.playerSpeed = maxSpeed;
      } else {
        this.playerSpeed *= Math.pow(0.08, dt);
      }
      this.playerSpeed = THREE.MathUtils.clamp(this.playerSpeed, -6, maxSpeed);

      if (Math.abs(this.playerSpeed) > 0.05) {
        const dx = -Math.sin(this.playerHeading) * this.playerSpeed * dt;
        const dz = -Math.cos(this.playerHeading) * this.playerSpeed * dt;
        this.playerWorld.x += dx;
        this.playerWorld.z += dz;
        this.player.geoCoordinates = world3DToGeo(this.playerWorld);
      }

      const waveY = getAnimeWaveHeight(this.playerWorld.x, this.playerWorld.z, elapsed);
      this.playerMesh.position.set(this.playerWorld.x, waveY, this.playerWorld.z);
      this.playerMesh.rotation.y = this.playerHeading;
      // Bank into turns + ride wave swells
      this.playerMesh.rotation.z = THREE.MathUtils.lerp(
        this.playerMesh.rotation.z,
        turnInput * 0.16 + Math.sin(elapsed * 1.4) * 0.04,
        0.12
      );
      this.playerMesh.rotation.x = Math.cos(elapsed * 1.1) * 0.035 - (this.dashTimer > 0 ? 0.08 : 0);

      // Keep anime ocean & sky centered on player
      this.animeWater.mesh.position.set(this.playerWorld.x, 0, this.playerWorld.z);
      this.skyDome.position.set(this.playerWorld.x, 0, this.playerWorld.z);
      this.animeWater.uniforms.uTime.value = elapsed;
      this.animeWater.uniforms.uPlayerPos.value.set(this.playerWorld.x, 0, this.playerWorld.z);

      // Dynamic chase camera behind ship heading + speed FOV
      const camDist = this.dashTimer > 0 ? 20 : 18;
      const targetCamPos =
        this.viewMode === 'map'
          ? new THREE.Vector3(this.playerWorld.x, 46, this.playerWorld.z + 12)
          : this.viewMode === 'fps'
            ? new THREE.Vector3(
                this.playerWorld.x - Math.sin(this.playerHeading) * 0.6,
                2.8,
                this.playerWorld.z - Math.cos(this.playerHeading) * 0.6
              )
            : new THREE.Vector3(
                this.playerWorld.x + Math.sin(this.playerHeading) * camDist,
                11.5,
                this.playerWorld.z + Math.cos(this.playerHeading) * camDist
              );
      this.camera.position.lerp(targetCamPos, this.viewMode === 'fps' ? 0.35 : 0.08);
      if (this.viewMode === 'fps') {
        this.camera.lookAt(
          this.playerWorld.x - Math.sin(this.playerHeading) * 20,
          2.2,
          this.playerWorld.z - Math.cos(this.playerHeading) * 20
        );
      } else {
        this.camera.lookAt(this.playerWorld.x, 1.2, this.playerWorld.z);
      }
      const targetFov = this.dashTimer > 0 ? 70 : 60;
      if (Math.abs(this.camera.fov - targetFov) > 0.2) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 0.12);
        this.camera.updateProjectionMatrix();
      }

      const collected = this.entityManager.update(this.playerWorld, elapsed);
      for (const item of collected) {
        this.player.doubloons += item.valueDoubloons;
        this.callbacks.onDoubloonsChanged?.(this.player.doubloons, item);
      }

      // Update cannon projectiles & anime impact rings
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
          this.hitstopFrames = 4;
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

      this.renderer.render(this.scene, this.camera);
    });
  }

  private handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const key = e.key.toLowerCase();
    this.keysPressed.add(key);
    if (key === ' ' && this.dashCooldown <= 0) {
      this.dashTimer = 0.45;
      this.dashCooldown = 1.6;
      this.callbacks.onStatusChanged?.('⚡ Wind Dash!');
    } else if (key === 'f' && this.cannonCooldown <= 0) {
      this.fireCannon();
    } else if (key === 'e') {
      const target = this.entityManager.getNearestEncounter(this.playerWorld, 24);
      if (target) {
        openEncounterModal(this.container, { id: target.id, name: target.name, rewardDoubloons: 25 }, (caught, reward) => {
          if (caught && reward > 0) {
            this.player.doubloons += reward;
            this.callbacks.onDoubloonsChanged?.(this.player.doubloons, {
              id: target.id,
              name: target.name,
              category: 'item',
              itemType: 'doubloons',
              rarity: 'rare',
              stackSize: 1,
              glowColorHex: '#fbbf24',
              metadata: {},
              valueDoubloons: reward,
              pickupRadiusMeters: 0,
              geoCoordinates: target.geoCoordinates,
              worldCoordinates: target.worldCoordinates,
              state: 'interacted',
              boundingRadiusMeters: 1,
              createdAtTimestamp: Date.now(),
              lastStateChangeTimestamp: Date.now(),
            });
            this.callbacks.onStatusChanged?.(`✨ BODIES COLLECTED! ${target.name} (+${reward} Doubloons)`);
          }
        });
      } else {
        this.callbacks.onStatusChanged?.('No encounter in range (24m)');
      }
    } else if (key === 'v') {
      const modes: Array<'chase' | 'map' | 'fps'> = ['chase', 'map', 'fps'];
      this.viewMode = modes[(modes.indexOf(this.viewMode) + 1) % modes.length];
      const waterMat = this.animeWater.mesh.material as THREE.ShaderMaterial;
      waterMat.transparent = this.viewMode === 'map';
      waterMat.opacity = this.viewMode === 'map' ? 0.45 : 1.0;
      this.callbacks.onStatusChanged?.(
        this.viewMode === 'map' ? '🗺️ Pirate Sea Chart (Submerged GIS)' : `📷 View: ${this.viewMode.toUpperCase()}`
      );
    }
  };

  private fireCannon(): void {
    this.cannonCooldown = 0.45;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 12),
      new THREE.MeshBasicMaterial({ color: '#f97316' })
    );
    const dirX = -Math.sin(this.playerHeading);
    const dirZ = -Math.cos(this.playerHeading);
    mesh.position.set(this.playerWorld.x + dirX * 2.5, 1.4, this.playerWorld.z + dirZ * 2.5);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      vel: new THREE.Vector3(dirX * 42, 4.5, dirZ * 42),
      life: 1.8,
    });
    this.callbacks.onStatusChanged?.('💥 Cannon Fired!');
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

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  upsertPeer(peer: { id: string; name: string; lat: number; lng: number; altitude?: number; heading: number; faction?: string }): void {
    this.entityManager.upsertAvatar(peer, DEFAULT_ORIGIN);
  }

  upsertBuilding(b: { id?: string; name?: string; lat: number; lng: number; height?: number; type?: string }): void {
    this.entityManager.upsertBuilding(b, DEFAULT_ORIGIN);
  }

  removePeer(id: string): void {
    this.entityManager.removeEntity(id);
  }

  dispose(): void {
    this.running = false;
    this.gps.stop();
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.entityManager.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
