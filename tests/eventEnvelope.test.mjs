import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

describe('event envelope on the broker', () => {
  it('publishes schema-conformant envelopes with correlation and producer metadata', () => {
    // Run under plain node: the test loader's resolver rewrites zod's internal
    // .cjs requires, so the broker is exercised in a child process instead.
    const script = `
      const { MessageBroker } = require('./server/broker/messageBroker.js');
      (async () => {
        const broker = new MessageBroker({ instanceId: 'envelope-test' });
        const { eventId } = await broker.publish('fleet.loot', { playerId: 'p3', valueDoubloons: 10 }, { correlationId: 'corr-123' });
        const envelope = broker.localQueue.find((e) => e.eventId === eventId);
        if (!envelope) throw new Error('envelope not queued');
        process.stdout.write(JSON.stringify(envelope));
      })().catch((err) => { console.error(err); process.exit(1); });
    `;
    const envelope = JSON.parse(execFileSync(process.execPath, ['-e', script], { cwd: projectRoot, encoding: 'utf8' }));

    assert.equal(envelope.schemaVersion, 1);
    assert.equal(envelope.eventType, 'fleet.loot');
    assert.equal(envelope.stageType, 'fleet.loot');
    assert.equal(envelope.producer, 'envelope-test');
    assert.equal(envelope.correlationId, 'corr-123');
    assert.ok(!Number.isNaN(Date.parse(envelope.occurredAt)), 'occurredAt is ISO-8601');
    assert.equal(envelope.attempts, 0);
    assert.deepEqual(envelope.payload, { playerId: 'p3', valueDoubloons: 10 });
  });
});