import * as THREE from 'three';
import { GameStateStore } from './gameState';
import { geoToLocal3D, haversineMeters } from './geo';
import { SpatialGrid } from './spatialGrid';
import { GameEntity, GeoCoord, PlayerProfile } from './types';

export class ARSceneEngine {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly entityMeshes = new Map<string, THREE.Mesh>();
  private readonly grid = new SpatialGrid(50);

  private playerGroup: THREE.Group | null = null;
  private rafId = 0;
  private watchId: number | null = null;
  private lastAcceptedGeo: GeoCoord | null = null;

  constructor(
    private readonly container: HTMLElement,
    private readonly store: GameStateStore
  ) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.scene.background = new THREE.Color(0x0b132b);
    this.scene.fog = new THREE.FogExp2(0x0b132b, 0.008);

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 600);
    this.camera.position.set(0, 18, 28);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0xa8dadc, 0x1d3557, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.0);
    sun.position.set(25, 50, 20);
    this.scene.add(sun);

    const groundGrid = new THREE.GridHelper(300, 60, 0x3a506b, 0x1c2541);
    this.scene.add(groundGrid);

    this.bindEvents();
    this.animate();
  }

  private bindEvents(): void {
    this.store.on('player:changed', (profile) => this.spawnOrUpdateAvatar(profile));
    this.store.on('entities:updated', (entities) => {
      this.grid.rebuild(entities);
      this.reconcileScene();
    });
    this.store.on('entity:interacted', (entity) => this.styleEntityMesh(entity));

    this.renderer.domElement.addEventListener('pointerdown', this.handleCanvasPointerDown);
    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleCanvasPointerDown = (ev: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(Array.from(this.entityMeshes.values()), false);
    if (hits.length > 0) {
      const entityId = hits[0].object.userData.entityId as string | undefined;
      if (entityId) this.store.interactWithEntity(entityId);
    }
  };

  public spawnOrUpdateAvatar(profile: PlayerProfile): void {
    if (this.playerGroup) {
      this.disposeGroup(this.playerGroup);
      this.scene.remove(this.playerGroup);
    }

    const group = new THREE.Group();
    const primaryMat = new THREE.MeshStandardMaterial({
      color: profile.primaryColor,
      metalness: 0.35,
      roughness: 0.4,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: profile.accentColor,
      emissive: profile.accentColor,
      emissiveIntensity: 0.25,
    });

    let bodyGeo: THREE.BufferGeometry;
    if (profile.archetype === 'navigator') {
      bodyGeo = new THREE.ConeGeometry(1.1, 3.0, 8);
    } else if (profile.archetype === 'scout') {
      bodyGeo = new THREE.OctahedronGeometry(1.15);
    } else {
      bodyGeo = new THREE.BoxGeometry(1.7, 2.6, 1.4);
    }

    const body = new THREE.Mesh(bodyGeo, primaryMat);
    body.position.y = 1.6;
    group.add(body);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.12, 8, 32), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    group.add(ring);

    group.position.set(profile.worldPos.x, profile.worldPos.y, profile.worldPos.z);
    this.playerGroup = group;
    this.scene.add(group);
  }

  private createEntityMesh(entity: GameEntity): THREE.Mesh {
    let geometry: THREE.BufferGeometry;
    if (entity.kind === 'spawn_point') {
      geometry = new THREE.CylinderGeometry(1.4, 1.8, 3.2, 6);
    } else if (entity.kind === 'item') {
      geometry = new THREE.OctahedronGeometry(0.95);
    } else {
      geometry = new THREE.BoxGeometry(1.8, 2.4, 1.8);
    }

    const material = new THREE.MeshStandardMaterial({
      color: this.getEntityColor(entity),
      roughness: 0.45,
      metalness: 0.2,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(entity.worldPos.x, entity.worldPos.y + 1.2, entity.worldPos.z);
    mesh.userData.entityId = entity.id;
    return mesh;
  }

  private getEntityColor(entity: GameEntity): number {
    if (entity.state === 'interacted') return 0x6c757d;
    if (entity.state === 'cooldown') return 0xf4a261;
    if (entity.kind === 'spawn_point') return 0xe63946;
    if (entity.kind === 'item') return 0x2ec4b6;
    return 0x457b9d;
  }

  private styleEntityMesh(entity: GameEntity): void {
    const mesh = this.entityMeshes.get(entity.id);
    if (!mesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.color.setHex(this.getEntityColor(entity));
  }

  /**
   * Complete reconciliation loop:
   * GPS Update -> Distance Calculation -> Spatial Filter -> 3D Scene Mount/Unmount
   */
  public reconcileScene(): void {
    const { activePlayer, origin, renderRadiusMeters } = this.store.state;
    if (!activePlayer || !origin) return;

    const nearby = this.grid.queryRadius(activePlayer.worldPos, renderRadiusMeters);
    const nextVisible = new Set<string>();

    for (const entity of nearby) {
      const dist = haversineMeters(activePlayer.geo, entity.geo);
      if (dist > renderRadiusMeters) continue;

      nextVisible.add(entity.id);
      if (!this.entityMeshes.has(entity.id)) {
        const mesh = this.createEntityMesh(entity);
        this.entityMeshes.set(entity.id, mesh);
        this.scene.add(mesh);
      }
    }

    for (const [id, mesh] of this.entityMeshes.entries()) {
      if (!nextVisible.has(id)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.entityMeshes.delete(id);
      }
    }

    this.store.setVisibleEntities(nextVisible);
  }

  public startGeolocation(fallbackOrigin: GeoCoord): void {
    if (!('geolocation' in navigator)) {
      this.applyGeoFallback(fallbackOrigin, 'Geolocation API unavailable');
      return;
    }

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const accuracy = pos.coords.accuracy;
        if (this.lastAcceptedGeo && accuracy > 120) {
          this.store.setGeoStatus({
            mode: 'live',
            accuracyMeters: accuracy,
            lastUpdated: Date.now(),
            error: `Ignored noisy GPS fix (±${Math.round(accuracy)}m)`,
          });
          return;
        }

        const coord: GeoCoord = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          altitude: pos.coords.altitude ?? 0,
        };

        if (!this.store.state.origin) {
          this.store.setOrigin(coord);
        }

        this.lastAcceptedGeo = coord;
        const origin = this.store.state.origin!;
        const localPos = geoToLocal3D(coord, origin);

        if (this.store.state.activePlayer) {
          const updated: PlayerProfile = {
            ...this.store.state.activePlayer,
            geo: coord,
            worldPos: localPos,
          };
          this.store.setActivePlayer(updated);
          this.camera.position.set(localPos.x, localPos.y + 18, localPos.z + 28);
          this.camera.lookAt(localPos.x, localPos.y, localPos.z);
        }

        this.store.setGeoStatus({
          mode: 'live',
          accuracyMeters: accuracy,
          lastUpdated: Date.now(),
          error: null,
        });
        this.reconcileScene();
      },
      (err) => {
        const reason =
          err.code === err.PERMISSION_DENIED
            ? 'Permission denied — using fallback GPS anchor'
            : `GPS error (${err.message}) — using fallback GPS anchor`;
        this.applyGeoFallback(fallbackOrigin, reason);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  }

  private applyGeoFallback(origin: GeoCoord, reason: string): void {
    if (!this.store.state.origin) {
      this.store.setOrigin(origin);
    }
    this.store.setGeoStatus({
      mode: 'fallback',
      accuracyMeters: 0,
      lastUpdated: Date.now(),
      error: reason,
    });
    this.reconcileScene();
  }

  private disposeGroup(group: THREE.Group): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const t = performance.now() * 0.001;
    this.entityMeshes.forEach((mesh) => {
      mesh.rotation.y = t * 0.8;
    });
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    window.removeEventListener('resize', this.handleResize);
    this.entityMeshes.forEach((mesh) => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
    if (this.playerGroup) this.disposeGroup(this.playerGroup);
    this.renderer.dispose();
  }
}
