import * as THREE from 'three';
import { SEABED_Y } from './depthConstants';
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
import { InteractiveWorldProps } from './interactiveWorldProps';
import { SeaMerchantShrine } from './seaMerchantShrine';
import { HarborLighthouse } from './harborLighthouse';
import { CelestialSkyLife } from './celestialSkyLife';
import { ArInteractionManager } from './arInteractionManager';
import { PlayerController, type ViewMode } from './playerController';
import { animatePlayerShip, createPlayerAvatar, createPlayerShip, customizePlayerShip, type AvatarStyle } from './shipRenderer';
import {
  type AnimeWaterHandle,
  createAnimeSkyDome,
  createAnimeWaterMesh,
} from './shaders/animeWater';
import { DEFAULT_ORIGIN, geoToWorld3D, world3DToGeo, SpatialIndex } from './spatialIndex';
import { SubmergedWorldManager, sampleDepthAtmosphere, type DepthAtmosphere } from './submergedWorld';
import { InteractionScanner } from '../input/interactionScanner';
import { VerbRegistry } from '../verbs/verbRegistry';
import { MmoReplicationClient } from '../mmo/mmoClient';
import { ZoneManager } from '../mmo/zoneManager';
import { CommunityManager } from '../mmo/communityManager';
import { EconomyManager } from '../mmo/economyManager';
import { MmorpgCoreSystems } from '../mmo/mmorpgCoreSystems';
import { mountControlsLegend, type ControlsLegendController } from '../ui/controlsLegend';
import { openEncounterModal } from '../ui/encounterModal';
import { classifyLocationKind, openLocationScreen } from '../ui/locationScreenModal';
import { mountMinimapRadar, type MinimapRadarController } from '../ui/minimapRadar';
import { mountViewModeLayers, type ViewModeLayersController } from '../ui/viewModeLayers';

export interface EngineCallbacks {
  onDoubloonsChanged?: (doubloons: number, collected?: ItemEntity) => void;
  onStatusChanged?: (statusText: string) => void;
  onViewModeChanged?: (mode: ViewMode) => void;
  onDisembarkChanged?: (mode: 'ship' | 'foot') => void;
  onDepthChanged?: (depthY: number) => void;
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
  private readonly interactionScanner = new InteractionScanner();
  private readonly verbRegistry = new VerbRegistry();
  public readonly mmoClient: MmoReplicationClient;
  public readonly zoneManager = new ZoneManager();
  public readonly communityManager = new CommunityManager();
  public readonly economyManager = new EconomyManager();
  public readonly mmoSystems = new MmorpgCoreSystems();
  private readonly combatVfx: CombatVfxManager;
  private readonly minimap: MinimapRadarController;
  private readonly controlsLegend: ControlsLegendController;
  private readonly viewModeLayers: ViewModeLayersController;
  private animeWater!: AnimeWaterHandle;
  private readonly submergedWorld = new SubmergedWorldManager();
  private skyDome!: THREE.Mesh;

  private skyDomeHandle!: ReturnType<typeof createAnimeSkyDome>;
  private readonly daySkyColor = new THREE.Color('#4fc3ff');
  private readonly sunsetSkyColor = new THREE.Color('#f97316');
  private readonly nightSkyColor = new THREE.Color('#0f172a');
  private readonly dayZenithColor = new THREE.Color('#1659c7');
  private readonly nightZenithColor = new THREE.Color('#050816');
  private readonly dayHorizonColor = new THREE.Color('#c8f7ff');
  private readonly nightHorizonColor = new THREE.Color('#1e293b');
  private readonly workSkyColor = new THREE.Color();
  private readonly workZenithColor = new THREE.Color();
  private readonly workHorizonColor = new THREE.Color();
  private readonly deepWaterColor = new THREE.Color('#04243a');
  private readonly depthAtmosphere: DepthAtmosphere = {
    fogColor: new THREE.Color(),
    fogDensity: 0,
    hemiIntensity: 0,
  };
  private hitstopFrames = 0;
  private announcedSubmergedReady = false;
  private timeOfDayOffset = 0;
  private reducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  private hemiLight!: THREE.HemisphereLight;
  private composer!: EffectComposer;
  private bloomPass!: UnrealBloomPass;
  private outlineEffect!: OutlineEffect;
  private floatingPopups!: FloatingPopupManager;
  private worldProps!: InteractiveWorldProps;
  private seaShrine!: SeaMerchantShrine;
  private lighthouse!: HarborLighthouse;
  private skyLife!: CelestialSkyLife;
  public readonly arInteraction = new ArInteractionManager();
  private wayfinderChevrons: THREE.Mesh[] = [];
  private activeTargetWorld = new THREE.Vector3(24, 0, -24);
  private activeLocationOpen = false;
  private readonly recentlyExitedLocations = new Set<string>();
  private readonly keysPressed = new Set<string>();
  private clock = new THREE.Clock();
    private running = false;
    private looking = false;
    private lastLookX = 0;
    private lastLookY = 0;
    private readonly onPointerDown = (e: PointerEvent): void => {
      this.looking = true;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
    };
    private readonly onPointerMove = (e: PointerEvent): void => {
      if (!this.looking) return;
      this.playerController.applyLookDelta(e.clientX - this.lastLookX, e.clientY - this.lastLookY);
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
    };
    private readonly onPointerUp = (): void => {
      this.looking = false;
    };

  private readonly cleanUi: boolean;

  constructor(container: HTMLElement, player: PlayerProfile, callbacks: EngineCallbacks = {}, cleanUi = false) {
    this.cleanUi = cleanUi;
    this.container = container;
    this.player = player;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#070a18');
    this.mmoClient = new MmoReplicationClient(this.player.id);
    this.verbRegistry.register({
      id: 'world.touch',
      verb: 'touch',
      label: 'Touch / Interact',
      execute: (ctx) => {
        this.callbacks.onStatusChanged?.(`✨ Interacted with ${ctx.targetId ?? 'object'}`);
      },
    });
    // Fog disabled for clear visibility

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1800);
    this.camera.position.set(0, 12, 18);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.position = 'relative';
    this.renderer.domElement.style.zIndex = '1';

    this.worldProps = new InteractiveWorldProps(this.scene);
    this.seaShrine = new SeaMerchantShrine(this.scene);
    this.lighthouse = new HarborLighthouse(this.scene);
    this.skyLife = new CelestialSkyLife(this.scene);
    this.renderer.domElement.addEventListener('pointerdown', (ev) => {
      const lighthouseHit = this.lighthouse.tryInteract(
        ev.clientX,
        ev.clientY,
        this.renderer.domElement,
        this.camera
      );
      if (lighthouseHit) {
        if (!lighthouseHit.onCooldown && lighthouseHit.doubloons > 0) {
          this.player.doubloons += lighthouseHit.doubloons;
          this.callbacks.onDoubloonsChanged?.(this.player.doubloons);
          this.spawnPlayerPopup(`🗼 +${lighthouseHit.doubloons}🪙`, '#fef08a');
        } else {
          this.spawnPlayerPopup('🗼 Signal Lit!', '#fde047');
        }
        this.callbacks.onStatusChanged?.(
          `🗼 ${lighthouseHit.name}: "${lighthouseHit.signalMessage}"`
        );
        return;
      }

      const shrineHit = this.seaShrine.tryInteract(
        ev.clientX,
        ev.clientY,
        this.renderer.domElement,
        this.camera
      );
      if (shrineHit) {
        if (!shrineHit.onCooldown && shrineHit.doubloons > 0) {
          this.player.doubloons += shrineHit.doubloons;
          this.callbacks.onDoubloonsChanged?.(this.player.doubloons);
          this.spawnPlayerPopup(`⛩️ +${shrineHit.doubloons}🪙`, '#fef08a');
        } else {
          this.spawnPlayerPopup('🏮 Ahoy!', '#7dd3fc');
        }
        this.callbacks.onStatusChanged?.(
          `⛩️ ${shrineHit.speaker}: "${shrineHit.dialogue}"`
        );
        return;
      }

      const hit = this.worldProps.tryInteract(
        ev.clientX,
        ev.clientY,
        this.renderer.domElement,
        this.camera
      );
      if (!hit) {
        const arHit = this.arInteraction.tryInteract(
          ev.clientX,
          ev.clientY,
          this.renderer.domElement,
          this.camera
        );
        if (!arHit) return;
        if (arHit.doubloons && arHit.doubloons > 0) {
          this.player.doubloons += arHit.doubloons;
          this.callbacks.onDoubloonsChanged?.(this.player.doubloons);
          this.spawnPlayerPopup(`${arHit.label} +${arHit.doubloons}🪙`, '#fde047');
        } else {
          this.spawnPlayerPopup(arHit.label, '#7dd3fc');
        }
        this.callbacks.onStatusChanged?.(
          arHit.message ?? `${arHit.label}: ${arHit.actionLabel}`
        );
        return;
      }
      this.player.doubloons += hit.doubloons;
      this.callbacks.onDoubloonsChanged?.(this.player.doubloons);
      const icon = hit.kind === 'fish' ? '🐟' : '🪨';
      this.spawnPlayerPopup(
        `${icon} +${hit.doubloons}🪙`,
        hit.kind === 'fish' ? '#7dd3fc' : '#fde047'
      );
      this.callbacks.onStatusChanged?.(
        `${icon} Interacted with ${hit.name} (+${hit.doubloons} Doubloons${hit.bonusSpin ? ' + Free Spin!' : ''})`
      );
    });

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
    this.floatingPopups.setReducedMotion(this.reducedMotion);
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
    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      navigator.xr
        .isSessionSupported('immersive-ar')
        .then((supported) => {
          if (this.cleanUi || !supported) return;
          const arBtn = ARButton.createButton(this.renderer, {
            optionalFeatures: ['hit-test', 'local-floor'],
          });
          arBtn.style.bottom = '14px';
          arBtn.style.right = '18px';
          arBtn.style.left = 'auto';
          arBtn.style.transform = 'none';
          this.container.appendChild(arBtn);
        })
        .catch(() => {
          // WebXR not available; Camera AR View mode remains available in HUD.
        });
    }
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
        window.addEventListener('pointermove', this.onPointerMove);
        window.addEventListener('pointerup', this.onPointerUp);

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
    this.viewModeLayers = mountViewModeLayers(this.container);
    this.entityManager = new EntityManager(this.scene, this.spatialIndex, 100);
    this.entityManager.seedAroundOrigin(this.gps.getOrigin());

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.gps.subscribe((geoState) => {
      if (geoState.currentPosition && geoState.originPosition) {
        const currentDepthY = this.playerController.world.y;
        const nextWorld = geoToWorld3D(geoState.currentPosition, geoState.originPosition);
        if (Math.hypot(nextWorld.x, nextWorld.z) <= 500) {
          this.playerController.world = { ...nextWorld, y: currentDepthY };
        } else {
          // Real GPS lock is far from the old origin — re-center the origin onto the player's GPS position
          this.playerController.world = { x: 0, y: currentDepthY, z: 0 };
          this.entityManager.seedAroundOrigin(geoState.currentPosition);
          this.gps.lockOrigin(geoState.currentPosition);
        }
        this.player.geoCoordinates = { ...geoState.currentPosition };
        this.viewModeLayers.updatePosition(
          geoState.currentPosition.latitude,
          geoState.currentPosition.longitude,
          this.playerController.heading
        );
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

    this.skyDomeHandle = createAnimeSkyDome();
    this.skyDome = this.skyDomeHandle.mesh;
    this.scene.add(this.skyDome);

    this.animeWater = createAnimeWaterMesh();
    this.animeWater.uniforms.uOpacity.value = 0.12;
    this.scene.add(this.animeWater.mesh);
    this.scene.add(this.submergedWorld.group);
    this.submergedWorld.setCamera(this.camera);
    this.submergedWorld.onDataStatus = (status, message) => {
      if (status === 'ready') {
        if (this.announcedSubmergedReady) return;
        this.announcedSubmergedReady = true;
      } else {
        this.announcedSubmergedReady = false;
      }
      this.callbacks.onStatusChanged?.(message);
    };
    void this.submergedWorld.loadAroundOrigin(this.gps.getOrigin());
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
        }
        return;
      }

      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;

      this.playerController.update(dt, elapsed, this.keysPressed, this.playerMesh, this.avatarMesh, (geo) => {
        this.player.geoCoordinates = geo;
        this.viewModeLayers.updatePosition(geo.latitude, geo.longitude, this.playerController.heading);
      }, this.gps.getOrigin());

      const pw = this.playerController.world;
      const zoneUpdate = this.zoneManager.updateDepth(pw.y);
      if (zoneUpdate.changed) {
        this.mmoClient.setZone(zoneUpdate.zoneId);
      }
      const nearestTarget = this.entityManager.getNearestEncounter(pw, 24);
      if (nearestTarget) {
        const dx = nearestTarget.worldCoordinates.x - pw.x;
        const dy = nearestTarget.worldCoordinates.y - pw.y;
        const dz = nearestTarget.worldCoordinates.z - pw.z;
        const dist = Math.hypot(dx, dy, dz);
        this.interactionScanner.update([
          {
            targetId: nearestTarget.id,
            label: nearestTarget.name,
            actionKey: 'E',
            distanceMeters: dist,
            trigger: () => {
              this.verbRegistry.execute('world.touch', {
                actorId: this.player.id,
                targetId: nearestTarget.id,
                verb: 'touch',
              });
            },
          },
        ]);
      } else {
        this.interactionScanner.update([]);
      }
      this.animeWater.mesh.position.set(pw.x, 0, pw.z);
      this.skyDome.position.set(pw.x, 0, pw.z);
      // Keep player GPS & all view-mode map layers continuously anchored to real-world coordinates
      const liveGeo = world3DToGeo(pw, this.gps.getOrigin());
      this.player.geoCoordinates = liveGeo;
      this.viewModeLayers.updatePosition(
        liveGeo.latitude,
        liveGeo.longitude,
        this.playerController.heading
      );
      this.animeWater.uniforms.uTime.value = this.reducedMotion ? 0 : elapsed;
      this.animeWater.uniforms.uPlayerPos.value.set(pw.x, 0, pw.z);
      if (!this.reducedMotion) {
        this.submergedWorld.update(dt);
        animatePlayerShip(this.playerMesh, elapsed);
      }

      // Dynamic Day/Night Ocean Lighting Cycle (zero per-frame allocations)
      const cycle = (Math.sin((elapsed + this.timeOfDayOffset) * 0.05) + 1) * 0.5;
      if (cycle > 0.5) {
        this.workSkyColor.copy(this.daySkyColor).lerp(this.sunsetSkyColor, (1 - cycle) * 2);
      } else {
        this.workSkyColor.copy(this.nightSkyColor).lerp(this.sunsetSkyColor, cycle * 2);
      }
      this.workZenithColor.copy(this.nightZenithColor).lerp(this.dayZenithColor, cycle);
      this.workHorizonColor.copy(this.nightHorizonColor).lerp(this.dayHorizonColor, cycle);

      this.skyDomeHandle.uniforms.uMidColor.value.copy(this.workSkyColor);
      this.skyDomeHandle.uniforms.uZenithColor.value.copy(this.workZenithColor);
      this.skyDomeHandle.uniforms.uHorizonColor.value.copy(this.workHorizonColor);
      this.skyDomeHandle.uniforms.uSunDir.value.set(0.45, -0.15 + cycle * 0.9, 0.35).normalize();
      this.skyDomeHandle.uniforms.uTime.value = this.reducedMotion ? 0 : elapsed;
      this.animeWater.uniforms.uSunDir.value.copy(this.skyDomeHandle.uniforms.uSunDir.value);
      this.animeWater.uniforms.uHorizonColor.value.copy(this.workHorizonColor);

      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this.workSkyColor);
      }
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(this.workSkyColor);
      }
      this.hemiLight.intensity = 0.45 + cycle * 0.75;

      this.playerController.updateCamera(this.camera);
      this.callbacks.onDepthChanged?.(pw.y);

      // Smooth underwater camera fog, background & translucent water transition (AGENTS.md UNIT 2)
      const camY = this.camera.position.y;
      const underwaterBlend = THREE.MathUtils.clamp((0.2 - camY) / 3.2, 0, 1);
      const isCameraAr = this.playerController.viewMode === 'camera';
      const isMapMode = this.playerController.viewMode === 'map';

      if (!isCameraAr) {
        const baseOpacity = isMapMode ? 0.06 : 0.14;
        const submergedCanopyOpacity = isMapMode ? 0.10 : 0.24;
        this.animeWater.uniforms.uOpacity.value = THREE.MathUtils.lerp(
          baseOpacity,
          submergedCanopyOpacity,
          underwaterBlend
        );
        this.skyDomeHandle.uniforms.uUnderwaterBlend.value = underwaterBlend;
      } else {
        this.skyDomeHandle.uniforms.uUnderwaterBlend.value = 0;
      }

      const depthAtmo = sampleDepthAtmosphere(camY, this.depthAtmosphere);
      const depthBlend = THREE.MathUtils.clamp(-camY / Math.abs(SEABED_Y), 0, 1);
      if (depthAtmo.fogDensity > 0.0001 && !isCameraAr) {
        if (!(this.scene.fog instanceof THREE.FogExp2)) {
          this.scene.fog = new THREE.FogExp2('#04243a', 0.0);
        }
        this.scene.fog.color.copy(depthAtmo.fogColor);
        this.scene.fog.density = depthAtmo.fogDensity;
        if (this.scene.background instanceof THREE.Color) {
          this.scene.background.copy(depthAtmo.fogColor);
        }
        const surfaceHemi = 0.45 + cycle * 0.75;
        this.hemiLight.intensity = THREE.MathUtils.lerp(
          surfaceHemi,
          depthAtmo.hemiIntensity,
          depthBlend
        );
      } else if (this.scene.fog !== null) {
        this.scene.fog = null;
      }

      this.worldProps.update(elapsed);
      this.seaShrine.update(elapsed);
      this.lighthouse.update(elapsed);
      this.skyLife.update(elapsed);

      const collected = this.entityManager.update(pw, elapsed);
      const nearby = this.spatialIndex.queryRadius(pw, 100);
      const radarBlips = nearby.map((e) => {
        let kind: 'peer' | 'node' | 'store' | 'chest' = 'chest';
        if (e.category === 'avatar') {
          kind = 'peer';
        } else {
          const locKind = classifyLocationKind(e.id, e.name, e.category);
          kind = locKind === 'bar' || locKind === 'store' ? 'store' : e.category === 'map_node' ? 'node' : 'chest';
        }
        return { x: e.worldCoordinates.x, z: e.worldCoordinates.z, kind };
      });
      this.minimap.update(pw, this.playerController.heading, radarBlips, this.playerController.mode);
      this.viewModeLayers.updateMarkers?.(
        nearby.map((e) => ({
          id: e.id,
          name: e.name,
          lat: e.geoCoordinates.latitude,
          lng: e.geoCoordinates.longitude,
          kind: e.category === 'map_node' ? 'island' : e.metadata?.partner ? 'store' : 'token',
        }))
      );

      for (const id of Array.from(this.recentlyExitedLocations)) {
        const match = nearby.find((e) => e.id === id);
        if (!match || Math.hypot(match.worldCoordinates.x - pw.x, match.worldCoordinates.z - pw.z) > 18) {
          this.recentlyExitedLocations.delete(id);
        }
      }
      if (!this.activeLocationOpen && !this.cleanUi) {
        const entered = nearby.find((e) => {
          if (e.state !== 'active' || this.recentlyExitedLocations.has(e.id)) return false;
          if (e.category !== 'map_node' && !e.metadata?.partner) return false;
          const dist = Math.hypot(e.worldCoordinates.x - pw.x, e.worldCoordinates.z - pw.z);
          const triggerRadius = e.category === 'map_node' ? 11 : 7;
          return dist <= triggerRadius;
        });
        if (entered) {
          this.openVenueScreen(entered);
        }
      }

      for (const item of collected) {
        this.player.doubloons += item.valueDoubloons;
        if (item.itemType === 'pirate_sword') {
          this.player.stats.attackPower += 8;
        } else if (item.itemType === 'wooden_leg') {
          this.player.stats.maxHp += 15;
          this.player.stats.hp = Math.min(this.player.stats.maxHp, this.player.stats.hp + 15);
        } else if (item.itemType === 'captain_hat') {
          this.player.stats.maxHp += 10;
          this.playerController.speedMultiplier += 0.1;
        } else if (item.itemType === 'spyglass') {
          this.playerController.speedMultiplier += 0.15;
        }
        audioSfx.playLoot();
        this.callbacks.onDoubloonsChanged?.(this.player.doubloons, item);
        // Item/doubloon pickups stay in-world without opening slots/venue modals
        this.spawnPlayerPopup(`+${item.valueDoubloons}🪙`, '#fde047');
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

  private openVenueScreen(entity: { id: string; name: string; category: string }, rewardDoubloons = 40): void {
    this.activeLocationOpen = true;
    this.keysPressed.clear();
    const kind = classifyLocationKind(entity.id, entity.name, entity.category);
    openLocationScreen(
      this.container,
      { id: entity.id, name: entity.name, kind, rewardDoubloons },
      {
        getDoubloons: () => this.player.doubloons,
        onDeltaDoubloons: (delta, reason) => {
          this.player.doubloons = Math.max(0, this.player.doubloons + delta);
          this.callbacks.onDoubloonsChanged?.(this.player.doubloons);
          this.callbacks.onStatusChanged?.(`${delta >= 0 ? '+' : ''}${delta}🪙 (${reason})`);
        },
        onHealOrBuff: (msg) => {
          this.playerController.speedMultiplier = Math.min(1.6, this.playerController.speedMultiplier + 0.15);
          this.callbacks.onStatusChanged?.(msg);
          this.spawnPlayerPopup(msg, '#34d399');
        },
        onClose: () => {
          this.activeLocationOpen = false;
          this.recentlyExitedLocations.add(entity.id);
        },
      }
    );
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
      if (this.cleanUi) return;
      const open = this.controlsLegend.toggle();
      this.callbacks.onStatusChanged?.(open ? '⌨️ Controls Legend Open' : '⌨️ Controls Legend Closed');
    } else if (key === 'r') {
      this.reducedMotion = !this.reducedMotion;
      this.callbacks.onStatusChanged?.(
        this.reducedMotion ? '♿ Reduced Motion: ON' : '♿ Reduced Motion: OFF'
      );
    } else if (key === 'e') {
      this.interactionScanner.triggerCurrent();
      const target = this.entityManager.getNearestEncounter(this.playerController.world, 24);
      if (target) {
        if (target.category === 'map_node' || target.metadata?.partner) {
          if (!this.cleanUi) this.openVenueScreen(target);
        } else if (!this.cleanUi) {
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
        }
      } else {
        this.callbacks.onStatusChanged?.('No encounter in range (24m)');
      }
    } else if (key === 'g') {
      this.toggleDisembark();
    } else if (key === 'v') {
      if (this.cleanUi) return;
      this.cycleViewMode();
    } else if (key === 'i') {
      const submerged = this.playerController.toggleSubmersible();
      this.callbacks.onStatusChanged?.(
        submerged
          ? '🌊 Submersible Mode: Diving to Submerged City (-60m shelf → -120m seabed)'
          : '⛵ Surface Mode: Rising to Ocean Surface'
      );
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  public toggleDisembark(): 'ship' | 'foot' {
    const mode = this.playerController.toggleDisembark(this.playerMesh, this.avatarMesh);
    this.callbacks.onDisembarkChanged?.(mode);
    if (mode === 'foot') {
      const nearIsland = this.entityManager.getNearestEncounter(this.playerController.world, 18);
      if (nearIsland && (nearIsland.category === 'map_node' || nearIsland.metadata?.partner)) {
        this.callbacks.onStatusChanged?.(`🏝️ Went ashore at ${nearIsland.name}!`);
        if (!this.activeLocationOpen && !this.cleanUi) {
                  this.openVenueScreen(nearIsland);
                }
      } else {
        this.callbacks.onStatusChanged?.('🚶 Disembarked! Walking on foot (Press G to board ship)');
      }
    } else {
      this.callbacks.onStatusChanged?.('⛵ Boarded pirate ship!');
    }
    return mode;
  }

  public cycleViewMode(): ViewMode {
    const mode = this.playerController.cycleViewMode();
    return this.applyViewMode(mode);
  }

  public setViewMode(mode: ViewMode): ViewMode {
    this.playerController.setViewMode(mode);
    return this.applyViewMode(mode);
  }

  private applyViewMode(mode: ViewMode): ViewMode {
    const isCameraAr = mode === 'camera';
    const isDomOverlayMode = mode === '2dmap' || mode === 'streetview';
    const isTransparentBg = isCameraAr || mode === 'map' || isDomOverlayMode;
    const isFirstPerson = mode === 'fps' || isCameraAr;
    this.renderer.domElement.style.visibility = isDomOverlayMode ? 'hidden' : 'visible';
    this.playerMesh.visible = !isFirstPerson;
    this.skyDome.visible = !isCameraAr && mode !== 'map' && !isDomOverlayMode;
    this.animeWater.mesh.visible = !isCameraAr && !isDomOverlayMode;
    this.scene.background = isTransparentBg ? null : new THREE.Color('#070a18');
    this.renderer.setClearColor(0x000000, isTransparentBg ? 0 : 1);

    this.animeWater.uniforms.uOpacity.value = mode === 'map' ? 0.06 : 0.12;

    const { latitude, longitude } = this.player.geoCoordinates;
    this.viewModeLayers.setMode(mode, latitude, longitude, this.playerController.heading);
    this.callbacks.onViewModeChanged?.(mode);

    const labels: Record<ViewMode, string> = {
      chase: '⛵ 3D Chase View',
      map: '🗺️ Pirate Sea Chart (Submerged GIS)',
      fps: '🧍 First Person View',
      '2dmap': '🧭 2D Slippy Map',
      streetview: '📍 Street View AR',
      camera: '📷 Camera AR Pass-Through',
    };
    this.callbacks.onStatusChanged?.(labels[mode]);
    return mode;
  }

  upsertPeer(peer: { id: string; name: string; lat: number; lng: number; altitude?: number; heading: number; faction?: string }): void {
    this.entityManager.upsertAvatar(peer, this.gps.getOrigin());
  }

  upsertBuilding(b: { id?: string | number; name?: string; lat: number; lng?: number; lon?: number; height?: number; type?: string }): void {
    this.entityManager.upsertBuilding(b, this.gps.getOrigin());
  }

  removePeer(id: string): void {
    this.entityManager.removeEntity(id);
  }

  spawnBeacon(lat: number, lng: number, label: string, id = `beacon_${Date.now()}`): void {
    this.entityManager.upsertBeacon({ id, lat, lng, label }, this.gps.getOrigin());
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

  customizeShip(opts: { hullColor?: string; sailColor?: string; addExtraSail?: boolean }): void {
    customizePlayerShip(this.playerMesh, opts);
    if (opts.hullColor) {
      this.player.teamColorHex = opts.hullColor;
    }
  }

  applyUpgrade(upgradeId: 'wind_sails' | 'heavy_cannons' | 'golden_hull'): void {
    if (upgradeId === 'wind_sails') {
      this.playerController.speedMultiplier = 1.35;
      customizePlayerShip(this.playerMesh, { addExtraSail: true });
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

  private disposeObject3D(root: THREE.Object3D): void {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const material = obj.material;
          if (Array.isArray(material)) material.forEach((m) => m.dispose());
          else material?.dispose();
        }
      });
      root.removeFromParent();
    }

    dispose(): void {
      this.running = false;
      this.gps.stop();
      this.renderer.setAnimationLoop(null);
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('pointermove', this.onPointerMove);
      window.removeEventListener('pointerup', this.onPointerUp);
      this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
      this.mmoClient.disconnect();
          this.worldProps.dispose();
          this.disposeObject3D(this.animeWater.mesh);
          this.disposeObject3D(this.skyDome);
          this.disposeObject3D(this.playerMesh);
          this.disposeObject3D(this.avatarMesh);
          for (const chevron of this.wayfinderChevrons) {
      this.scene.remove(chevron);
      chevron.geometry.dispose();
      if (chevron.material instanceof THREE.Material) {
        chevron.material.dispose();
      }
    }
    this.wayfinderChevrons = [];
    this.combatVfx.dispose();
    this.seaShrine.dispose();
    this.lighthouse.dispose();
    this.skyLife.dispose();
    this.minimap.destroy();
    this.controlsLegend.destroy();
    this.viewModeLayers.destroy();
    this.entityManager.dispose();
    this.submergedWorld.dispose();
    this.floatingPopups.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
