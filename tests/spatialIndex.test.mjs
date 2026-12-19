import test from 'node:test';
import assert from 'node:assert/strict';

const METERS_PER_DEG_LAT = 111320;
const DEFAULT_ORIGIN = { latitude: 37.804456, longitude: -122.271356, altitudeMeters: 0 };

function geoToWorld3D(geo, origin = DEFAULT_ORIGIN) {
  const cosLat = Math.cos((origin.latitude * Math.PI) / 180);
  const x = (geo.longitude - origin.longitude) * METERS_PER_DEG_LAT * cosLat;
  const z = (origin.latitude - geo.latitude) * METERS_PER_DEG_LAT;
  const y = (geo.altitudeMeters ?? 0) - (origin.altitudeMeters ?? 0);
  return { x, y, z };
}

function world3DToGeo(world, origin = DEFAULT_ORIGIN) {
  const cosLat = Math.cos((origin.latitude * Math.PI) / 180) || 1;
  const latitude = origin.latitude - world.z / METERS_PER_DEG_LAT;
  const longitude = origin.longitude + world.x / (METERS_PER_DEG_LAT * cosLat);
  const altitudeMeters = (origin.altitudeMeters ?? 0) + world.y;
  return { latitude, longitude, altitudeMeters };
}

function haversineMeters(a, b) {
  const R = 6371000;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

test('geoToWorld3D and world3DToGeo round-trip accurately', () => {
  const sample = { latitude: 37.8089, longitude: -122.2651, altitudeMeters: 12.5 };
  const world = geoToWorld3D(sample, DEFAULT_ORIGIN);
  const back = world3DToGeo(world, DEFAULT_ORIGIN);

  assert.ok(Math.abs(back.latitude - sample.latitude) < 1e-9);
  assert.ok(Math.abs(back.longitude - sample.longitude) < 1e-9);
  assert.equal(back.altitudeMeters, sample.altitudeMeters);
});

test('local 3D distance matches haversineMeters within 0.5%', () => {
  const target = { latitude: 37.8089, longitude: -122.2651, altitudeMeters: 0 };
  const world = geoToWorld3D(target, DEFAULT_ORIGIN);
  const planarDist = Math.hypot(world.x, world.z);
  const geoDist = haversineMeters(DEFAULT_ORIGIN, target);
  const relErr = Math.abs(planarDist - geoDist) / geoDist;

  assert.ok(relErr < 0.005, `Expected < 0.5% error, got ${(relErr * 100).toFixed(3)}%`);
});
