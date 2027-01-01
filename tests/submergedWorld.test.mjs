import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PlayerController } from '../src/engine/playerController.ts';
import {
  SubmergedWorldManager,
  MID_LEVEL_Y,
  SEABED_Y,
  ROAD_Y,
  PARK_Y,
} from '../src/engine/submergedWorld.ts';

const ORIGIN = { latitude: 37.8719, longitude: -122.2731, altitudeMeters: 0 };

function makePlayer() {
  const pc = new PlayerController();
  const playerMesh = new THREE.Group();
  const avatarMesh = new THREE.Group();
  return { pc, playerMesh, avatarMesh };
}

function run(pc, playerMesh, avatarMesh, keys, seconds, dt = 1 / 60) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    pc.update(dt, i * dt, keys, playerMesh, avatarMesh, () => {});
  }
}

function jsonResponse(body) {
  return { ok: true, status: 200, json: async () => body };
}

function toOverpassBuilding(b) {
  return {
    type: 'way',
    id: b.id,
    center: { lat: b.lat, lon: b.lon },
    tags: { building: b.type ?? 'yes', height: String(b.height ?? 20), name: b.name ?? '' },
  };
}

/**
 * Mock fetch for the submerged survey: the backend endpoint for buildings and the
 * Overpass endpoint for streets/parks (and the direct Overpass building fallback).
 */
function makeFetch({ buildings = [], elements = [], shouldFail = () => false } = {}) {
  return async (url, options) => {
    const raw = String(url);
    if (raw.includes('/api/buildings')) {
      if (shouldFail()) throw new Error('buildings offline');
      return jsonResponse({ success: true, count: buildings.length, buildings });
    }
    if (raw.includes('overpass-api.de')) {
      if (shouldFail()) throw new Error('overpass offline');
      const body = String(options?.body ?? '');
      const isBuildingQuery = body.includes('way["building"]');
      return jsonResponse(
        isBuildingQuery
          ? { elements: buildings.map(toOverpassBuilding) }
          : { elements }
      );
    }
    throw new Error(`unexpected fetch: ${raw}`);
  };
}

async function withFetch(handler, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

const localBuilding = (id, lat = 37.8719, lon = -122.2731, height = 60) => ({
  id,
  name: `Real Building ${id}`,
  type: 'office',
  lat,
  lon,
  height,
  levels: 12,
});

const terrainElements = [
  {
    id: 101,
    type: 'way',
    tags: { highway: 'residential', name: 'Real Street' },
    geometry: [
      { lat: 37.8719, lon: -122.2731 },
      { lat: 37.8729, lon: -122.2721 },
    ],
  },
  {
    id: 102,
    type: 'way',
    tags: { leisure: 'park', name: 'Real Park' },
    geometry: [
      { lat: 37.8735, lon: -122.2745 },
      { lat: 37.874, lon: -122.2735 },
      { lat: 37.8734, lon: -122.273 },
    ],
  },
];

test('dive cycle is 0 -> MID_LEVEL_Y -> SEABED_Y -> 0 and reaches the ocean floor', () => {
  const { pc, playerMesh, avatarMesh } = makePlayer();
  pc.world.y = 0;

  assert.equal(pc.toggleSubmersible(), true, 'first press dives to the mid-water shelf');
  assert.equal(pc.diveTargetY, MID_LEVEL_Y);
  run(pc, playerMesh, avatarMesh, new Set(), 8);
  assert.ok(Math.abs(pc.world.y - MID_LEVEL_Y) < 0.05, `mid-water depth ${pc.world.y}`);

  assert.equal(pc.toggleSubmersible(), true, 'second press dives to the seabed');
  assert.equal(pc.diveTargetY, SEABED_Y);
  run(pc, playerMesh, avatarMesh, new Set(), 8);
  assert.ok(Math.abs(pc.world.y - SEABED_Y) < 0.01, `seabed depth ${pc.world.y}`);
  // The keel (mesh origin - 5mm) rests on the ocean floor, not above it.
  assert.ok(pc.world.y - 0.005 >= SEABED_Y - 0.01, 'keel must sit on the seabed');

  assert.equal(pc.toggleSubmersible(), false, 'third press surfaces');
  assert.equal(pc.diveTargetY, 0);
  run(pc, playerMesh, avatarMesh, new Set(), 8);
  assert.equal(pc.world.y, 0);

  assert.equal(pc.toggleSubmersible(), true, 'fourth press dives again');
  run(pc, playerMesh, avatarMesh, new Set(), 8);
  assert.ok(Math.abs(pc.world.y - MID_LEVEL_Y) < 0.05, 'cycle restarts at the mid-water shelf');
});

test('pressing dive mid-descent reverses using the active target, and C never passes the seabed', () => {
  const { pc, playerMesh, avatarMesh } = makePlayer();
  pc.world.y = 0;
  pc.toggleSubmersible(); // -> -60
  run(pc, playerMesh, avatarMesh, new Set(), 6);
  assert.ok(Math.abs(pc.world.y - MID_LEVEL_Y) < 0.05);

  pc.toggleSubmersible(); // -> -320 (target stays set until the dive completes)
  run(pc, playerMesh, avatarMesh, new Set(), 1.5);
  assert.ok(pc.world.y < MID_LEVEL_Y && pc.world.y > SEABED_Y, `mid-descent depth ${pc.world.y}`);
  assert.equal(pc.toggleSubmersible(), false, 'mid-descent press surfaces instead of stacking targets');
  run(pc, playerMesh, avatarMesh, new Set(), 6);
  assert.equal(pc.world.y, 0);

  // Free descent with C is clamped at the ocean floor
  pc.world.y = 0;
  pc.diveTargetY = null;
  run(pc, playerMesh, avatarMesh, new Set(['c']), 20);
  assert.ok(pc.world.y >= SEABED_Y, `dove below the seabed: ${pc.world.y}`);
  assert.ok(Math.abs(pc.world.y - SEABED_Y) < 0.01, `free descent depth ${pc.world.y}`);
});

test('ascending from the seabed stops at the surface, not above it', () => {
  const { pc, playerMesh, avatarMesh } = makePlayer();
  pc.world.y = SEABED_Y;
  pc.diveTargetY = null;
  run(pc, playerMesh, avatarMesh, new Set(['u']), 20);
  assert.equal(pc.world.y, 0, `ascended to ${pc.world.y} instead of the surface`);
  assert.ok(pc.world.y <= 0);
});

test('map camera stays above the water and chase/fps cameras stay above the seabed', () => {
  const { pc } = makePlayer();
  const camera = new THREE.PerspectiveCamera();

  for (const depth of [0, MID_LEVEL_Y, SEABED_Y]) {
    pc.world.y = depth;

    pc.setViewMode('map');
    for (let i = 0; i < 300; i++) pc.updateCamera(camera);
    assert.ok(
      camera.position.y > 0,
      `map camera at ${depth} was below the waterline (y=${camera.position.y})`
    );

    pc.setViewMode('chase');
    for (let i = 0; i < 300; i++) pc.updateCamera(camera);
    assert.ok(camera.position.y > SEABED_Y + 1, `chase camera at ${depth} hit the floor (y=${camera.position.y})`);

    pc.setViewMode('fps');
    for (let i = 0; i < 300; i++) pc.updateCamera(camera);
    assert.ok(camera.position.y > SEABED_Y + 1, `fps camera at ${depth} hit the floor (y=${camera.position.y})`);
  }
});

test('mid-water shelf sits below the -60m waypoint and is navigable', () => {
  const manager = new SubmergedWorldManager();
  assert.equal(manager.isMidLevelNavigable, true);
  assert.ok(
    manager.midLevelDeckY <= MID_LEVEL_Y - 2,
    `shelf deck at ${manager.midLevelDeckY} must be at least 2m below the -60m waypoint`
  );

  const { pc, playerMesh, avatarMesh } = makePlayer();
  pc.world.y = MID_LEVEL_Y;
  run(pc, playerMesh, avatarMesh, new Set(), 2);
  assert.ok(pc.world.y >= MID_LEVEL_Y - 0.01, `boat drifted to ${pc.world.y}`);
  assert.ok(pc.world.y - 0.005 > manager.midLevelDeckY, 'keel must clear the shelf deck');
});

test('loads real buildings, streets and parks and never substitutes placeholder blocks', async () => {
  const manager = new SubmergedWorldManager();
  manager.setCamera(new THREE.PerspectiveCamera());
  const statuses = [];
  manager.onDataStatus = (status) => statuses.push(status);

  await withFetch(
    makeFetch({ buildings: [localBuilding(1), localBuilding(2, 37.8725, -122.2725)], elements: terrainElements }),
    () => manager.loadAroundOrigin(ORIGIN)
  );

  assert.equal(manager.buildingCount, 2, 'both real buildings should be placed');
  assert.equal(manager.streetSegmentCount, 1, 'the real street route should be rendered');
  assert.equal(manager.parkCount, 1, 'the real park polygon should be rendered');
  assert.equal(manager.status, 'ready');
  assert.ok(statuses.includes('ready'));

  const names = [];
  manager.group.traverse((obj) => {
    if (obj.name) names.push(obj.name);
  });
  assert.ok(
    !names.some((n) => /sunken district|sub_city_/i.test(n)),
    `placeholder geometry leaked into the scene: ${names.join(', ')}`
  );

  // Buildings are anchored to GPS offsets from the origin, not stacked at a fallback grid point.
  const first = manager.buildingLayoutSnapshot[0];
  assert.ok(Math.hypot(first.x, first.z) < 1, 'first building should be at the origin');
  assert.ok(first.h > 12 && first.h < 110, `building height scaled to ${first.h}`);
});

test('leaves layers empty when every map source fails instead of generating a fake city/grid', async () => {
  const manager = new SubmergedWorldManager();
  await withFetch(makeFetch({ shouldFail: () => true }), () => manager.loadAroundOrigin(ORIGIN));

  assert.equal(manager.buildingCount, 0);
  assert.equal(manager.streetSegmentCount, 0);
  assert.equal(manager.parkCount, 0);
  assert.equal(manager.status, 'offline');
});

test('retries a failed survey instead of latching the origin', async () => {
  const manager = new SubmergedWorldManager();
  manager.retryCooldownMs = 0;
  let healthy = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = makeFetch({
    buildings: [localBuilding(7)],
    elements: terrainElements,
    shouldFail: () => !healthy,
  });

  try {
    await manager.loadAroundOrigin(ORIGIN);
    assert.equal(manager.status, 'offline');
    assert.equal(manager.buildingCount, 0);

    healthy = true;
    await manager.loadAroundOrigin(ORIGIN);
    assert.equal(manager.status, 'ready');
    assert.equal(manager.buildingCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('does not re-survey when the player has not moved past the reload radius', async () => {
  const manager = new SubmergedWorldManager();
  let calls = 0;
  const countingFetch = (url, options) => {
    calls++;
    return makeFetch({ buildings: [localBuilding(3)], elements: terrainElements })(url, options);
  };

  await withFetch(countingFetch, () => manager.loadAroundOrigin(ORIGIN));
  assert.equal(calls, 2); // backend + Overpass

  const near = { latitude: ORIGIN.latitude + 0.0005, longitude: ORIGIN.longitude, altitudeMeters: 0 };
  await withFetch(countingFetch, () => manager.loadAroundOrigin(near));
  assert.equal(calls, 2, 'a nearby origin must not trigger a re-survey');
});

test('filters mislocated backend buildings and falls back to a direct Overpass building query', async () => {
  const manager = new SubmergedWorldManager();
  const misplaced = localBuilding(999, 0, 0, 80);

  // Backend returns another city's skyline; the direct Overpass fallback has the real building.
  await withFetch(
    makeFetch({ buildings: [misplaced], elements: terrainElements }),
    () => manager.loadAroundOrigin(ORIGIN)
  );
  assert.equal(manager.buildingCount, 0, 'mislocated buildings must not be placed');

  // With the backend down, the direct Overpass building query supplies the real data.
  const manager2 = new SubmergedWorldManager();
  await withFetch(
    makeFetch({
      buildings: [localBuilding(5, 37.8719, -122.2731, 44)],
      elements: terrainElements,
      shouldFail: (url) => String(url).includes('/api/buildings'),
    }),
    () => manager2.loadAroundOrigin(ORIGIN)
  );
  assert.equal(manager2.buildingCount, 1);
  assert.equal(manager2.status, 'ready');
});

test('Overpass requests carry a descriptive User-Agent (nginx 406 guard)', async () => {
  const manager = new SubmergedWorldManager();
  let userAgent = null;
  const handler = async (url, options) => {
    if (String(url).includes('overpass-api.de')) {
      userAgent = options?.headers?.['User-Agent'] ?? null;
      return jsonResponse({ elements: [] });
    }
    return jsonResponse({ success: true, count: 0, buildings: [] });
  };
  await withFetch(handler, () => manager.loadAroundOrigin(ORIGIN));
  assert.equal(userAgent, 'TwoWords/1.0');
});

test('renders roads as ribbons and parks below the street layer', async () => {
  const manager = new SubmergedWorldManager();
  await withFetch(
    makeFetch({ buildings: [localBuilding(1)], elements: terrainElements }),
    () => manager.loadAroundOrigin(ORIGIN)
  );

  assert.ok(ROAD_Y > SEABED_Y, 'roads must sit above the seabed');
  assert.ok(PARK_Y < ROAD_Y, 'parks must sit below the road layer so centre-lines stay visible');

  let ribbonVertices = 0;
  let parkY = null;
  manager.group.traverse((obj) => {
    if (obj.isMesh && obj.geometry?.attributes?.position?.count === 6) ribbonVertices = 6;
    if (obj.isMesh && obj.name?.startsWith('park_')) parkY = obj.position.y;
  });
  assert.equal(ribbonVertices, 6, 'one street segment should be a two-triangle ribbon');
  assert.equal(parkY, PARK_Y);
});