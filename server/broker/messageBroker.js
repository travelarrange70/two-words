const { EventEmitter } = require('events');
const crypto = require('crypto');
const { createEventEnvelope } = require('../pipeline/eventEnvelope');

let Redis = null;
try {
  Redis = require('ioredis');
} catch (_) {
  Redis = null;
}

class MessageBroker extends EventEmitter {
  constructor(options = {}) {
    super();
    this.redisUrl = options.redisUrl || '';
    this.instanceId = options.instanceId || 'local';
    this.streamKey = options.streamKey || 'tw:pipeline:ingest';
    this.dlqKey = options.dlqKey || 'tw:pipeline:dlq';
    this.broadcastChannel = options.broadcastChannel || 'tw:pipeline:broadcast';
    this.consumerGroup = options.consumerGroup || 'tw-workers';
    this.maxRetries = Number(options.maxRetries ?? 2);

    this.pubClient = null;
    this.subClient = null;
    this.streamClient = null;
    this.redisReady = false;
    this.running = false;

    this.localQueue = [];
    this.localDlq = [];
    this.seenIds = new Map();
    this.streamHandlers = new Map();
    this.broadcastHandlers = new Set();
    this.workerTimer = null;
    this.stats = {
      published: 0,
      processed: 0,
      retried: 0,
      dlq: 0,
      broadcasted: 0,
      deduplicated: 0,
    };
  }

  async init() {
    this.running = true;
    if (!this.redisUrl || !Redis) {
      return { mode: 'in-process-buffered', redis: false };
    }

    try {
      const opts = {
        maxRetriesPerRequest: 2,
        lazyConnect: true,
        connectTimeout: 2500,
      };
      this.pubClient = new Redis(this.redisUrl, opts);
      this.subClient = new Redis(this.redisUrl, opts);
      this.streamClient = new Redis(this.redisUrl, opts);

      await Promise.all([
        this.pubClient.connect(),
        this.subClient.connect(),
        this.streamClient.connect(),
      ]);

      await this.streamClient
        .xgroup('CREATE', this.streamKey, this.consumerGroup, '0', 'MKSTREAM')
        .catch((err) => {
          if (!String(err.message).includes('BUSYGROUP')) throw err;
        });

      await this.subClient.subscribe(this.broadcastChannel);
      this.subClient.on('message', (channel, raw) => {
        if (channel !== this.broadcastChannel) return;
        try {
          const envelope = JSON.parse(raw);
          for (const handler of this.broadcastHandlers) {
            handler(envelope);
          }
        } catch (err) {
          console.warn('[MessageBroker] Bad broadcast message:', err.message);
        }
      });

      this.redisReady = true;
      this._startRedisStreamLoop();
      return { mode: 'redis-streams+pubsub', redis: true };
    } catch (err) {
      console.warn('[MessageBroker] Redis unavailable, using buffered in-process broker:', err.message);
      await this._closeRedisClients();
      this.redisReady = false;
      return { mode: 'in-process-buffered', redis: false };
    }
  }

  registerProcessor(stageType, handler) {
    this.streamHandlers.set(stageType, handler);
  }

  onBroadcast(handler) {
    this.broadcastHandlers.add(handler);
    return () => this.broadcastHandlers.delete(handler);
  }

  _isDuplicate(eventId) {
    const now = Date.now();
    if (this.seenIds.size > 4000) {
      for (const [id, ts] of this.seenIds.entries()) {
        if (now - ts > 60_000) this.seenIds.delete(id);
      }
    }
    if (this.seenIds.has(eventId)) return true;
    this.seenIds.set(eventId, now);
    return false;
  }

  async publish(stageType, payload, meta = {}) {
    const eventId =
      meta.eventId ||
      `evt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    if (this._isDuplicate(eventId)) {
      this.stats.deduplicated += 1;
      return { eventId, deduplicated: true };
    }

    const envelope = createEventEnvelope({
      eventId,
      stageType,
      payload,
      meta: {
        ...meta,
        instanceId: this.instanceId,
        publishedAt: Date.now(),
      },
      instanceId: this.instanceId,
      attempts: 0,
    });
    this.stats.published += 1;

    if (this.redisReady && this.pubClient) {
      try {
        await this.pubClient.xadd(
          this.streamKey,
          'MAXLEN',
          '~',
          '5000',
          '*',
          'envelope',
          JSON.stringify(envelope)
        );
        return { eventId, queued: 'redis-stream' };
      } catch (err) {
        console.warn('[MessageBroker] Redis XADD failed, falling back to local buffer:', err.message);
      }
    }

    this.localQueue.push(envelope);
    setImmediate(() => {
      void this._drainLocalQueue();
    });
    return { eventId, queued: 'in-process' };
  }

  async publishImmediateAndBroadcast(broadcastMessage) {
    this.stats.broadcasted += 1;
    const envelope = {
      originInstance: this.instanceId,
      ts: Date.now(),
      message: broadcastMessage,
    };
    if (this.redisReady && this.pubClient) {
      try {
        await this.pubClient.publish(this.broadcastChannel, JSON.stringify(envelope));
        return;
      } catch (err) {
        console.warn('[MessageBroker] Redis PUBLISH failed, delivering locally:', err.message);
      }
    }
    for (const handler of this.broadcastHandlers) {
      try {
        handler(envelope);
      } catch (err) {
        console.warn('[MessageBroker] Local broadcast handler error:', err.message);
      }
    }
  }

  async _executeEnvelope(envelope) {
    const handler = this.streamHandlers.get(envelope.stageType);
    if (!handler) {
      await this._sendToDlq(envelope, `No processor registered for stageType=${envelope.stageType}`);
      return;
    }
    try {
      await handler(envelope.payload, envelope.meta, envelope);
      this.stats.processed += 1;
    } catch (err) {
      envelope.attempts = (envelope.attempts || 0) + 1;
      if (envelope.attempts <= this.maxRetries) {
        this.stats.retried += 1;
        const backoffMs = Math.min(2000, 100 * Math.pow(2, envelope.attempts));
        setTimeout(() => {
          this.localQueue.push(envelope);
          void this._drainLocalQueue();
        }, backoffMs);
      } else {
        await this._sendToDlq(envelope, err?.message || 'Processing failed');
      }
    }
  }

  async _drainLocalQueue() {
    if (!this.running || this.drainingLocal) return;
    this.drainingLocal = true;
    try {
      while (this.localQueue.length > 0 && this.running) {
        const envelope = this.localQueue.shift();
        if (envelope) {
          await this._executeEnvelope(envelope);
        }
      }
    } finally {
      this.drainingLocal = false;
    }
  }

  _startRedisStreamLoop() {
    const poll = async () => {
      if (!this.running || !this.redisReady || !this.streamClient) return;
      try {
        const streams = await this.streamClient.xreadgroup(
          'GROUP',
          this.consumerGroup,
          this.instanceId,
          'COUNT',
          '32',
          'BLOCK',
          '1000',
          'STREAMS',
          this.streamKey,
          '>'
        );
        if (Array.isArray(streams)) {
          for (const [, entries] of streams) {
            for (const [entryId, fields] of entries) {
              let raw = null;
              for (let i = 0; i < fields.length; i += 2) {
                if (fields[i] === 'envelope') raw = fields[i + 1];
              }
              if (raw) {
                try {
                  const envelope = JSON.parse(raw);
                  await this._executeEnvelope(envelope);
                } catch (err) {
                  await this._sendToDlq({ eventId: entryId, stageType: 'parse', payload: raw }, err.message);
                }
              }
              await this.streamClient.xack(this.streamKey, this.consumerGroup, entryId).catch(() => {});
            }
          }
        }
      } catch (err) {
        if (this.running) {
          console.warn('[MessageBroker] Stream loop warning:', err.message);
          await new Promise((r) => setTimeout(r, 500));
        }
      }
      if (this.running && this.redisReady) {
        this.workerTimer = setImmediate(poll);
      }
    };
    this.workerTimer = setImmediate(poll);
  }

  async _sendToDlq(envelope, errorMessage) {
    this.stats.dlq += 1;
    const dlqRecord = {
      eventId: envelope.eventId || `dlq_${Date.now()}`,
      stage: envelope.stageType || 'unknown',
      payload: envelope.payload,
      error: errorMessage,
      attempts: envelope.attempts || 1,
      failedAt: new Date().toISOString(),
    };
    this.localDlq.push(dlqRecord);
    if (this.localDlq.length > 200) this.localDlq.shift();
    this.emit('dlq', dlqRecord);

    if (this.redisReady && this.pubClient) {
      await this.pubClient
        .xadd(this.dlqKey, 'MAXLEN', '~', '1000', '*', 'record', JSON.stringify(dlqRecord))
        .catch(() => {});
    }
  }

  getMetrics() {
    return {
      mode: this.redisReady ? 'redis-streams+pubsub' : 'in-process-buffered',
      redisConnected: this.redisReady,
      pendingLocalQueue: this.localQueue.length,
      dlqBufferLength: this.localDlq.length,
      ...this.stats,
    };
  }

  async _closeRedisClients() {
    const clients = [this.pubClient, this.subClient, this.streamClient].filter(Boolean);
    this.pubClient = null;
    this.subClient = null;
    this.streamClient = null;
    await Promise.all(clients.map((c) => c.quit().catch(() => c.disconnect())));
  }

  async close() {
    this.running = false;
    if (this.workerTimer) {
      clearImmediate(this.workerTimer);
      this.workerTimer = null;
    }
    await this._closeRedisClients();
    this.redisReady = false;
  }
}

module.exports = {
  MessageBroker,
};
