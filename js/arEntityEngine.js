/**
 * arEntityEngine.js
 * 
 * Fully Integrated WebXR / Three.js + Location-Based AR Engine
 * 
 * Features:
 * 1. Flat-Earth Mercator / Tangent-Plane GPS to 3D Local Space Projection.
 * 2. 20+ Entity Dynamic Mock Generator within 1km Radius.
 * 3. Centralized GameState Store with Typed Pub/Sub Event Emitter.
 * 4. Non-Blocking Touch/Pointer HTML Character Customization Overlay.
 * 5. Spatial Hash Grid Indexing with 100m Active Render Radius & Object Pooling.
 * 6. Continuous Geolocation Reconciliation Loop with Drift Filtering & Re-anchoring.
 */

// ============================================================================
// 1. MATHEMATICAL GEODETIC PROJECTION & DISTANCE UTILITIES
// ============================================================================

export const WGS84_A = 6378137.0; // Earth equatorial radius in meters
export const DEG_TO_RAD = Math.PI / 180.0;
export const RAD_TO_DEG = 180.0 / Math.PI;

/**
 * Projects a target GPS coordinate into local 3D Cartesian coordinates (X, Y, Z in meters)
 * relative to a reference origin GPS coordinate using an Equirectangular Local Tangent Plane.
 * 
 * In standard Three.js right-handed coordinate convention:
 * +X = East (meters)
 * -X = West (meters)
 * +Y = Up / Altitude (meters)
 * -Y = Down (meters)
 * -Z = North (meters)
 * +Z = South (meters)
 * 
 * @param {number} targetLat 
 * @param {number} targetLng 
 * @param {number} originLat 
 * @param {number} originLng 
 * @param {number} [targetAltitude=0] 
 * @param {number} [originAltitude=0] 
 * @returns {{ x: number, y: number, z: number }}
 */
export function gpsToLocalWorld(targetLat, targetLng, originLat, originLng, targetAltitude = 0, originAltitude = 0) {
  const midLatRad = ((originLat + targetLat) * 0.5) * DEG_TO_RAD;
  const dLatRad = (targetLat - originLat) * DEG_TO_RAD;
  const dLngRad = (targetLng - originLng) * DEG_TO_RAD;

  // Metric displacement
  const metersEast = dLngRad * WGS84_A * Math.cos(midLatRad);
  const metersNorth = dLatRad * WGS84_A;

  return {
    x: metersEast,
    y: targetAltitude - originAltitude,
    z: -metersNorth // Three.js camera faces -Z as forward/North
  };
}

/**
 * Converts local Three.js coordinates back to GPS Latitude/Longitude relative to origin.
 * @param {number} x 
 * @param {number} z 
 * @param {number} originLat 
 * @param {number} originLng 
 * @returns {{ latitude: number, longitude: number }}
 */
export function localWorldToGps(x, z, originLat, originLng) {
  const originLatRad = originLat * DEG_TO_RAD;
  const deltaNorth = -z;
  const deltaEast = x;

  const deltaLatRad = deltaNorth / WGS84_A;
  const deltaLngRad = deltaEast / (WGS84_A * Math.cos(originLatRad));

  return {
    latitude: originLat + (deltaLatRad * RAD_TO_DEG),
    longitude: originLng + (deltaLngRad * RAD_TO_DEG)
  };
}

/**
 * Calculates Great-Circle distance in meters between two coordinates via Haversine formula.
 * @param {number} lat1 
 * @param {number} lon1 
 * @param {number} lat2 
 * @param {number} lon2 
 * @returns {number} Distance in meters
 */
export function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const deltaPhi = (lat2 - lat1) * DEG_TO_RAD;
  const deltaLambda = (lon2 - lon1) * DEG_TO_RAD;

  const a = Math.sin(deltaPhi / 2.0) * Math.sin(deltaPhi / 2.0) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2.0) * Math.sin(deltaLambda / 2.0);

  const c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));
  return WGS84_A * c;
}

// ============================================================================
// 2. SPATIAL HASH GRID INDEXING SYSTEM
// ============================================================================

export class SpatialHashGrid {
  /**
   * @param {number} cellSizeMeters Bounding cell resolution (default 50 meters)
   */
  constructor(cellSizeMeters = 50) {
    this.cellSize = cellSizeMeters;
    /** @type {Map<string, Set<string>>} */
    this.cells = new Map();
    /** @type {Map<string, { x: number, z: number }>} */
    this.entityPositions = new Map();
  }

  _getKey(cellX, cellZ) {
    return `${cellX}:${cellZ}`;
  }

  insert(entityId, x, z) {
    this.remove(entityId);
    const cellX = Math.floor(x / this.cellSize);
    const cellZ = Math.floor(z / this.cellSize);
    const key = this._getKey(cellX, cellZ);

    if (!this.cells.has(key)) {
      this.cells.set(key, new Set());
    }
    this.cells.get(key).add(entityId);
    this.entityPositions.set(entityId, { x, z });
  }

  remove(entityId) {
    const existing = this.entityPositions.get(entityId);
    if (!existing) return;

    const cellX = Math.floor(existing.x / this.cellSize);
    const cellZ = Math.floor(existing.z / this.cellSize);
    const key = this._getKey(cellX, cellZ);

    const cellSet = this.cells.get(key);
    if (cellSet) {
      cellSet.delete(entityId);
      if (cellSet.size === 0) {
        this.cells.delete(key);
      }
    }
    this.entityPositions.delete(entityId);
  }

  /**
   * Queries all entities within radiusMeters of (centerX, centerZ).
   * @param {number} centerX 
   * @param {number} centerZ 
   * @param {number} radiusMeters 
   * @returns {string[]} Matching entity IDs
   */
  queryRadius(centerX, centerZ, radiusMeters) {
    const minCellX = Math.floor((centerX - radiusMeters) / this.cellSize);
    const maxCellX = Math.floor((centerX + radiusMeters) / this.cellSize);
    const minCellZ = Math.floor((centerZ - radiusMeters) / this.cellSize);
    const maxCellZ = Math.floor((centerZ + radiusMeters) / this.cellSize);

    const radiusSq = radiusMeters * radiusMeters;
    const results = [];

    for (let cx = minCellX; cx <= maxCellX; cx++) {
      for (let cz = minCellZ; cz <= maxCellZ; cz++) {
        const key = this._getKey(cx, cz);
        const cellSet = this.cells.get(key);
        if (!cellSet) continue;

        for (const entityId of cellSet) {
          const pos = this.entityPositions.get(entityId);
          if (!pos) continue;

          const dx = pos.x - centerX;
          const dz = pos.z - centerZ;
          const distSq = (dx * dx) + (dz * dz);

          if (distSq <= radiusSq) {
            results.push(entityId);
          }
        }
      }
    }
    return results;
  }

  clear() {
    this.cells.clear();
    this.entityPositions.clear();
  }
}

// ============================================================================
// 3. MOCK DATA GENERATOR (>= 20 Entities Within 1km Radius)
// ============================================================================

/**
 * Generates mock entities scattered around a center GPS point within radiusMeters.
 * Conforms to the GameEntity interface with latitude, longitude, and local Cartesian coordinates (x, y, z).
 * @param {number} centerLat 
 * @param {number} centerLng 
 * @param {number} [radiusMeters=1000] 
 * @returns {Array<{id: string, latitude: number, longitude: number, x: number, y: number, z: number, state: 'active' | 'cooldown' | 'interacted'}>}
 */
export function generateMockEntities(centerLat, centerLng, radiusMeters = 1000) {
  const entities = [];
  const earthRadius = WGS84_A; // Earth radius in meters (6378137)

  for (let i = 0; i < 20; i++) {
    // Generate uniform random offset within radius
    const u = Math.random();
    const v = Math.random();
    const w = radiusMeters * Math.sqrt(u);
    const t = 2 * Math.PI * v;

    // Offset in coordinates
    const latOffset = (w * Math.cos(t)) / earthRadius;
    const lngOffset = (w * Math.sin(t)) / (earthRadius * Math.cos(centerLat * Math.PI / 180));

    const latitude = centerLat + (latOffset * 180 / Math.PI);
    const longitude = centerLng + (lngOffset * 180 / Math.PI);

    entities.push({
      id: `entity-${i}`,
      latitude,
      longitude,
      x: w * Math.cos(t), // Approximate local Cartesian coordinates
      y: w * Math.sin(t),
      z: 0,
      state: 'active'
    });
  }
  return entities;
}

/**
 * Filter entities based on player location using simplified planar distance
 * @param {number} playerLat 
 * @param {number} playerLng 
 * @param {Array} entities 
 * @param {number} [maxRadiusMeters=100] 
 * @returns {Array}
 */
export function filterEntitiesByRange(playerLat, playerLng, entities, maxRadiusMeters = 100) {
  return entities.filter(entity => {
    const dLat = (entity.latitude - playerLat) * 111139; // meters per degree lat
    const dLng = (entity.longitude - playerLng) * 111139 * Math.cos(playerLat * Math.PI / 180);
    const distance = Math.sqrt(dLat * dLat + dLng * dLng);
    return distance <= maxRadiusMeters;
  });
}

/**
 * Handles GPS updates and notifies/updates scene entities in range
 * @param {number} lat 
 * @param {number} lng 
 * @param {Array} allEntities 
 */
export function handleGpsUpdate(lat, lng, allEntities) {
  const entitiesInRange = filterEntitiesByRange(lat, lng, allEntities);
  entitiesInRange.forEach(entity => {
    console.log(`[TwoWords-AR] Instantiating or updating entity ${entity.id} in scene at (${entity.latitude.toFixed(5)}, ${entity.longitude.toFixed(5)}).`);
  });
  return entitiesInRange;
}

export function generateDynamicEntities(originLat, originLng, count = 25) {
  const entities = [];
  const entityTypes = [
    { category: 'item', name: 'Sunken Aztec Gold Chest', rarity: 'rare', itemType: 'doubloons', glowColorHex: '#ffcc00' },
    { category: 'item', name: 'Volatile Barometric Powder', rarity: 'uncommon', itemType: 'cannonball', glowColorHex: '#ff3344' },
    { category: 'item', name: 'Gilded Sextant Relic', rarity: 'legendary', itemType: 'ancient_relic', glowColorHex: '#00e5ff' },
    { category: 'item', name: 'Smuggler Rum Cask', rarity: 'common', itemType: 'rum_cask', glowColorHex: '#d48837' },
    { category: 'spawn_point', name: 'Coral Reef Siren Nest', dropTableId: 'loot_siren_grotto', glowColorHex: '#39ff14' },
    { category: 'spawn_point', name: 'Ghost Galleon Wreckage', dropTableId: 'loot_ghost_armada', glowColorHex: '#bc13fe' },
    { category: 'map_node', name: 'Port Vanguard Lighthouse', nodeType: 'lighthouse', glowColorHex: '#ffffff' },
    { category: 'map_node', name: 'Smuggler Buccaneer Haven', nodeType: 'harbor', glowColorHex: '#ff9900' }
  ];

  for (let i = 0; i < count; i++) {
    const template = entityTypes[i % entityTypes.length];
    
    // Uniform circular distribution: distance = sqrt(random) * maxRadius
    const randomDistanceMeters = Math.sqrt(Math.random()) * 950.0 + 20.0; // 20m to 970m range
    const randomBearingRad = Math.random() * Math.PI * 2.0;

    const deltaNorth = Math.cos(randomBearingRad) * randomDistanceMeters;
    const deltaEast = Math.sin(randomBearingRad) * randomDistanceMeters;

    const latRad = originLat * DEG_TO_RAD;
    const dLat = (deltaNorth / WGS84_A) * RAD_TO_DEG;
    const dLng = (deltaEast / (WGS84_A * Math.cos(latRad))) * RAD_TO_DEG;

    const entityLat = originLat + dLat;
    const entityLng = originLng + dLng;

    const localCoord = gpsToLocalWorld(entityLat, entityLng, originLat, originLng, 0, 0);

    const baseEntity = {
      id: `entity_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 7)}`,
      category: template.category,
      name: `${template.name} #${i + 1}`,
      geoCoordinates: {
        latitude: entityLat,
        longitude: entityLng,
        altitudeMeters: 0,
        accuracyMeters: 5
      },
      worldCoordinates: localCoord,
      state: 'active',
      boundingRadiusMeters: template.category === 'map_node' ? 25.0 : 4.0,
      createdAtTimestamp: Date.now(),
      lastStateChangeTimestamp: Date.now(),
      metadata: {
        glowColorHex: template.glowColorHex,
        rarity: template.rarity || 'common',
        nodeType: template.nodeType || null,
        itemType: template.itemType || null,
        dropTableId: template.dropTableId || null
      }
    };

    entities.push(baseEntity);
  }

  return entities;
}

// ============================================================================
// 4. CENTRALIZED GAME STATE STORE & EVENT EMITTER
// ============================================================================

class EventEmitter {
  constructor() {
    this._listeners = new Map();
  }

  on(event, callback) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, new Set());
    }
    this._listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  off(event, callback) {
    const subs = this._listeners.get(event);
    if (subs) {
      subs.delete(callback);
      if (subs.size === 0) this._listeners.delete(event);
    }
  }

  emit(event, payload) {
    const subs = this._listeners.get(event);
    if (subs) {
      for (const cb of subs) {
        try {
          cb(payload);
        } catch (err) {
          console.error(`[EventEmitter] Error in listener for event "${event}":`, err);
        }
      }
    }
  }
}

export class GameStateStore extends EventEmitter {
  constructor() {
    super();

    this.state = {
      activePlayer: {
        id: 'player_captain_01',
        displayName: 'Captain Dread',
        faction: 'black_flag_corsairs',
        teamColorHex: '#d4af37',
        avatarModelType: 'corsair_frigate',
        level: 3,
        doubloons: 420,
        stats: {
          hp: 150,
          maxHp: 150,
          attackPower: 45,
          defenseRating: 20,
          sailingSpeedKnots: 16.5,
          stealthBonus: 5
        },
        loadout: {
          primaryWeapon: 'Twin 32-Pounder Broadsides',
          secondaryWeapon: 'Fiery Swivel Mortars',
          hullArmor: 'Ironclad Oak Hull',
          figurehead: 'Roaring Dragon',
          sailEmblem: 'Jolly Roger Skull'
        },
        geoCoordinates: { latitude: 37.8044, longitude: -122.2712, altitudeMeters: 0, accuracyMeters: 5 },
        worldCoordinates: { x: 0, y: 0, z: 0 },
        state: 'active'
      },
      geolocation: {
        currentPosition: null,
        originPosition: null,
        headingDegrees: null,
        speedMps: null,
        trackingStatus: 'initializing',
        errorMessage: null,
        lastFixTimestamp: 0
      },
      entities: new Map(),
      renderedEntityIds: new Set(),
      renderRadiusMeters: 100.0,
      debugMode: false
    };

    this.spatialGrid = new SpatialHashGrid(50.0);
  }

  /**
   * Set active player profile and trigger immediate engine update
   * @param {Partial<typeof this.state.activePlayer>} updates 
   */
  setActivePlayer(updates) {
    this.state.activePlayer = {
      ...this.state.activePlayer,
      ...updates,
      stats: {
        ...this.state.activePlayer.stats,
        ...(updates.stats || {})
      },
      loadout: {
        ...this.state.activePlayer.loadout,
        ...(updates.loadout || {})
      }
    };

    this.emit('player:updated', this.state.activePlayer);
  }

  /**
   * Populate entity list into spatial grid and store
   * @param {Array<any>} entityList 
   */
  setEntities(entityList) {
    this.state.entities.clear();
    this.spatialGrid.clear();

    for (const ent of entityList) {
      this.state.entities.set(ent.id, ent);
      this.spatialGrid.insert(ent.id, ent.worldCoordinates.x, ent.worldCoordinates.z);
    }

    this.emit('entities:loaded', Array.from(this.state.entities.values()));
  }

  /**
   * Updates entity state
   * @param {string} entityId 
   * @param {'active' | 'cooldown' | 'interacted' | 'despawned'} newState 
   */
  setEntityState(entityId, newState) {
    const ent = this.state.entities.get(entityId);
    if (!ent) return;

    ent.state = newState;
    ent.lastStateChangeTimestamp = Date.now();
    this.emit('entity:state_changed', ent);
  }
}

export const GlobalGameState = new GameStateStore();

// ============================================================================
// 5. THREE.JS 3D SCENE & RECONCILIATION ENGINE
// ============================================================================

export class ARThreeSceneManager {
  /**
   * @param {HTMLCanvasElement} canvasElement 
   * @param {GameStateStore} store 
   */
  constructor(canvasElement, store) {
    this.canvas = canvasElement;
    this.store = store;

    /** @type {Map<string, THREE.Group>} */
    this.activeMeshPool = new Map();

    /** @type {THREE.Group|null} */
    this.playerAvatarMesh = null;

    this.initThreeScene();
    this.bindStoreEvents();
  }

  initThreeScene() {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(65, width / height, 0.1, 1000);
    this.camera.position.set(0, 1.8, 0); // Eye-level height in meters

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Ambient & Directional Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffeedd, 1.2);
    dirLight.position.set(50, 100, 50);
    this.scene.add(dirLight);

    // Root groups
    this.worldEntitiesGroup = new THREE.Group();
    this.scene.add(this.worldEntitiesGroup);

    this.playerGroup = new THREE.Group();
    this.scene.add(this.playerGroup);

    // Handle Window Resizing
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });

    // Start render loop
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  bindStoreEvents() {
    // Listen for Player updates to rebuild or re-color avatar in real time
    this.store.on('player:updated', (player) => {
      this.rebuildPlayerAvatar(player);
    });

    // Initial avatar build
    this.rebuildPlayerAvatar(this.store.state.activePlayer);
  }

  rebuildPlayerAvatar(player) {
    if (this.playerAvatarMesh) {
      this.playerGroup.remove(this.playerAvatarMesh);
      this.disposeObject3D(this.playerAvatarMesh);
      this.playerAvatarMesh = null;
    }

    const avatarRoot = new THREE.Group();
    const teamColor = new THREE.Color(player.teamColorHex || '#d4af37');

    // Create avatar geometry based on avatarModelType
    let hullGeo;
    if (player.avatarModelType === 'corsair_frigate') {
      hullGeo = new THREE.ConeGeometry(1.4, 4.2, 5);
      hullGeo.rotateX(Math.PI / 2);
    } else if (player.avatarModelType === 'kraken_brigantine') {
      hullGeo = new THREE.BoxGeometry(2.0, 1.2, 5.0);
    } else if (player.avatarModelType === 'royal_galleon') {
      hullGeo = new THREE.CylinderGeometry(1.0, 1.8, 5.5, 6);
      hullGeo.rotateX(Math.PI / 2);
    } else {
      hullGeo = new THREE.ConeGeometry(0.9, 2.8, 4);
      hullGeo.rotateX(Math.PI / 2);
    }

    const hullMat = new THREE.MeshStandardMaterial({
      color: teamColor,
      roughness: 0.35,
      metalness: 0.65
    });
    const hullMesh = new THREE.Mesh(hullGeo, hullMat);
    hullMesh.position.y = 0.5;
    avatarRoot.add(hullMesh);

    // Mast and Sails
    const mastGeo = new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8);
    const mastMat = new THREE.MeshStandardMaterial({ color: 0x4a2d1d });
    const mast = new THREE.Mesh(mastGeo, mastMat);
    mast.position.set(0, 1.8, 0.2);
    avatarRoot.add(mast);

    const sailGeo = new THREE.PlaneGeometry(1.8, 1.4);
    const sailMat = new THREE.MeshBasicMaterial({
      color: 0xf5eedb,
      side: THREE.DoubleSide
    });
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.position.set(0, 2.0, 0.25);
    avatarRoot.add(sail);

    // Glowing faction aura ring under ship
    const ringGeo = new THREE.RingGeometry(2.5, 2.9, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: teamColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.05;
    avatarRoot.add(ringMesh);

    this.playerAvatarMesh = avatarRoot;
    this.playerGroup.add(this.playerAvatarMesh);
  }

  /**
   * Reconciles 3D scene meshes with spatial query results within render radius.
   * Instantiates entering entities, updates active ones, and unmounts/disposes leaving ones.
   * @param {string[]} visibleEntityIds 
   */
  reconcileEntities(visibleEntityIds) {
    const visibleSet = new Set(visibleEntityIds);

    // 1. Remove entities that are no longer within range
    for (const [entityId, mesh] of this.activeMeshPool.entries()) {
      if (!visibleSet.has(entityId)) {
        this.worldEntitiesGroup.remove(mesh);
        this.disposeObject3D(mesh);
        this.activeMeshPool.delete(entityId);
      }
    }

    // 2. Add or update entities that should be visible
    for (const entityId of visibleEntityIds) {
      const entity = this.store.state.entities.get(entityId);
      if (!entity || entity.state === 'despawned') continue;

      let mesh = this.activeMeshPool.get(entityId);
      if (!mesh) {
        mesh = this.createEntityMesh(entity);
        this.worldEntitiesGroup.add(mesh);
        this.activeMeshPool.set(entityId, mesh);
      }

      // Sync position to local coordinates
      mesh.position.set(
        entity.worldCoordinates.x,
        entity.worldCoordinates.y,
        entity.worldCoordinates.z
      );

      // Visual state adjustments
      if (entity.state === 'cooldown' || entity.state === 'interacted') {
        mesh.traverse((node) => {
          if (node.isMesh && node.material) {
            node.material.opacity = 0.35;
            node.material.transparent = true;
          }
        });
      }
    }

    this.store.state.renderedEntityIds = visibleSet;
  }

  createEntityMesh(entity) {
    const group = new THREE.Group();
    group.name = entity.id;

    const glowColor = new THREE.Color(entity.metadata.glowColorHex || '#00e5ff');

    if (entity.category === 'item') {
      // Rotating diamond relic or chest
      const geo = new THREE.OctahedronGeometry(1.2, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: glowColor,
        roughness: 0.2,
        metalness: 0.8,
        emissive: glowColor,
        emissiveIntensity: 0.4
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 1.2;
      group.add(mesh);

      // Light pillar
      const cylinderGeo = new THREE.CylinderGeometry(0.08, 0.08, 12.0, 8);
      const cylinderMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: 0.45
      });
      const pillar = new THREE.Mesh(cylinderGeo, cylinderMat);
      pillar.position.y = 6.0;
      group.add(pillar);

    } else if (entity.category === 'map_node') {
      // Lighthouse / Fortress spire
      const baseGeo = new THREE.CylinderGeometry(2.0, 3.2, 8.0, 8);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 0.8 });
      const tower = new THREE.Mesh(baseGeo, baseMat);
      tower.position.y = 4.0;
      group.add(tower);

      const beaconGeo = new THREE.SphereGeometry(1.8, 16, 16);
      const beaconMat = new THREE.MeshBasicMaterial({ color: glowColor });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = 9.0;
      group.add(beacon);

    } else {
      // Spawn Point vortex
      const torusGeo = new THREE.TorusGeometry(2.2, 0.3, 8, 24);
      torusGeo.rotateX(Math.PI / 2);
      const torusMat = new THREE.MeshStandardMaterial({
        color: glowColor,
        wireframe: true
      });
      const torus = new THREE.Mesh(torusGeo, torusMat);
      torus.position.y = 0.4;
      group.add(torus);
    }

    return group;
  }

  disposeObject3D(obj) {
    obj.traverse((child) => {
      if (child.isMesh) {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      }
    });
  }

  animate() {
    requestAnimationFrame(this.animate);

    const time = performance.now() * 0.0015;

    // Bob player ship slightly to simulate sea swells
    if (this.playerAvatarMesh) {
      this.playerAvatarMesh.position.y = 0.15 * Math.sin(time * 2.0);
      this.playerAvatarMesh.rotation.z = 0.04 * Math.sin(time * 1.5);
    }

    // Spin floating items in world pool
    for (const mesh of this.activeMeshPool.values()) {
      mesh.rotation.y += 0.02;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// 6. GEOLOCATION TRACKER & DRIFT FILTERING RECONCILIATION LOOP
// ============================================================================

export class ARGeolocationReconciler {
  /**
   * @param {GameStateStore} store 
   * @param {ARThreeSceneManager} sceneManager 
   */
  constructor(store, sceneManager) {
    this.store = store;
    this.sceneManager = sceneManager;
    this.watchId = null;

    // Filter settings
    this.maxAcceptableAccuracyMeters = 45.0; // Filter out degraded GPS signals
    this.maxSpeedMpsThreshold = 35.0; // ~126 km/h (catches sudden teleports/drifts)
    this.lastPosition = null;
    this.reanchorDistanceThresholdMeters = 500.0; // Re-center tangent plane when moved >500m
  }

  start() {
    if (!('geolocation' in navigator)) {
      this.store.state.geolocation.trackingStatus = 'unavailable';
      this.store.state.geolocation.errorMessage = 'Geolocation API not supported by browser.';
      this.store.emit('gps:status', this.store.state.geolocation);
      return;
    }

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this.handleSuccess(pos),
      (err) => this.handleError(err),
      {
        enableHighAccuracy: true,
        maximumAge: 1000,
        timeout: 10000
      }
    );
  }

  stop() {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }

  handleSuccess(position) {
    const { latitude, longitude, accuracy, heading, speed } = position.coords;
    const now = position.timestamp || Date.now();

    // 1. Accuracy Filter: discard low-precision cell tower estimates
    if (accuracy && accuracy > this.maxAcceptableAccuracyMeters) {
      this.store.state.geolocation.trackingStatus = 'drift_detected';
      this.store.state.geolocation.errorMessage = `Weak GPS signal (Accuracy: ${Math.round(accuracy)}m). Maintaining last anchor.`;
      this.store.emit('gps:status', this.store.state.geolocation);
      return;
    }

    // 2. Velocity Drift Check
    if (this.lastPosition) {
      const timeDeltaSec = (now - this.lastPosition.timestamp) / 1000.0;
      if (timeDeltaSec > 0) {
        const deltaMeters = haversineDistanceMeters(
          this.lastPosition.latitude,
          this.lastPosition.longitude,
          latitude,
          longitude
        );
        const calculatedSpeedMps = deltaMeters / timeDeltaSec;

        if (calculatedSpeedMps > this.maxSpeedMpsThreshold) {
          this.store.state.geolocation.trackingStatus = 'drift_detected';
          this.store.state.geolocation.errorMessage = `Anomalous speed spike detected (${Math.round(calculatedSpeedMps)} m/s). Filtered jump.`;
          this.store.emit('gps:status', this.store.state.geolocation);
          return;
        }
      }
    }

    // 3. Establish origin anchor if first run
    if (!this.store.state.geolocation.originPosition) {
      this.store.state.geolocation.originPosition = { latitude, longitude };
      // Generate initial mock world entities around player's real coordinates
      const mockEntities = generateDynamicEntities(latitude, longitude, 30);
      this.store.setEntities(mockEntities);
    }

    // 4. Check for tangent plane re-anchoring
    const origin = this.store.state.geolocation.originPosition;
    const distFromOrigin = haversineDistanceMeters(origin.latitude, origin.longitude, latitude, longitude);
    if (distFromOrigin > this.reanchorDistanceThresholdMeters) {
      this.reanchorTangentPlane(latitude, longitude);
    }

    // 5. Update store state
    this.lastPosition = { latitude, longitude, timestamp: now };
    this.store.state.geolocation.currentPosition = { latitude, longitude, accuracyMeters: accuracy };
    this.store.state.geolocation.headingDegrees = heading;
    this.store.state.geolocation.speedMps = speed;
    this.store.state.geolocation.trackingStatus = 'tracking';
    this.store.state.geolocation.errorMessage = null;
    this.store.state.geolocation.lastFixTimestamp = now;

    // 6. Complete Reconciliation Loop:
    // GPS Update -> Calculate Local 3D Coordinates -> Spatial Filter -> Three.js Scene Update
    const playerLocalPos = gpsToLocalWorld(latitude, longitude, origin.latitude, origin.longitude, 0, 0);
    this.store.state.activePlayer.worldCoordinates = playerLocalPos;
    this.store.state.activePlayer.geoCoordinates = { latitude, longitude, accuracyMeters: accuracy };

    // Move 3D camera / player group to local world position
    this.sceneManager.playerGroup.position.set(playerLocalPos.x, 0, playerLocalPos.z);
    this.sceneManager.camera.position.set(playerLocalPos.x, 1.8, playerLocalPos.z);

    // Query spatial hash grid within 100m render radius
    const nearbyEntityIds = this.store.spatialGrid.queryRadius(
      playerLocalPos.x,
      playerLocalPos.z,
      this.store.state.renderRadiusMeters
    );

    // Reconcile Three.js meshes
    this.sceneManager.reconcileEntities(nearbyEntityIds);

    this.store.emit('gps:reconciled', {
      playerCoords: { latitude, longitude },
      localPos: playerLocalPos,
      visibleCount: nearbyEntityIds.length
    });
  }

  reanchorTangentPlane(newLat, newLng) {
    this.store.state.geolocation.originPosition = { latitude: newLat, longitude: newLng };
    this.store.spatialGrid.clear();

    // Recompute all entity world coordinates relative to new origin
    for (const entity of this.store.state.entities.values()) {
      entity.worldCoordinates = gpsToLocalWorld(
        entity.geoCoordinates.latitude,
        entity.geoCoordinates.longitude,
        newLat,
        newLng,
        entity.geoCoordinates.altitudeMeters || 0,
        0
      );
      this.store.spatialGrid.insert(entity.id, entity.worldCoordinates.x, entity.worldCoordinates.z);
    }
  }

  handleError(error) {
    let msg = 'Unknown Geolocation Error';
    let status = 'unavailable';

    switch (error.code) {
      case error.PERMISSION_DENIED:
        status = 'permission_denied';
        msg = 'Location permission denied by user. Please enable GPS in device settings.';
        break;
      case error.POSITION_UNAVAILABLE:
        status = 'unavailable';
        msg = 'GPS satellite fix unavailable. Check outdoors or toggle Airplane mode.';
        break;
      case error.TIMEOUT:
        status = 'drift_detected';
        msg = 'Geolocation request timed out. Retrying satellite lock...';
        break;
    }

    this.store.state.geolocation.trackingStatus = status;
    this.store.state.geolocation.errorMessage = msg;
    this.store.emit('gps:status', this.store.state.geolocation);
  }
}

// ============================================================================
// 7. PLAYER SELECTION & CHARACTER CUSTOMIZATION UI OVERLAY
// ============================================================================

export function mountPlayerCustomizerUI(containerElement, store) {
  // Enforce zero raycast blocking on outer container
  containerElement.style.position = 'fixed';
  containerElement.style.inset = '0';
  containerElement.style.pointerEvents = 'none'; // Critical: allows clicks to pass through to Three.js canvas
  containerElement.style.zIndex = '15000';
  containerElement.style.fontFamily = "'Plus Jakarta Sans', system-ui, sans-serif";

  const uiWrapper = document.createElement('div');
  uiWrapper.id = 'player-customizer-hud';
  uiWrapper.style.cssText = `
    position: absolute;
    top: 18px;
    left: 18px;
    width: 320px;
    background: rgba(10, 14, 22, 0.92);
    backdrop-filter: blur(16px);
    border: 1.5px solid rgba(212, 175, 55, 0.4);
    border-radius: 16px;
    padding: 16px;
    color: #f5eedb;
    box-shadow: 0 12px 35px rgba(0, 0, 0, 0.8), 0 0 20px rgba(212, 175, 55, 0.2);
    pointer-events: auto; /* Only the interactive card captures pointer events */
    user-select: none;
    transition: transform 0.25s ease, opacity 0.25s ease;
  `;

  uiWrapper.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid rgba(212,175,55,0.25); padding-bottom:8px;">
      <div style="font-weight:900; font-size:1.05rem; color:#ffd700; display:flex; align-items:center; gap:6px;">
        <span>🏴‍☠️</span> Captain &amp; Flagship
      </div>
      <div id="gps-status-indicator" style="font-size:0.68rem; font-weight:800; padding:2px 8px; border-radius:10px; background:rgba(0,229,255,0.15); color:#00e5ff;">
        GPS LOCK
      </div>
    </div>

    <!-- Captain Name Input -->
    <div style="margin-bottom:10px;">
      <label style="display:block; font-size:0.72rem; font-weight:800; text-transform:uppercase; color:rgba(255,255,255,0.6); margin-bottom:4px;">Captain Name</label>
      <input type="text" id="ui-input-name" value="${store.state.activePlayer.displayName}" style="
        width:100%; box-sizing:border-box; background:rgba(255,255,255,0.07); border:1px solid rgba(212,175,55,0.3);
        border-radius:8px; padding:7px 10px; color:#fff; font-size:0.85rem; font-weight:700; outline:none;
      " />
    </div>

    <!-- Flagship Model Selector -->
    <div style="margin-bottom:10px;">
      <label style="display:block; font-size:0.72rem; font-weight:800; text-transform:uppercase; color:rgba(255,255,255,0.6); margin-bottom:4px;">Vessel Class</label>
      <select id="ui-select-model" style="
        width:100%; box-sizing:border-box; background:#161d2a; border:1px solid rgba(212,175,55,0.3);
        border-radius:8px; padding:7px 10px; color:#ffd700; font-size:0.82rem; font-weight:700; outline:none; cursor:pointer;
      ">
        <option value="corsair_frigate" ${store.state.activePlayer.avatarModelType === 'corsair_frigate' ? 'selected' : ''}>Corsair Frigate (High Speed)</option>
        <option value="kraken_brigantine" ${store.state.activePlayer.avatarModelType === 'kraken_brigantine' ? 'selected' : ''}>Kraken Brigantine (Heavy Armor)</option>
        <option value="royal_galleon" ${store.state.activePlayer.avatarModelType === 'royal_galleon' ? 'selected' : ''}>Royal Galleon (Max Cannons)</option>
        <option value="skiff_scout" ${store.state.activePlayer.avatarModelType === 'skiff_scout' ? 'selected' : ''}>Buccaneer Skiff (Stealth)</option>
      </select>
    </div>

    <!-- Team / Faction Color Swatches -->
    <div style="margin-bottom:12px;">
      <label style="display:block; font-size:0.72rem; font-weight:800; text-transform:uppercase; color:rgba(255,255,255,0.6); margin-bottom:6px;">Ensign &amp; Hull Hue</label>
      <div id="ui-color-swatches" style="display:flex; gap:8px;">
        <button class="ui-color-btn" data-color="#d4af37" style="flex:1; height:28px; border-radius:6px; background:#d4af37; border:2px solid #fff; cursor:pointer;"></button>
        <button class="ui-color-btn" data-color="#00e5ff" style="flex:1; height:28px; border-radius:6px; background:#00e5ff; border:1px solid rgba(255,255,255,0.2); cursor:pointer;"></button>
        <button class="ui-color-btn" data-color="#ff3344" style="flex:1; height:28px; border-radius:6px; background:#ff3344; border:1px solid rgba(255,255,255,0.2); cursor:pointer;"></button>
        <button class="ui-color-btn" data-color="#39ff14" style="flex:1; height:28px; border-radius:6px; background:#39ff14; border:1px solid rgba(255,255,255,0.2); cursor:pointer;"></button>
        <button class="ui-color-btn" data-color="#bc13fe" style="flex:1; height:28px; border-radius:6px; background:#bc13fe; border:1px solid rgba(255,255,255,0.2); cursor:pointer;"></button>
      </div>
    </div>

    <!-- Live Telemetry Stats -->
    <div style="background:rgba(0,0,0,0.3); border-radius:10px; padding:8px 10px; font-size:0.72rem; line-height:1.4;">
      <div style="display:flex; justify-content:space-between;">
        <span style="color:rgba(255,255,255,0.6);">Visible Entities (100m):</span>
        <span id="ui-visible-count" style="font-weight:800; color:#00e5ff;">0</span>
      </div>
      <div style="display:flex; justify-content:space-between;">
        <span style="color:rgba(255,255,255,0.6);">Local Position (X, Z):</span>
        <span id="ui-local-coords" style="font-weight:700; color:#ffd700;">0m, 0m</span>
      </div>
    </div>
  `;

  containerElement.appendChild(uiWrapper);

  // Wire UI DOM Input Events directly to GameState Store
  const nameInput = uiWrapper.querySelector('#ui-input-name');
  nameInput.addEventListener('input', (e) => {
    store.setActivePlayer({ displayName: e.target.value.trim() || 'Captain' });
  });

  const modelSelect = uiWrapper.querySelector('#ui-select-model');
  modelSelect.addEventListener('change', (e) => {
    store.setActivePlayer({ avatarModelType: e.target.value });
  });

  const swatches = uiWrapper.querySelectorAll('.ui-color-btn');
  swatches.forEach((btn) => {
    btn.addEventListener('click', () => {
      swatches.forEach((b) => (b.style.border = '1px solid rgba(255,255,255,0.2)'));
      btn.style.border = '2px solid #ffffff';
      const color = btn.getAttribute('data-color');
      store.setActivePlayer({ teamColorHex: color });
    });
  });

  // Wire Store events to UI telemetry updates
  const statusIndicator = uiWrapper.querySelector('#gps-status-indicator');
  const visibleCountEl = uiWrapper.querySelector('#ui-visible-count');
  const coordsEl = uiWrapper.querySelector('#ui-local-coords');

  store.on('gps:status', (geo) => {
    if (geo.trackingStatus === 'tracking') {
      statusIndicator.textContent = 'GPS LOCK';
      statusIndicator.style.background = 'rgba(57,255,20,0.2)';
      statusIndicator.style.color = '#39ff14';
    } else if (geo.trackingStatus === 'drift_detected') {
      statusIndicator.textContent = 'GPS DRIFT';
      statusIndicator.style.background = 'rgba(255,165,0,0.2)';
      statusIndicator.style.color = '#ffa500';
    } else {
      statusIndicator.textContent = 'GPS OFF';
      statusIndicator.style.background = 'rgba(255,51,68,0.2)';
      statusIndicator.style.color = '#ff3344';
    }
  });

  store.on('gps:reconciled', (data) => {
    visibleCountEl.textContent = `${data.visibleCount}`;
    coordsEl.textContent = `${Math.round(data.localPos.x)}m, ${Math.round(data.localPos.z)}m`;
  });
}

// ============================================================================
// 8. FULL SYSTEM INITIALIZER / ENTRY POINT
// ============================================================================

/**
 * Initializes the complete AR Entity and Player System
 * @param {Object} config
 * @param {HTMLCanvasElement} config.canvas Three.js target canvas
 * @param {HTMLElement} config.uiContainer DOM overlay container for player customization
 * @returns {{ store: GameStateStore, sceneManager: ARThreeSceneManager, reconciler: ARGeolocationReconciler }}
 */
export function initAREntitySystem(config) {
  const store = GlobalGameState;

  // 1. Initialize Three.js scene manager
  const sceneManager = new ARThreeSceneManager(config.canvas, store);

  // 2. Initialize Geolocation reconciliation loop
  const reconciler = new ARGeolocationReconciler(store, sceneManager);
  reconciler.start();

  // 3. Mount Player UI
  mountPlayerCustomizerUI(config.uiContainer, store);

  return {
    store,
    sceneManager,
    reconciler
  };
}
