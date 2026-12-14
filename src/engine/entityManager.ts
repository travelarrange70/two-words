import * as THREE from 'three';
import type {
  BaseGameEntity,
  GeoCoordinates,
  ItemEntity,
  MapNodeEntity,
  World3DCoordinates
} from '../../types/gameEntities';
import { getAnimeWaveHeight } from './shaders/animeWater';
import { DEFAULT_ORIGIN, geoToWorld3D, SpatialIndex } from './spatialIndex';

const ITEM_COLORS: Record<ItemEntity['itemType'], string> = {
  doubloons: '#ffd166',
  cannonball: '#94a3b8',
  repair_kit: '#34d399',
  ancient_relic: '#c084fc',
  rum_cask: '#fb923c'
};

/**
 * Manages entity spawning, lifecycle transitions, Three.js mesh pooling, and proximity pickups.
 */
export class EntityManager {
  private readonly scene: THREE.Scene;
  private readonly spatialIndex: SpatialIndex<BaseGameEntity>;
  private readonly meshes = new Map<string, THREE.Object3D>();
  private readonly renderRadiusMeters: number;

  constructor(scene: THREE.Scene, spatialIndex: SpatialIndex<BaseGameEntity>, renderRadiusMeters = 100) {
    this.scene = scene;
    this.spatialIndex = spatialIndex;
    this.renderRadiusMeters = renderRadiusMeters;
  }

  /**
   * Seeds procedural pirate items and map nodes around the given GPS origin.
   */
  seedAroundOrigin(origin: GeoCoordinates): void {
    const now = Date.now();
    const itemTypes: ItemEntity['itemType'][] = [
      'doubloons',
      'cannonball',
      'repair_kit',
      'ancient_relic',
      'rum_cask'
    ];

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const distMeters = 18 + (i % 4) * 18;
      const cosLat = Math.cos((origin.latitude * Math.PI) / 180);
      const geo: GeoCoordinates = {
        latitude: origin.latitude + (Math.cos(angle) * distMeters) / 111320,
        longitude: origin.longitude + (Math.sin(angle) * distMeters) / (111320 * cosLat),
        altitudeMeters: 1.2
      };
      const itemType = itemTypes[i % itemTypes.length];
      const entity: ItemEntity = {
        id: `item_${i}`,
        category: 'item',
        name: itemType.replace('_', ' '),
        geoCoordinates: geo,
        worldCoordinates: geoToWorld3D(geo, origin),
        state: 'active',
        boundingRadiusMeters: 2,
        createdAtTimestamp: now,
        lastStateChangeTimestamp: now,
        metadata: { source: 'procedural' },
        itemType,
        rarity: i % 5 === 0 ? 'rare' : 'common',
        stackSize: 1,
        valueDoubloons: itemType === 'doubloons' ? 50 : 20,
        pickupRadiusMeters: 6,
        glowColorHex: ITEM_COLORS[itemType]
      };
      this.spatialIndex.insert(entity);
    }

    const partnerSpots = [
      { id: 'partner_starbucks_1', name: '☕ Starbucks Reserve Chest', dx: 18, dz: -22, alt: 4, value: 40, color: '#00704A' },
      { id: 'partner_mcdonalds_1', name: '🍟 McDonald\'s Golden Arches Gift', dx: -16, dz: -18, alt: 2.5, value: 35, color: '#FFC72C' },
      { id: 'partner_target_1', name: '🎯 Target Bullseye Cache', dx: -24, dz: 16, alt: 2.5, value: 50, color: '#CC0000' },
      { id: 'partner_costco_1', name: '🛒 Costco Bulk Vault', dx: 28, dz: 24, alt: 2.5, value: 75, color: '#005DAA' },
    ];
    for (const spot of partnerSpots) {
      const geo: GeoCoordinates = {
        latitude: origin.latitude + spot.dz / 111320,
        longitude: origin.longitude + spot.dx / (111320 * Math.cos((origin.latitude * Math.PI) / 180)),
        altitudeMeters: spot.alt,
      };
      const partnerEntity: ItemEntity = {
        id: spot.id,
        category: 'item',
        name: spot.name,
        geoCoordinates: geo,
        worldCoordinates: geoToWorld3D(geo, origin),
        state: 'active',
        boundingRadiusMeters: 2,
        createdAtTimestamp: now,
        lastStateChangeTimestamp: now,
        metadata: { partner: true },
        itemType: 'doubloons',
        rarity: 'rare',
        valueDoubloons: spot.value,
        stackSize: 1,
        pickupRadiusMeters: 6,
        glowColorHex: spot.color,
      };
      this.spatialIndex.insert(partnerEntity);
    }

    const nodeGeo: GeoCoordinates = {
      latitude: origin.latitude + 35 / 111320,
      longitude: origin.longitude + 25 / (111320 * Math.cos((origin.latitude * Math.PI) / 180)),
      altitudeMeters: 0
    };
    const harbor: MapNodeEntity = {
      id: 'node_harbor_1',
      category: 'map_node',
      name: 'Oakland Corsair Harbor',
      geoCoordinates: nodeGeo,
      worldCoordinates: geoToWorld3D(nodeGeo, origin),
      state: 'active',
      boundingRadiusMeters: 8,
      createdAtTimestamp: now,
      lastStateChangeTimestamp: now,
      metadata: {},
      nodeType: 'harbor',
      controllingFaction: 'black_flag_corsairs',
      captureProgressPercent: 100,
      defenseRating: 45,
      interactionRadiusMeters: 15,
      connectedNodeIds: []
    };
    this.spatialIndex.insert(harbor);
  }

  /**
   * Syncs Three.js meshes within renderRadiusMeters and returns collected items.
   */
  update(playerWorld: World3DCoordinates, elapsedSec: number): ItemEntity[] {
    const nearby = this.spatialIndex.queryRadius(playerWorld, this.renderRadiusMeters);
    const nearbyIds = new Set(nearby.map((e) => e.id));
    const collected: ItemEntity[] = [];

    // Despawn meshes outside render radius or no longer active
    for (const [id, mesh] of this.meshes.entries()) {
      if (!nearbyIds.has(id)) {
        this.scene.remove(mesh);
        this.meshes.delete(id);
      }
    }

    for (const entity of nearby) {
      if (entity.state !== 'active') {
        const mesh = this.meshes.get(entity.id);
        if (mesh) {
          this.scene.remove(mesh);
          this.meshes.delete(entity.id);
        }
        continue;
      }

      let mesh = this.meshes.get(entity.id);
      if (!mesh) {
        mesh = this.createMesh(entity);
        this.meshes.set(entity.id, mesh);
        this.scene.add(mesh);
      }

      const waveY = getAnimeWaveHeight(entity.worldCoordinates.x, entity.worldCoordinates.z, elapsedSec);
      mesh.position.set(
        entity.worldCoordinates.x,
        entity.worldCoordinates.y +
          (entity.category === 'item'
            ? waveY + Math.sin(elapsedSec * 2.5 + entity.worldCoordinates.x) * 0.25
            : entity.category === 'avatar'
              ? waveY
              : 0),
        entity.worldCoordinates.z
      );
      if (entity.category === 'avatar') {
        const heading = Number(entity.metadata?.heading ?? 0);
        mesh.rotation.y = heading;
      } else if (entity.category === 'item') {
        mesh.rotation.y = elapsedSec * 1.6;
        const item = entity as ItemEntity;
        const dx = entity.worldCoordinates.x - playerWorld.x;
        const dz = entity.worldCoordinates.z - playerWorld.z;
        if (dx * dx + dz * dz <= item.pickupRadiusMeters * item.pickupRadiusMeters) {
          item.state = 'interacted';
          item.lastStateChangeTimestamp = Date.now();
          collected.push(item);
        }
      }
    }

    return collected;
  }

  upsertAvatar(
    peer: { id: string; name: string; lat: number; lng: number; altitude?: number; heading: number; faction?: string },
    origin: GeoCoordinates = DEFAULT_ORIGIN
  ): void {
    const geo: GeoCoordinates = {
      latitude: peer.lat,
      longitude: peer.lng,
      altitudeMeters: peer.altitude ?? 0,
    };
    const entity: BaseGameEntity = {
      id: peer.id,
      name: peer.name,
      category: 'avatar',
      geoCoordinates: geo,
      worldCoordinates: geoToWorld3D(geo, origin),
      state: 'active',
      boundingRadiusMeters: 2.5,
      createdAtTimestamp: Date.now(),
      lastStateChangeTimestamp: Date.now(),
      metadata: { heading: peer.heading, faction: peer.faction ?? 'neutral' },
    };
    this.spatialIndex.insert(entity);
  }

  upsertBuilding(
    b: { id?: string; name?: string; lat: number; lng: number; height?: number; type?: string },
    origin: GeoCoordinates = DEFAULT_ORIGIN
  ): void {
    const geo: GeoCoordinates = { latitude: b.lat, longitude: b.lng, altitudeMeters: 0 };
    const id = b.id || `bldg_${b.lat.toFixed(5)}_${b.lng.toFixed(5)}`;
    const entity: BaseGameEntity = {
      id,
      name: b.name || b.type || 'Pirate Outpost',
      category: 'map_node',
      geoCoordinates: geo,
      worldCoordinates: geoToWorld3D(geo, origin),
      state: 'active',
      boundingRadiusMeters: 6,
      createdAtTimestamp: Date.now(),
      lastStateChangeTimestamp: Date.now(),
      metadata: { height: b.height ?? 8, type: b.type ?? 'tavern' },
    };
    this.spatialIndex.insert(entity);
  }

  removeEntity(id: string): void {
    this.spatialIndex.remove(id);
    const mesh = this.meshes.get(id);
    if (mesh) {
      this.scene.remove(mesh);
      this.disposeObject3D(mesh);
      this.meshes.delete(id);
    }
  }

  getNearestEncounter(playerWorld: World3DCoordinates, maxDist = 18): BaseGameEntity | null {
    const nearby = this.spatialIndex.queryRadius(playerWorld, maxDist);
    let best: BaseGameEntity | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const e of nearby) {
      if (e.state !== 'active' || (e.category !== 'map_node' && e.category !== 'avatar')) continue;
      const dx = e.worldCoordinates.x - playerWorld.x;
      const dz = e.worldCoordinates.z - playerWorld.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = e;
      }
    }
    return best;
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        (mat as THREE.SpriteMaterial).map?.dispose?.();
        mat.dispose();
      }
    });
  }

  private createAnimeBillboardSprite(label: string, accentHex: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(12, 16, 232, 64, 12);
      ctx.fill();
      ctx.stroke();

      // Anime target corner brackets
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(6, 26); ctx.lineTo(6, 10); ctx.lineTo(22, 10);
      ctx.moveTo(234, 10); ctx.lineTo(250, 10); ctx.lineTo(250, 26);
      ctx.moveTo(6, 70); ctx.lineTo(6, 86); ctx.lineTo(22, 86);
      ctx.moveTo(234, 86); ctx.lineTo(250, 86); ctx.lineTo(250, 70);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 26px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.slice(0, 14), 128, 48);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.5, 1.7, 1);
    return sprite;
  }

  private createToonGradientMap(): THREE.DataTexture {
    const colors = new Uint8Array([95, 175, 255]);
    const texture = new THREE.DataTexture(colors, colors.length, 1, THREE.RedFormat);
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }

  private addInkOutline(mesh: THREE.Mesh, thickness = 1.06): void {
    const outline = new THREE.Mesh(
      mesh.geometry,
      new THREE.MeshBasicMaterial({ color: '#121826', side: THREE.BackSide })
    );
    outline.scale.setScalar(thickness);
    mesh.add(outline);
  }

  private createMesh(entity: BaseGameEntity): THREE.Object3D {
    const gradientMap = this.createToonGradientMap();

    if (entity.category === 'avatar') {
      const group = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.9, 4.6),
        new THREE.MeshToonMaterial({ color: '#e11d48', gradientMap })
      );
      hull.position.y = 0.45;
      this.addInkOutline(hull, 1.07);
      const sail = new THREE.Mesh(
        new THREE.PlaneGeometry(2.0, 2.4),
        new THREE.MeshToonMaterial({ color: '#fef3c7', side: THREE.DoubleSide, gradientMap })
      );
      sail.position.set(0, 2.2, 0.1);
      const badge = this.createAnimeBillboardSprite(entity.name, '#fbbf24');
      badge.position.set(0, 4.2, 0);
      group.add(hull, sail, badge);
      return group;
    }

    if (entity.category === 'item') {
      const item = entity as ItemEntity;
      const group = new THREE.Group();

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 0),
        new THREE.MeshToonMaterial({
          color: item.glowColorHex,
          emissive: item.glowColorHex,
          emissiveIntensity: 0.35,
          gradientMap,
        })
      );
      this.addInkOutline(crystal, 1.08);

      const auraRing = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.45, 24),
        new THREE.MeshBasicMaterial({
          color: '#ffffff',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        })
      );
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.y = -0.6;

      group.add(crystal, auraRing);
      return group;
    }

    // Stylized anime island & harbor beacon
    const group = new THREE.Group();

    const foamRing = new THREE.Mesh(
      new THREE.RingGeometry(6.8, 7.6, 32),
      new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.y = 0.08;

    const sand = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 6.9, 0.9, 14),
      new THREE.MeshToonMaterial({ color: '#fde68a', gradientMap })
    );
    sand.position.y = 0.35;
    this.addInkOutline(sand, 1.03);

    const grass = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 5.2, 1.1, 14),
      new THREE.MeshToonMaterial({ color: '#4ade80', gradientMap })
    );
    grass.position.y = 1.15;
    this.addInkOutline(grass, 1.035);

    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.6, 4.6, 8),
      new THREE.MeshToonMaterial({ color: '#f8fafc', gradientMap })
    );
    tower.position.y = 3.8;
    this.addInkOutline(tower, 1.05);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.5, 1.4, 8),
      new THREE.MeshToonMaterial({ color: '#ef4444', gradientMap })
    );
    roof.position.y = 6.7;
    this.addInkOutline(roof, 1.06);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, 0),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    beacon.position.y = 7.9;

    group.add(foamRing, sand, grass, tower, roof, beacon);
    return group;
  }

  upsertBeacon(
    beacon: { id: string; lat: number; lng: number; label: string },
    origin: GeoCoordinates = DEFAULT_ORIGIN
  ): void {
    const geo: GeoCoordinates = { latitude: beacon.lat, longitude: beacon.lng, altitudeMeters: 0 };
    const now = Date.now();
    const node: MapNodeEntity = {
      id: beacon.id,
      category: 'map_node',
      name: beacon.label,
      geoCoordinates: geo,
      worldCoordinates: geoToWorld3D(geo, origin),
      state: 'active',
      boundingRadiusMeters: 6,
      createdAtTimestamp: now,
      lastStateChangeTimestamp: now,
      metadata: { isSharedBeacon: true },
      nodeType: 'lighthouse',
      controllingFaction: 'black_flag_corsairs',
      captureProgressPercent: 100,
      defenseRating: 0,
      interactionRadiusMeters: 12,
      connectedNodeIds: [],
    };
    this.spatialIndex.insert(node);
  }

  captureNearestNode(
    playerWorld: World3DCoordinates,
    faction: string,
    maxDist = 24
  ): { node: MapNodeEntity; captured: boolean; progress: number } | null {
    const nearby = this.spatialIndex.queryRadius(playerWorld, maxDist);
    let closest: MapNodeEntity | null = null;
    let bestDist = Infinity;

    for (const entity of nearby) {
      if (entity.category !== 'map_node') continue;
      const dx = entity.worldCoordinates.x - playerWorld.x;
      const dz = entity.worldCoordinates.z - playerWorld.z;
      const dist = Math.hypot(dx, dz);
      if (dist < bestDist) {
        bestDist = dist;
        closest = entity as MapNodeEntity;
      }
    }

    if (!closest) return null;
    if (closest.controllingFaction !== faction) {
      closest.captureProgressPercent = Math.max(0, closest.captureProgressPercent - 35);
      if (closest.captureProgressPercent === 0) {
        closest.controllingFaction = faction as MapNodeEntity['controllingFaction'];
        closest.captureProgressPercent = 35;
      }
    } else {
      closest.captureProgressPercent = Math.min(100, closest.captureProgressPercent + 35);
    }

    return {
      node: closest,
      captured: closest.controllingFaction === faction && closest.captureProgressPercent >= 100,
      progress: closest.captureProgressPercent,
    };
  }

  /**
   * Renders a glowing GPS-anchored 3D Co-op Midpoint Bridge between two matched players.
   */
  upsertCoopBridge(
    id: string,
    latA: number,
    lonA: number,
    latB: number,
    lonB: number,
    label = '🤝 Co-op Bridge'
  ): void {
    const worldA = geoToWorld3D({ latitude: latA, longitude: lonA }, DEFAULT_ORIGIN);
    const worldB = geoToWorld3D({ latitude: latB, longitude: lonB }, DEFAULT_ORIGIN);
    const dx = worldB.x - worldA.x;
    const dz = worldB.z - worldA.z;
    const length = Math.max(2, Math.hypot(dx, dz));
    const midX = (worldA.x + worldB.x) * 0.5;
    const midZ = (worldA.z + worldB.z) * 0.5;
    const angle = Math.atan2(dx, dz);

    const existing = this.meshes.get(id);
    if (existing) {
      this.scene.remove(existing);
      this.meshes.delete(id);
    }

    const group = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.25, length),
      new THREE.MeshBasicMaterial({
        color: '#4ECDC4',
        transparent: true,
        opacity: 0.72,
      })
    );
    beam.position.set(midX, 0.4, midZ);
    beam.rotation.y = angle;
    group.add(beam);

    const sprite = this.createAnimeBillboardSprite(label, '#4ECDC4');
    sprite.position.set(midX, 3.2, midZ);
    group.add(sprite);

    this.scene.add(group);
    this.meshes.set(id, group);
  }

  dispose(): void {
    for (const mesh of this.meshes.values()) {
      this.scene.remove(mesh);
    }
    this.meshes.clear();
  }
}
