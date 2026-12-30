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

  it('POST /api/fleet/loot credits the reported value, capped at 500', async () => {
    const boardBefore = await (await fetch(`${baseUrl}/api/leaderboard`)).json();
    const p3Before = boardBefore.leaderboard.find((p) => p.id === 'p3').doubloons;

    const res = await fetch(`${baseUrl}/api/fleet/loot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: 'p3', itemId: 'test_crate', valueDoubloons: 1234 })
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.stolen, 500, 'reported value should be capped at 500');

    const boardAfter = await (await fetch(`${baseUrl}/api/leaderboard`)).json();
    const p3After = boardAfter.leaderboard.find((p) => p.id === 'p3').doubloons;
    assert.equal(p3After - p3Before, 500, 'leaderboard should credit the capped loot');
  });

  it('legacy thiefId/victimName payload still credits the actor', async () => {
    const before = await (await fetch(`${baseUrl}/api/leaderboard`)).json();
    const p3Before = before.leaderboard.find((p) => p.id === 'p3').doubloons;

    const res = await fetch(`${baseUrl}/api/fleet/loot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ thiefId: 'p3', victimName: 'Merchant Brig' })
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.stolen >= 15 && data.stolen <= 60, `expected 15..60, got ${data.stolen}`);

    const after = await (await fetch(`${baseUrl}/api/leaderboard`)).json();
    const p3After = after.leaderboard.find((p) => p.id === 'p3').doubloons;
    assert.equal(p3After - p3Before, data.stolen, 'legacy loot should credit the amount it returns');
    assert.equal(data.doubloons, p3After, 'response should report the player balance');
  });

  it('new schema prefers playerId when both ids are present', async () => {
    const board = await (await fetch(`${baseUrl}/api/leaderboard`)).json();
    const p3Before = board.leaderboard.find((p) => p.id === 'p3').doubloons;
    const other = board.leaderboard.find((p) => p.id !== 'p3');
    assert.ok(other, 'expected at least one leaderboard entry besides p3');

    const res = await fetch(`${baseUrl}/api/fleet/loot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: other.id, thiefId: 'p3', itemId: 'test_crate', valueDoubloons: 120 })
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.stolen, 120);

    const after = await (await fetch(`${baseUrl}/api/leaderboard`)).json();
    const otherAfter = after.leaderboard.find((p) => p.id === other.id);
    const p3After = after.leaderboard.find((p) => p.id === 'p3').doubloons;
    assert.equal(otherAfter.doubloons - other.doubloons, 120, 'playerId should win over thiefId');
    assert.equal(p3After, p3Before, 'thiefId should not be credited when playerId is present');
  });

  it('non-positive valueDoubloons falls back to the 15..60 range', async () => {
    const before = await (await fetch(`${baseUrl}/api/leaderboard`)).json();
    const p3Before = before.leaderboard.find((p) => p.id === 'p3').doubloons;

    const res = await fetch(`${baseUrl}/api/fleet/loot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: 'p3', itemId: 'test_crate', valueDoubloons: 0 })
    });
    const data = await res.json();
    assert.ok(data.stolen >= 15 && data.stolen <= 60, `expected fallback 15..60, got ${data.stolen}`);

    const after = await (await fetch(`${baseUrl}/api/leaderboard`)).json();
    const p3After = after.leaderboard.find((p) => p.id === 'p3').doubloons;
    assert.equal(p3After - p3Before, data.stolen, 'fallback loot should still be credited');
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

  it('WS clients receive batched fleet_snapshot peers from the AOI tick', async () => {
    const a = new WebSocket(`ws://127.0.0.1:${port}/ws/fleet`);
    const b = new WebSocket(`ws://127.0.0.1:${port}/ws/fleet`);
    await Promise.all([
      new Promise((resolve, reject) => { a.once('open', resolve); a.once('error', reject); }),
      new Promise((resolve, reject) => { b.once('open', resolve); b.once('error', reject); })
    ]);

    a.send(JSON.stringify({ type: 'join', playerId: 'snap_a', name: 'Snap A', lat: 37.81, lng: -122.28 }));
    b.send(JSON.stringify({ type: 'join', playerId: 'snap_b', name: 'Snap B', lat: 37.81, lng: -122.28 }));
    await new Promise((r) => setTimeout(r, 200));

    const snapshot = new Promise((resolve) => {
      b.onmessage = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'fleet_snapshot' && Array.isArray(msg.peers)) resolve(msg);
      };
    });

    a.send(JSON.stringify({ type: 'position', lat: 37.8101, lng: -122.2801, heading: 90 }));

    const msg = await Promise.race([
      snapshot,
      new Promise((resolve) => setTimeout(() => resolve(null), 3000))
    ]);
    a.close();
    b.close();

    assert.ok(msg, 'expected a fleet_snapshot within 3s');
    assert.ok(msg.peers.some((p) => p.playerId === 'snap_a' && Math.abs(p.lat - 37.8101) < 1e-6),
      'snapshot should carry the peer position');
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
