const { validateStagePayload } = require('./schemas');

/**
 * Explicit 4-stage pipeline:
 * 1. Connection/Entry -> 2. Ingestion (validate + dedup) -> 3. Processing (broker worker) -> 4. Broadcast (WS fanout)
 */
class EventPipeline {
  constructor({ broker, persistence, presenceCache }) {
    this.broker = broker;
    this.persistence = persistence;
    this.presenceCache = presenceCache;
    this.wsBroadcastFn = null;

    this.broker.on('dlq', (record) => {
      this.persistence?.recordDeadLetter(record).catch(() => {});
    });

    this.broker.onBroadcast((envelope) => {
      if (this.wsBroadcastFn && envelope?.message) {
        this.wsBroadcastFn(envelope.message, envelope.message._excludeId || null);
      }
    });
  }

  attachBroadcastSink(fn) {
    this.wsBroadcastFn = fn;
  }

  registerProcessor(stageType, processorFn) {
    this.broker.registerProcessor(stageType, async (payload, meta, envelope) => {
      const result = await processorFn(payload, meta, envelope);
      if (result && result.broadcast) {
        await this.broker.publishImmediateAndBroadcast(result.broadcast);
      }
      if (result && Array.isArray(result.broadcasts)) {
        for (const msg of result.broadcasts) {
          await this.broker.publishImmediateAndBroadcast(msg);
        }
      }
      return result;
    });
  }

  async ingest(stageType, rawPayload, meta = {}) {
    const validated = validateStagePayload(stageType, rawPayload);
    if (!validated.ok) {
      await this.broker._sendToDlq(
        { eventId: meta.eventId, stageType, payload: rawPayload, attempts: 1 },
        `Validation failed: ${validated.error}`
      );
      return { accepted: false, error: validated.error };
    }
    const pub = await this.broker.publish(stageType, validated.data, meta);
    return { accepted: true, ...pub, data: validated.data };
  }

  async broadcast(message, excludeId = null) {
    const payload = excludeId ? { ...message, _excludeId: excludeId } : message;
    await this.broker.publishImmediateAndBroadcast(payload);
  }

  getMetrics() {
    return {
      broker: this.broker.getMetrics(),
      persistence: this.persistence?.getStatus() || null,
      presenceCache: this.presenceCache?.getStatus() || null,
    };
  }
}

module.exports = {
  EventPipeline,
};
