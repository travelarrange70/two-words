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

function spawnTestServer(port) {
  const proc = spawn(process.execPath, [path.join(projectRoot, 'server', 'pirateServer.js')], {
    cwd: projectRoot,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  // Drain the child pipes: if they fill up the server blocks and unrelated
  // requests start timing out.
  let output = '';
  const drain = (chunk) => {
    output = (output + chunk).slice(-16384);
  };
  proc.stdout.on('data', drain);
  proc.stderr.on('data', drain);
  proc.getOutput = () => output;
  return proc;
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
    serverProc = spawnTestServer(port);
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

  function openSocket() {
    return new WebSocket(`ws://127.0.0.1:${port}/ws/fleet`);
  }

  function openSocketWs(ws) {
    return new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });
  }

  function joinSocket(ws, playerId, name) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`join timeout for ${playerId}`)), 3000);
      ws.onmessage = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'fleet_roster') {
          clearTimeout(timer);
          resolve(msg);
        }
      };
      ws.once('error', reject);
      ws.send(JSON.stringify({ type: 'join', playerId, name, lat: 37.8, lng: -122.27 }));
    });
  }

  function nextMessage(ws, predicate, timeoutMs = 2000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        ws.removeEventListener('message', onMessage);
        reject(new Error('timed out waiting for WS message'));
      }, timeoutMs);
      function onMessage(ev) {
        const msg = JSON.parse(String(ev.data));
        if (predicate(msg)) {
          clearTimeout(timer);
          ws.removeEventListener('message', onMessage);
          resolve(msg);
        }
      }
      ws.addEventListener('message', onMessage);
    });
  }

  it('spawn clamps numeric fields, rejects out-of-range coordinates, and caps live events', async () => {
    const spawn = (body) => fetch(`${baseUrl}/api/fleet/events/spawn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const badCoords = await spawn({ lat: 1e9, lng: 0, hp: 10 });
    assert.equal(badCoords.status, 400);
    assert.equal((await badCoords.json()).success, false);

    const clampedRes = await spawn({
      lat: 37.8, lng: -122.27,
      hp: -100, reward: -50, radiusMeters: -5, altitude: -99999,
      title: 'T'.repeat(500)
    });
    assert.equal(clampedRes.status, 200);
    const ev = (await clampedRes.json()).event;
    assert.equal(ev.hp, 1);
    assert.equal(ev.maxHp, 1);
    assert.equal(ev.reward, 0);
    assert.equal(ev.radiusMeters, 10);
    assert.equal(ev.altitude, -10000);
    assert.equal(ev.title.length, 120);

    const zeroRes = await spawn({ lat: 37.8, lng: -122.27, hp: 0, reward: 0, radiusMeters: 0 });
    assert.equal(zeroRes.status, 200);
    const zero = (await zeroRes.json()).event;
    assert.equal(zero.hp, 1, 'zero must clamp to the minimum, not the default');
    assert.equal(zero.reward, 0);
    assert.equal(zero.radiusMeters, 10);

    const secondRes = await spawn({ lat: 37.8, lng: -122.27, hp: 300 });
    const second = (await secondRes.json()).event;
    assert.notEqual(second.id, ev.id, 'spawn ids must be unique within the same millisecond');

    let count = (await (await fetch(`${baseUrl}/api/fleet/events`)).json()).events.length;
    for (let i = 0; i < 30 && count < 12; i += 1) {
      const res = await spawn({ lat: 37.8, lng: -122.27, hp: 100 + i });
      assert.equal(res.status, 200);
      count = (await (await fetch(`${baseUrl}/api/fleet/events`)).json()).events.length;
    }
    assert.ok(count <= 12, `active events should cap at 12, got ${count}`);
  });

  it('ambitions caps the ring, rejects non-string types, and drops extra keys', async () => {
    const postAmbition = async (body) => fetch(`${baseUrl}/api/ambitions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    for (let i = 0; i < 25; i += 1) {
      const res = await postAmbition({ ambition: `AMB${i}` });
      assert.equal(res.status, 200);
    }
    let list = (await (await fetch(`${baseUrl}/api/ambitions`)).json()).ambitions;
    assert.equal(list.length, 20);
    assert.equal(list[0].ambition, 'AMB5');
    assert.equal(list[19].ambition, 'AMB24');

    let lastCount = 0;
    for (let i = 0; i < 125; i += 1) {
      const res = await postAmbition({ ambition: `X${i}` });
      assert.equal(res.status, 200);
      lastCount = (await res.json()).count;
    }
    assert.equal(lastCount, 100, 'internal ambition ring should cap at 100');
    list = (await (await fetch(`${baseUrl}/api/ambitions`)).json()).ambitions;
    assert.equal(list.length, 20);
    assert.equal(list[19].ambition, 'X124');

    const long = await postAmbition({ ambition: 'y'.repeat(5000) });
    assert.equal(long.status, 200);
    assert.equal((await (await fetch(`${baseUrl}/api/gps/lock`)).json()).ambition.length, 120);

    const before = (await (await fetch(`${baseUrl}/api/gps/lock`)).json()).ambition;
    const invalidType = await postAmbition({ ambition: 42 });
    assert.equal(invalidType.status, 400);
    assert.equal((await (await fetch(`${baseUrl}/api/gps/lock`)).json()).ambition, before);

    const invalidWord = await postAmbition({ word1: 5 });
    assert.equal(invalidWord.status, 400);

    const extra = await postAmbition({ ambition: 'EXTRA', extra: 'should not persist' });
    assert.equal(extra.status, 200);
    const afterExtra = (await (await fetch(`${baseUrl}/api/ambitions`)).json()).ambitions.at(-1);
    assert.equal(afterExtra.extra, undefined);
    assert.equal(afterExtra.ambition, 'EXTRA');
  });

  it('HTTP POST routes return structured JSON on malformed bodies without side effects', async () => {
    const routes = [
      '/api/gps/calibrate',
      '/api/ambitions',
      '/api/fleet/sync',
      '/api/fleet/loot',
      '/api/fleet/events/spawn',
      '/api/fleet/events/engage'
    ];
    const boardBefore = await (await fetch(`${baseUrl}/api/leaderboard`)).json();

    for (const route of routes) {
      const res = await fetch(`${baseUrl}${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{bad-json'
      });
      assert.equal(res.status, 400, `${route} should return 400`);
      assert.match(res.headers.get('content-type') || '', /application\/json/);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.ok(typeof data.error === 'string' && data.error.length > 0);
    }

    const boardAfter = await (await fetch(`${baseUrl}/api/leaderboard`)).json();
    assert.deepEqual(boardAfter, boardBefore, 'malformed loot must not mutate the leaderboard');

    const missing = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(missing.status, 404);
    assert.match(missing.headers.get('content-type') || '', /application\/json/);
    assert.equal((await missing.json()).success, false);
  });

  it('WS fleet_chat broadcasts dual attribution keys and enforces the 280-char limit', async () => {
    const a = openSocket();
    const b = openSocket();
    await Promise.all([openSocketWs(a), openSocketWs(b)]);
    await joinSocket(a, 'chat_a', 'Chat A');
    await joinSocket(b, 'chat_b', 'Chat B');

    const incoming = nextMessage(b, (m) => m.type === 'fleet_chat' && m.text === 'hello');
    a.send(JSON.stringify({ type: 'fleet_chat', text: 'hello' }));
    const chat = await incoming;
    assert.equal(chat.playerId, 'chat_a');
    assert.equal(chat.name, 'Chat A');
    assert.equal(chat.fromId, 'chat_a');
    assert.equal(chat.fromName, 'Chat A');

    const long = nextMessage(b, (m) => m.type === 'fleet_chat' && m.text.length === 280);
    a.send(JSON.stringify({ type: 'fleet_chat', text: 'x'.repeat(400) }));
    assert.equal((await long).text.length, 280);

    let whitespaceMessage = false;
    const waiter = new Promise((resolve) => {
      const onMsg = (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'fleet_chat') {
          whitespaceMessage = true;
          b.removeEventListener('message', onMsg);
          resolve();
        }
      };
      b.addEventListener('message', onMsg);
      setTimeout(() => {
        b.removeEventListener('message', onMsg);
        resolve();
      }, 500);
    });
    a.send(JSON.stringify({ type: 'fleet_chat', text: '   ' }));
    await waiter;
    assert.equal(whitespaceMessage, false, 'whitespace-only chat must be dropped');

    const raid = nextMessage(b, (m) => m.type === 'raid_damage');
    a.send(JSON.stringify({ type: 'raid_damage', bossName: 'Kraken', damage: 50 }));
    const raidMsg = await raid;
    assert.equal(raidMsg.playerId, 'chat_a');
    assert.equal(raidMsg.playerName, 'Chat A');
    assert.equal(raidMsg.fromId, 'chat_a');
    assert.equal(raidMsg.fromName, 'Chat A');

    a.close();
    b.close();
  });

  it('WS crew/whisper/duel/territory payloads include client-compatible keys', async () => {
    const a = openSocket();
    const b = openSocket();
    await Promise.all([openSocketWs(a), openSocketWs(b)]);
    await joinSocket(a, 'chat_a', 'Chat A');
    await joinSocket(b, 'chat_b', 'Chat B');

    const crew = nextMessage(b, (m) => m.type === 'crew_invite');
    a.send(JSON.stringify({ type: 'crew_invite', crewName: 'Crew' }));
    const crewMsg = await crew;
    assert.equal(crewMsg.fromPlayerId, 'chat_a');
    assert.equal(crewMsg.fromName, 'Chat A');

    const whisper = nextMessage(b, (m) => m.type === 'fleet_whisper');
    a.send(JSON.stringify({ type: 'fleet_whisper', targetName: 'Chat B', text: 'secret' }));
    const whisperMsg = await whisper;
    assert.equal(whisperMsg.fromPlayerId, 'chat_a');
    assert.equal(whisperMsg.fromName, 'Chat A');
    assert.equal(whisperMsg.text, 'secret');

    const duel = nextMessage(b, (m) => m.type === 'duel_challenge');
    a.send(JSON.stringify({ type: 'duel_challenge', targetName: 'Chat B' }));
    const duelMsg = await duel;
    assert.equal(duelMsg.fromPlayerId, 'chat_a');
    assert.equal(duelMsg.fromName, 'Chat A');

    const territory = nextMessage(b, (m) => m.type === 'territory_capture');
    a.send(JSON.stringify({ type: 'territory_capture', nodeId: 'n1', nodeName: 'Harbor', progress: 40 }));
    const territoryMsg = await territory;
    assert.equal(territoryMsg.playerId, 'chat_a');
    assert.equal(territoryMsg.playerName, 'Chat A');

    a.close();
    b.close();
  });

  it('WS rejects foreign origins but allows localhost origins', async () => {
    const url = `ws://127.0.0.1:${port}/ws/fleet`;

    const bad = new WebSocket(url, { origin: 'https://evil.example' });
    const rejected = await new Promise((resolve) => {
      bad.once('open', () => resolve(false));
      bad.once('error', () => resolve(true));
      setTimeout(() => resolve(false), 2000);
    });
    assert.equal(rejected, true, 'foreign origin should be rejected');
    bad.terminate();

    const good = new WebSocket(url, { origin: 'http://localhost:5173' });
    await openSocketWs(good);
    good.close();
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

describe('GET /api/buildings geography', () => {
  let port;
  let baseUrl;
  let serverProc;

  before(async () => {
    port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    serverProc = spawnTestServer(port);
    await waitForServer(baseUrl);
  });

  after(() => {
    if (serverProc && !serverProc.killed) serverProc.kill();
  });

  it('never serves Oakland skyline for a (0,0) coordinate', async () => {
    const res = await fetch(`${baseUrl}/api/buildings?lat=0&lon=0&radius=600`);
    assert.equal(res.status, 200);
    const data = await res.json();
    const buildings = data.buildings ?? [];
    for (const b of buildings) {
      const nearOakland = Math.abs(b.lat - 37.804456) < 0.02 && Math.abs(b.lon + 122.271356) < 0.02;
      assert.equal(nearOakland, false, `Oakland building leaked for (0,0): ${b.name}`);
      // 600m around (0,0) is roughly within 0.01 degrees of the equator/prime meridian.
      assert.ok(
        Math.abs(b.lat) < 0.01 && Math.abs(b.lon) < 0.01,
        `building outside the requested area: ${b.lat},${b.lon}`
      );
    }
  });

  it('returns buildings near Oakland when asked', async (t) => {
    const res = await fetch(`${baseUrl}/api/buildings?lat=37.804456&lon=-122.271356&radius=600`);
    const data = await res.json();
    if (!data.buildings?.length) return t.skip('Overpass unavailable for this run');
    for (const b of data.buildings) {
      const d = Math.abs(b.lat - 37.804456) + Math.abs(b.lon + 122.271356);
      assert.ok(d < 0.01, `building outside Oakland query: ${b.lat},${b.lon}`);
    }
  });
});
