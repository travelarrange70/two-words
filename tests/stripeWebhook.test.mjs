import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const WEBHOOK_SECRET='***';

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
    env: {
      ...process.env,
      PORT: String(port),
      DISABLE_HTTPS: '1',
      NODE_ENV: 'test',
      DATABASE_URL: '',
      REDIS_URL: '',
      STRIPE_SECRET_KEY: '***',
      STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  const drain = (chunk) => {
    output = (output + chunk).slice(-16384);
  };
  proc.stdout.on('data', drain);
  proc.stderr.on('data', drain);
  proc.getOutput = () => output;
  return proc;
}

async function waitForServer(baseUrl, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/leaderboard`);
      if (res.ok) return;
    } catch {
      // Not ready yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('unified server did not become ready');
}

function sign(payload, ts = Math.floor(Date.now() / 1000)) {
  const v1 = crypto.createHmac('sha256', WEBHOOK_SECRET).update(`${ts}.${payload}`).digest('hex');
  return `t=${ts},v1=${v1}`;
}

function makeCheckoutEvent({
  id,
  orderRef,
  itemId = 'doubloons_500',
  playerId = 'p3',
  paymentStatus = 'paid',
  eventId,
}) {
  return {
    id: eventId || `evt_${id}`,
    object: 'event',
    type: 'checkout.session.completed',
    data: {
      object: {
        id,
        object: 'checkout.session',
        payment_status: paymentStatus,
        metadata: { orderRef, itemId, playerId },
      },
    },
  };
}

async function postWebhook(baseUrl, event, signature) {
  const payload = JSON.stringify(event);
  const res = await fetch(`${baseUrl}/api/webhooks/stripe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'stripe-signature': signature || sign(payload),
    },
    body: payload,
  });
  return { status: res.status, body: await res.json() };
}

async function getP3Doubloons(baseUrl) {
  const res = await fetch(`${baseUrl}/api/leaderboard`);
  const { leaderboard } = await res.json();
  const p3 = leaderboard.find((p) => p.id === 'p3');
  return p3 ? p3.doubloons : null;
}

describe('Stripe webhook wiring', () => {
  let serverProc;
  let baseUrl;
  let creditedTotal;

  before(async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    serverProc = spawnTestServer(port);
    await waitForServer(baseUrl);
    creditedTotal = await getP3Doubloons(baseUrl);
  });

  after(() => {
    if (serverProc && !serverProc.killed) serverProc.kill();
  });

  it('credits a paid checkout once and dedupes retries and same-order re-deliveries', async () => {
    const event = makeCheckoutEvent({ id: 'cs_test_1', orderRef: 'order_test_1' });

    const first = await postWebhook(baseUrl, event);
    assert.equal(first.status, 200);
    assert.equal(first.body.received, true);
    assert.equal(first.body.processed, true);
    assert.equal(first.body.duplicate, false);
    assert.equal(first.body.doubloonsAwarded, 500);
    assert.equal(await getP3Doubloons(baseUrl), creditedTotal + 500);

    // Same event redelivered (Stripe retry) must not award twice.
    const replay = await postWebhook(baseUrl, event);
    assert.equal(replay.status, 200);
    assert.equal(replay.body.duplicate, true);
    assert.equal(replay.body.doubloonsAwarded, 0);
    assert.equal(await getP3Doubloons(baseUrl), creditedTotal + 500);

    // Different event id but the same order ref must also dedupe.
    const retry = await postWebhook(baseUrl, makeCheckoutEvent({ id: 'cs_test_2', orderRef: 'order_test_1' }));
    assert.equal(retry.status, 200);
    assert.equal(retry.body.duplicate, true);
    assert.equal(await getP3Doubloons(baseUrl), creditedTotal + 500);

    creditedTotal += 500;
  });

  it('rejects a request with an invalid signature', async () => {
    const payload = JSON.stringify(makeCheckoutEvent({ id: 'cs_bad_sig', orderRef: 'order_bad_sig' }));
    const res = await fetch(`${baseUrl}/api/webhooks/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': 't=0,v0=00'.repeat(1) },
      body: payload,
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.received, false);
    assert.match(body.error, /Signature verification failed/);
  });

  it('ignores an unpaid checkout without crediting', async () => {
    const before = await getP3Doubloons(baseUrl);
    const res = await postWebhook(
      baseUrl,
      makeCheckoutEvent({ id: 'cs_unpaid', orderRef: 'order_unpaid', paymentStatus: 'unpaid' })
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.ignored, true);
    assert.equal(res.body.reason, 'payment_not_paid');
    assert.equal(await getP3Doubloons(baseUrl), before);
  });
});

