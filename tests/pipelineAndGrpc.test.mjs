import fs from 'node:fs';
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

function spawnDrained(cmd, args, env) {
  const proc = spawn(cmd, args, { cwd: projectRoot, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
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
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server did not become ready within ${timeoutMs}ms`);
}

function nextMessage(ws, predicate, timeoutMs = 3000) {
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

describe('Unified Pipeline, Broker Broadcasts, MMO Replication & Health', () => {
  let port;
  let baseUrl;
  let serverProc;

  before(async () => {
    port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    serverProc = spawnDrained(process.execPath, [path.join(projectRoot, 'server', 'server.js')], {
      PORT: String(port), DISABLE_HTTPS: '1', NODE_ENV: 'test',
    });
    await waitForServer(baseUrl);
  });

  after(() => {
    if (serverProc && !serverProc.killed) serverProc.kill();
  });

  it('GET /api/health and /api/pipeline/metrics report active infrastructure', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.ok(health.pipeline?.broker?.mode);

    const metricsRes = await fetch(`${baseUrl}/api/pipeline/metrics`);
    assert.equal(metricsRes.status, 200);
    const metrics = await metricsRes.json();
    assert.equal(metrics.success, true);
    assert.ok(metrics.broker);
    assert.ok(metrics.persistence);
    assert.ok(metrics.presenceCache);
  });

  it('GET /api/activities/local uses algorithmic engine when Python gRPC is offline', async () => {
    const res = await fetch(`${baseUrl}/api/activities/local?word_a=crimson&word_b=tide&lat=37.8044&lng=-122.2713`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(Array.isArray(data.activities) && data.activities.length >= 2);
    assert.ok(String(data.source).length > 0);
  });

  it('REST mutations route through pipeline and broadcast over WS, and player_left fires on disconnect', async () => {
    const a = new WebSocket(`ws://127.0.0.1:${port}/ws/fleet`);
    const b = new WebSocket(`ws://127.0.0.1:${port}/ws/fleet`);
    await Promise.all([
      new Promise((resolve, reject) => { a.once('open', resolve); a.once('error', reject); }),
      new Promise((resolve, reject) => { b.once('open', resolve); b.once('error', reject); }),
    ]);

    a.send(JSON.stringify({ type: 'join', playerId: 'pipe_a', name: 'Pipe A', lat: 37.8, lng: -122.27 }));
    b.send(JSON.stringify({ type: 'join', playerId: 'pipe_b', name: 'Pipe B', lat: 37.8, lng: -122.27 }));
    await new Promise((r) => setTimeout(r, 150));

    // App-level ping/pong
    const pongPromise = nextMessage(a, (m) => m.type === 'pong');
    a.send(JSON.stringify({ type: 'ping' }));
    const pong = await pongPromise;
    assert.equal(pong.type, 'pong');

    // MMO replication packet
    const mmoPromise = nextMessage(b, (m) => m.type === 'mmo_event' && m.playerId === 'pipe_a');
    a.send(JSON.stringify({
      type: 'mmo_packet',
      packetType: 'interact',
      zoneId: 'submerged_city',
      timestamp: Date.now(),
      payload: { targetId: 'shrine_1', name: 'Coral Shrine' },
    }));
    const mmo = await mmoPromise;
    assert.equal(mmo.zoneId, 'submerged_city');
    assert.equal(mmo.payload.name, 'Coral Shrine');

    // REST fleet/message -> broker -> WS broadcast
    const msgPromise = nextMessage(b, (m) => m.type === 'fleet_message' && m.message?.text === 'Ahoy pipeline');
    const msgRes = await fetch(`${baseUrl}/api/fleet/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderId: 'pipe_a', senderName: 'Pipe A', text: 'Ahoy pipeline' }),
    });
    assert.equal(msgRes.status, 200);
    await msgPromise;

    // REST ambition -> broker -> WS broadcast
    const ambPromise = nextMessage(b, (m) => m.type === 'ambition_updated' && m.ambition === 'HARBOR GOLD');
    const ambRes = await fetch(`${baseUrl}/api/ambitions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ambition: 'HARBOR GOLD' }),
    });
    assert.equal(ambRes.status, 200);
    await ambPromise;

    // Disconnect client A -> client B must receive player_left
    const leftPromise = nextMessage(b, (m) => m.type === 'player_left' && m.playerId === 'pipe_a');
    a.close();
    const left = await leftPromise;
    assert.equal(left.playerId, 'pipe_a');

    b.close();
  });
});

describe('Node <-> Python gRPC Integration', () => {
  let grpcPort;
  let httpPort;
  let pyProc;
  let nodeProc;
  let pyAvailable = false;

  before(async () => {
    grpcPort = await getFreePort();
    httpPort = await getFreePort();
    const winPy312 = 'C:\\Users\\x\\AppData\\Local\\Programs\\Python\\Python312\\python.exe';
    const pyExe = process.env.PYTHON_BIN || (fs.existsSync(winPy312) ? winPy312 : 'python3');

    pyProc = spawnDrained(pyExe, ['-m', 'activity_engine.grpc_server'], {
      GRPC_HOST: '127.0.0.1', GRPC_PORT: String(grpcPort),
    });

    // Wait until Python gRPC port accepts TCP connections (allows embedding warmup)
    // The Python pipeline warms its local embedding model before it listens; under a
    // parallel test run that can take longer than the default readiness window.
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      try {
        await new Promise((resolve, reject) => {
          const sock = net.connect(grpcPort, '127.0.0.1', () => {
            sock.end();
            resolve();
          });
          sock.on('error', reject);
        });
        pyAvailable = true;
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 150));
      }
    }

    nodeProc = spawnDrained(process.execPath, [path.join(projectRoot, 'server', 'pirateServer.js')], {
        ...process.env,
        PORT: String(httpPort),
        PY_GRPC_TARGET: `127.0.0.1:${grpcPort}`,
        PY_GRPC_TIMEOUT_MS: '30000',
        NODE_ENV: 'test',
      });
    // The Python pipeline warms its local embedding model before it listens; under a
    // parallel test run that can take longer than the default readiness window.
    await waitForServer(`http://127.0.0.1:${httpPort}`, 30000);
  });

  after(() => {
    if (nodeProc && !nodeProc.killed) nodeProc.kill();
    if (pyProc && !pyProc.killed) pyProc.kill();
  });

  it('Node /api/activities/local resolves via live Python gRPC TwoWordsPipelineService', async (t) => {
    if (!pyAvailable) return t.skip('Python gRPC environment unavailable');
    const res = await fetch(
      `http://127.0.0.1:${httpPort}/api/activities/local?word_a=coffee&word_b=park&lat=37.8044&lng=-122.2713`
    );
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.match(String(data.source), /^grpc:/);
    assert.ok(Array.isArray(data.activities) && data.activities.length >= 1);
  });
});
