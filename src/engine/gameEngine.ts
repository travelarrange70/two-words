import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { FloatingPopupManager } from '../ui/floatingPopups';
import { ARButton } from 'three/examples/jsm/webxr/ARButton.js';
import type { ItemEntity, PlayerProfile } from '../../types/gameEntities';
import { audioSfx } from './audioSfx';
import { CombatVfxManager } from './combatVfx';
import { EntityManager } from './entityManager';
import { GPSController } from './gpsController';
import { PlayerController } from './playerController';
import { createPlayerAvatar, createPlayerShip, type AvatarStyle } from './shipRenderer';
import {
  type AnimeWaterHandle,
  createAnimeSkyDome,
  createAnimeWaterMesh,
} from './shaders/animeWater';
import { DEFAULT_ORIGIN, geoToWorld3D, SpatialIndex } from './spatialIndex';
import { SubmergedWorldManager } from './submergedWorld';
import { mountControlsLegend, type ControlsLegendController } from '../ui/controlsLegend';
import { openEncounterModal } from '../ui/encounterModal';
import { mountMinimapRadar, type MinimapRadarController } from '../ui/minimapRadar';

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
  private readonly avatarMesh: THREE.Group;
  private readonly playerController = new PlayerController();
  private readonly combatVfx: CombatVfxManager;
  private readonly minimap: MinimapRadarController;
  private readonly controlsLegend: ControlsLegendController;
  private animeWater!: AnimeWaterHandle;
  private readonly submergedWorld = new SubmergedWorldManager();
  private skyDome!: THREE.Mesh;

  private hitstopFrames = 0;
  private timeOfDayOffset = 0;
  private reducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  private hemiLight!: THREE.HemisphereLight;
  private composer!: EffectComposer;
  private bloomPass!: UnrealBloomPass;
  private outlineEffect!: OutlineEffect;
  private floatingPopups!: FloatingPopupManager;
  private wayfinderChevrons: THREE.Mesh[] = [];
  private activeTargetWorld = new THREE.Vector3(24, 0, -24);
  private readonly keysPressed = new Set<string>();
  private clock = new THREE.Clock();
  private running = false;

  constructor(container: HTMLElement, player: PlayerProfile, callbacks: EngineCallbacks = {}) {
    this.container = container;
    this.player = player;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#070a18');
    // Fog disabled for clear visibility

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 400);
    this.camera.position.set(0, 12, 18);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.15, 0.2, 0.92);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.outlineEffect = new OutlineEffect(this.renderer, {
      defaultThickness: 0.003,
      defaultColor: [0.07, 0.09, 0.15],
      defaultAlpha: 0.9,
    });
    this.floatingPopups = new FloatingPopupManager(container);
    this.initWayfinderChevrons();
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
    this.playerMesh = createPlayerShip(player.teamColorHex);
    this.scene.add(this.playerMesh);

    this.avatarMesh = createPlayerAvatar(
      player.teamColorHex,
      (player as PlayerProfile & { avatarStyle?: Partial<AvatarStyle> }).avatarStyle
    );
    this.avatarMesh.visible = false;
    this.scene.add(this.avatarMesh);

    this.combatVfx = new CombatVfxManager(this.scene);
    this.minimap = mountMinimapRadar(this.container);
    this.controlsLegend = mountControlsLegend(this.container);
    this.entityManager = new EntityManager(this.scene, this.spatialIndex, 100);
    this.entityManager.seedAroundOrigin(DEFAULT_ORIGIN);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.gps.subscribe((geoState) => {
      if (geoState.currentPosition && geoState.originPosition) {
        const nextWorld = geoToWorld3D(geoState.currentPosition, geoState.originPosition);
        // Prevent distant real-world GPS locks from teleporting the player away from the seeded 3D arena
        if (Math.hypot(nextWorld.x, nextWorld.z) <= 500) {
          this.playerController.world = nextWorld;
        }
        void this.submergedWorld.loadAroundOrigin(geoState.currentPosition);
      }
      this.callbacks.onStatusChanged?.(
        `GPS: ${geoState.trackingStatus} (${this.playerController.world.x.toFixed(1)}m, ${this.playerController.world.z.toFixed(1)}m)`
      );
    });
  }

  private setupEnvironment(): void {
    this.hemiLight = new THREE.HemisphereLight('#3b2667', '#090d1e', 1.15);
    const dir = new THREE.DirectionalLight('#ffd6e7', 1.35);
    dir.position.set(25, 45, 20);
    this.scene.add(this.hemiLight, dir);

    this.skyDome = createAnimeSkyDome();
    this.scene.add(this.skyDome);

    this.animeWater = createAnimeWaterMesh();
    const initWaterMat = this.animeWater.mesh.material as THREE.ShaderMaterial;
    initWaterMat.transparent = true;
    initWaterMat.opacity = 0.72;
    this.scene.add(this.animeWater.mesh);
    this.scene.add(this.submergedWorld.group);
    void this.submergedWorld.loadAroundOrigin(DEFAULT_ORIGIN);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.gps.start();
    this.renderer.setAnimationLoop(() => {
      if (this.hitstopFrames > 0) {
        this.hitstopFrames--;
        if (!this.reducedMotion) {
          this.camera.position.x += (Math.random() - 0.5) * 0.35;
          this.camera.position.y += (Math.random() - 0.5) * 0.35;
        }
        if (this.renderer.xr.isPresenting) {
          this.renderer.render(this.scene, this.camera);
        } else {
          this.composer.render();
          this.outlineEffect.renderOutline(this.scene, this.camera);
        }
        return;
      }

      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;

      this.playerController.update(dt, elapsed, this.keysPressed, this.playerMesh, this.avatarMesh, (geo) => {
        this.player.geoCoordinates = geo;
      });

      const pw = this.playerController.world;
      this.animeWater.mesh.position.set(pw.x, 0, pw.z);
      this.skyDome.position.set(pw.x, 0, pw.z);
      this.animeWater.uniforms.uTime.value = elapsed;
      this.animeWater.uniforms.uPlayerPos.value.set(pw.x, 0, pw.z);

      // Dynamic Day/Night Ocean Lighting Cycle
      const cycle = (Math.sin((elapsed + this.timeOfDayOffset) * 0.05) + 1) * 0.5;
      const daySky = new THREE.Color('#4fc3ff');
      const sunsetSky = new THREE.Color('#f97316');
      const nightSky = new THREE.Color('#0f172a');
      const skyColor = cycle > 0.5 ? daySky.clone().lerp(sunsetSky, (1 - cycle) * 2) : nightSky.clone().lerp(sunsetSky, cycle * 2);
      (this.scene.background as THREE.Color).copy(skyColor);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(skyColor);
      }
      this.hemiLight.intensity = 0.45 + cycle * 0.75;

      this.playerController.updateCamera(this.camera);

      const collected = this.entityManager.update(pw, elapsed);
      const radarBlips = this.spatialIndex.queryRadius(pw, 100).map((e) => ({
        x: e.worldCoordinates.x,
        z: e.worldCoordinates.z,
        kind: (e.category === 'avatar' ? 'peer' : e.category === 'map_node' ? 'node' : 'item') as 'peer' | 'node' | 'item',
      }));
      this.minimap.update(pw, this.playerController.heading, radarBlips);
      for (const item of collected) {
        this.player.doubloons += item.valueDoubloons;
        audioSfx.playLoot();
        this.callbacks.onDoubloonsChanged?.(this.player.doubloons, item);
      }

      if (!this.reducedMotion && this.playerController.mode === 'ship' && (this.playerController.dashTimer > 0 || Math.random() < 0.15)) {
        this.combatVfx.spawnWindTrail(pw, this.playerController.heading, this.playerController.dashTimer > 0);
        this.combatVfx.spawnAkiraLightTrail(pw, this.playerController.heading, this.playerController.dashTimer > 0);
      }

      if (this.combatVfx.update(dt, elapsed)) {
        this.hitstopFrames = 4;
        const p = this.playerMesh.position;
        this.floatingPopups.spawn('💥 IMPACT!', new THREE.Vector3(p.x, 2.8, p.z), '#fb923c');
      }
      this.floatingPopups.update(dt, this.camera);
      this.updateWayfinderChevrons(elapsed);

      if (this.renderer.xr.isPresenting) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }
    });
  }

  spawnPlayerPopup(text: string, accentHex = '#fde047'): void {
    const p = this.playerMesh.position;
    this.floatingPopups.spawn(text, new THREE.Vector3(p.x, 3.2, p.z), accentHex);
  }

  private initWayfinderChevrons(): void {
    const geo = new THREE.ConeGeometry(0.55, 1.2, 3);
    geo.rotateX(Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#facc15' : '#38bdf8',
        transparent: true,
        opacity: 0.85,
      });
      const chevron = new THREE.Mesh(geo, mat);
      this.scene.add(chevron);
      this.wayfinderChevrons.push(chevron);
    }
  }

  private updateWayfinderChevrons(elapsed: number): void {
    const p = this.playerMesh.position;
    const dx = this.activeTargetWorld.x - p.x;
    const dz = this.activeTargetWorld.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 3) {
      for (const c of this.wayfinderChevrons) c.visible = false;
      return;
    }
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const yaw = Math.atan2(dirX, dirZ);

    for (let i = 0; i < this.wayfinderChevrons.length; i++) {
      const c = this.wayfinderChevrons[i];
      c.visible = true;
      const pulse = this.reducedMotion ? 0 : ((elapsed * 2.5 + i * 0.4) % 1) * 1.2;
      const stepDist = 4.5 + i * 3.2 + pulse;
      c.position.set(p.x + dirX * stepDist, 1.05, p.z + dirZ * stepDist);
      c.rotation.set(0, yaw, 0);
      (c.material as THREE.MeshBasicMaterial).opacity = Math.max(0.25, 0.9 - i * 0.14);
    }
  }

  private handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const key = e.key.toLowerCase();
    this.keysPressed.add(key);
    if (key === ' ' && this.playerController.triggerDash()) {
      audioSfx.playDash();
      this.callbacks.onStatusChanged?.('⚡ Wind Dash!');
    } else if (key === 'f' && this.playerController.canFireCannon()) {
      this.playerController.consumeCannonCooldown();
      this.combatVfx.fireCannon(this.playerController.world, this.playerController.heading);
      audioSfx.playCannon();
      this.callbacks.onStatusChanged?.('💥 Cannon Fired!');
    } else if (key === 'm') {
      const on = audioSfx.toggleAmbient();
      this.callbacks.onStatusChanged?.(on ? '🎵 Sea Shanty Ambient: ON' : '🔇 Sea Shanty Ambient: OFF');
    } else if (key === 't') {
      this.timeOfDayOffset += 21;
      this.callbacks.onStatusChanged?.('🌤️ Shifted Time of Day / Ocean Lighting');
    } else if (key === 'h') {
      const open = this.controlsLegend.toggle();
      this.callbacks.onStatusChanged?.(open ? '⌨️ Controls Legend Open' : '⌨️ Controls Legend Closed');
    } else if (key === 'r') {
      this.reducedMotion = !this.reducedMotion;
      this.callbacks.onStatusChanged?.(
        this.reducedMotion ? '♿ Reduced Motion: ON' : '♿ Reduced Motion: OFF'
      );
    } else if (key === 'e') {
      const target = this.entityManager.getNearestEncounter(this.playerController.world, 24);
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
    } else if (key === 'g') {
      const mode = this.playerController.toggleDisembark(this.playerMesh, this.avatarMesh);
      this.callbacks.onStatusChanged?.(
        mode === 'foot'
          ? '🚶 Disembarked! Walking on foot (Press G to board ship)'
          : '⛵ Boarded pirate ship!'
      );
    } else if (key === 'v') {
      this.cycleViewMode();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  public cycleViewMode(): string {
    const mode = this.playerController.cycleViewMode();
    this.playerMesh.visible = mode !== 'fps';
    const waterMat = this.animeWater.mesh.material as THREE.ShaderMaterial;
    waterMat.transparent = true;
    waterMat.opacity = mode === 'map' ? 0.42 : 0.72;
    this.callbacks.onStatusChanged?.(
      mode === 'map' ? '🗺️ Pirate Sea Chart (Submerged GIS)' : `📷 View: ${mode.toUpperCase()}`
    );
    return mode;
  }

  upsertPeer(peer: { id: string; name: string; lat: number; lng: number; altitude?: number; heading: number; faction?: string }): void {
    this.entityManager.upsertAvatar(peer, DEFAULT_ORIGIN);
  }

  upsertBuilding(b: { id?: string; name?: string; lat: number; lng: number; height?: number; type?: string }): void {
    this.entityManager.upsertBuilding(b, DEFAULT_ORIGIN);
  }

  removePeer(id: string): void {
    this.entityManager.removeEntity(id);
  }

  spawnBeacon(lat: number, lng: number, label: string, id = `beacon_${Date.now()}`): void {
    this.entityManager.upsertBeacon({ id, lat, lng, label }, DEFAULT_ORIGIN);
  }

  captureNearestTerritory(faction: string): { nodeName: string; nodeId: string; captured: boolean; progress: number } | null {
    const res = this.entityManager.captureNearestNode(this.playerController.world, faction, 26);
    if (!res) return null;
    return {
      nodeId: res.node.id,
      nodeName: res.node.name,
      captured: res.captured,
      progress: res.progress,
    };
  }

  applyUpgrade(upgradeId: 'wind_sails' | 'heavy_cannons' | 'golden_hull'): void {
    if (upgradeId === 'wind_sails') {
      this.playerController.speedMultiplier = 1.35;
    } else if (upgradeId === 'heavy_cannons') {
      this.playerController.cannonCooldownDuration = 0.22;
    } else if (upgradeId === 'golden_hull') {
      this.playerMesh.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshToonMaterial) {
          obj.material.color.set('#facc15');
        }
      });
    }
  }

  dispose(): void {
    this.running = false;
    this.gps.stop();
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.combatVfx.dispose();
    this.minimap.destroy();
    this.controlsLegend.destroy();
    this.entityManager.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
