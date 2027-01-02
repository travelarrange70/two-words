const { z } = require('zod');

const eventEnvelopeSchema = z.object({
  schemaVersion: z.literal(1),
  eventId: z.string().min(1).max(200),
  eventType: z.string().min(1).max(120),
  stageType: z.string().min(1).max(120),
  occurredAt: z.string().datetime(),
  producer: z.string().min(1).max(120),
  correlationId: z.string().min(1).max(200),
  payload: z.unknown(),
  meta: z.record(z.string(), z.unknown()),
  attempts: z.number().int().nonnegative(),
});

function createEventEnvelope({ eventId, stageType, payload, meta = {}, instanceId = 'local', attempts = 0 }) {
  return eventEnvelopeSchema.parse({
    schemaVersion: 1,
    eventId,
    eventType: stageType,
    stageType,
    occurredAt: new Date(meta.publishedAt || Date.now()).toISOString(),
    producer: instanceId,
    correlationId: String(meta.correlationId || meta.traceId || eventId),
    payload,
    meta: { ...meta, instanceId },
    attempts,
  });
}

module.exports = { eventEnvelopeSchema, createEventEnvelope };
