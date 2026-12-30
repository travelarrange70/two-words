import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(baseUrl, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/leaderboard`);
      if (res.ok) return;
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`pirateServer did not become ready within ${timeoutMs}ms`);
}

describe('pirateServer REST & WebSocket', () => {
  let port;
  let baseUrl;
  let serverProc;

  before(async () => {
    port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    serverProc = spawn(process.execPath, [path.join(projectRoot, 'server', 'pirateServer.js')], {
      cwd: projectRoot,
      env: { ...process.env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForServer(baseUrl);
  });

  after(() => {
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
    }
  });

  it('POST /api/fleet/sync registers peers and handles missing coordinates', async () => {
    const res1 = await fetch(`${baseUrl}/api/fleet/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: 'test_p1',
        name: 'Test Sparrow',
        lat: 37.8045,
        lng: -122.2714
      })
    });
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.success, true);

    const res2 = await fetch(`${baseUrl}/api/fleet/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: 'test_p2',
        name: 'Test Galleon',
        lat: 37.8050,
        lng: -122.2720
      })
    });
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.success, true);
    assert.ok(Array.isArray(data2.peers || data2.nearbyPeers || []));

    // Non-finite coordinates should still return 200 without crashing
    const resBad = await fetch(`${baseUrl}/api/fleet/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: 'test_p3', lat: null, lng: 'invalid' })
    });
    assert.equal(resBad.status, 200);
  });

  it('POST /api/fleet/loot returns bounded stolen doubloons', async () => {
    const res = await fetch(`${baseUrl}/api/fleet/loot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ thiefId: 'test_p1', victimName: 'Merchant Brig' })
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(typeof data.stolen, 'number');
    assert.ok(data.stolen >= 15 && data.stolen <= 60, `Expected 15..60, got ${data.stolen}`);
    assert.equal(typeof data.message, 'string');
  });

  it('engage enforces a per-player cooldown and the event radius', async () => {
    const spawned = await fetch(`${baseUrl}/api/fleet/events/spawn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: 37.804456, lng: -122.271356, hp: 500, radiusMeters: 200, reward: 100 })
    });
    const spawnedData = await spawned.json();
    assert.equal(spawnedData.success, true);
    const eventId = spawnedData.event.id;

    const payload = { eventId, playerId: 'test_engage', damage: 10 };
    const engage = (body) => fetch(`${baseUrl}/api/fleet/events/engage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const first = await engage(payload);
    assert.equal(first.status, 200);
    assert.equal((await first.json()).success, true);

    const second = await engage(payload);
    assert.equal(second.status, 429);
    assert.equal((await second.json()).success, false);

    const far = await engage({ ...payload, playerId: 'test_far', lat: 34.05, lng: -118.24 });
    assert.equal(far.status, 403);
    const farData = await far.json();
    assert.equal(farData.success, false);
    assert.equal(farData.error, 'Out of range');
  });

  it('POST /api/gps/calibrate updates valid coordinates and ignores invalid ones', async () => {
    const resValid = await fetch(`${baseUrl}/api/gps/calibrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: 37.7749, lon: -122.4194, accuracy: 8 })
    });
    assert.equal(resValid.status, 200);
    const validData = await resValid.json();
    assert.equal(validData.success, true);
    assert.equal(validData.lat, 37.7749);
    assert.equal(validData.lon, -122.4194);
    assert.equal(validData.accuracy, 8);

    const resInvalid = await fetch(`${baseUrl}/api/gps/calibrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: 'NaN', lon: null, accuracy: 'bad' })
    });
    assert.equal(resInvalid.status, 200);
    const invalidData = await resInvalid.json();
    assert.equal(invalidData.success, true);
    assert.equal(invalidData.lat, 37.7749);
    assert.equal(invalidData.lon, -122.4194);
    assert.equal(invalidData.accuracy, 8);
  });

  it('WebSocket handles malformed JSON without crashing the server', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/fleet`);
    await new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });

    ws.send('{malformed-json');
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(ws.readyState, WebSocket.OPEN);
    ws.close();

    // Confirm HTTP server is still healthy after malformed WS payload
    const res = await fetch(`${baseUrl}/api/leaderboard`);
    assert.equal(res.status, 200);
  });

  it('HTTP returns structured JSON error on malformed JSON body', async () => {
    const res = await fetch(`${baseUrl}/api/gps/calibrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad-json'
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.ok(typeof data.error === 'string' && data.error.length > 0);
  });
});

describe('WebSocket heartbeat reaper', () => {
  let port;
  let baseUrl;
  let serverProc;

  before(async () => {
    port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    serverProc = spawn(process.execPath, [path.join(projectRoot, 'server', 'pirateServer.js')], {
      cwd: projectRoot,
      env: { ...process.env, PORT: String(port), WS_HEARTBEAT_MS: '200' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await waitForServer(baseUrl);
  });

  after(() => {
    if (serverProc && !serverProc.killed) serverProc.kill();
  });

  it('terminates a socket that stops responding to pings', async () => {
    // autoPong:false never replies to the server's ping, simulating a dead link
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/fleet`, { autoPong: false });
    await new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });
    ws.send(JSON.stringify({ type: 'join', playerId: 'ghost_1', name: 'Ghost' }));

    const closed = new Promise((resolve) => ws.once('close', (code) => resolve(code)));
    const code = await Promise.race([
      closed,
      new Promise((resolve) => setTimeout(() => resolve(null), 4000))
    ]);
    ws.terminate();
    assert.notEqual(code, null, 'dead socket should be closed by the heartbeat reaper');
  });

  it('keeps a socket that ponges alive', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/fleet`);
    await new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });
    ws.send(JSON.stringify({ type: 'join', playerId: 'alive_1', name: 'Alive' }));
    await new Promise((r) => setTimeout(r, 1200));
    assert.equal(ws.readyState, WebSocket.OPEN);
    ws.close();
  });
});
