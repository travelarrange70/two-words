let Redis = null;
try {
  Redis = require('ioredis');
} catch (_) {
  Redis = null;
}

class PresenceCache {
  constructor(options = {}) {
    this.redisUrl = options.redisUrl || '';
    this.instanceId = options.instanceId || 'node-local';
    this.client = null;
    this.redisReady = false;
    this.localPresence = new Map();
    this.localCache = new Map();
  }

  async init() {
    if (!this.redisUrl || !Redis) {
      return { mode: 'memory', redis: false };
    }
    try {
      this.client = new Redis(this.redisUrl, {
        maxRetriesPerRequest: 2,
        enableReadyCheck: true,
        lazyConnect: true,
        connectTimeout: 2500,
      });
      this.client.on('error', (err) => {
        if (this.redisReady) {
          console.warn('[PresenceCache] Redis warning:', err.message);
        }
      });
      await this.client.connect();
      await this.client.ping();
      this.redisReady = true;
      return { mode: 'redis', redis: true };
    } catch (err) {
      console.warn('[PresenceCache] Redis unavailable, using in-memory TTL store:', err.message);
      if (this.client) {
        this.client.disconnect();
        this.client = null;
      }
      this.redisReady = false;
      return { mode: 'memory', redis: false };
    }
  }

  async setPlayerPresence(playerId, data, ttlSeconds = 90) {
    const record = {
      ...data,
      playerId,
      instanceId: this.instanceId,
      updatedAt: Date.now(),
    };
    this.localPresence.set(playerId, { record, expiresAt: Date.now() + ttlSeconds * 1000 });
    if (this.redisReady && this.client) {
      try {
        await this.client.set(`tw:presence:${playerId}`, JSON.stringify(record), 'EX', ttlSeconds);
        await this.client.sadd('tw:presence:online', playerId);
      } catch (_) {}
    }
    return record;
  }

  async removePlayerPresence(playerId) {
    this.localPresence.delete(playerId);
    if (this.redisReady && this.client) {
      try {
        await this.client.del(`tw:presence:${playerId}`);
        await this.client.srem('tw:presence:online', playerId);
      } catch (_) {}
    }
  }

  async listOnlinePresence() {
    if (this.redisReady && this.client) {
      try {
        const ids = await this.client.smembers('tw:presence:online');
        if (ids.length === 0) return [];
        const keys = ids.map((id) => `tw:presence:${id}`);
        const values = await this.client.mget(keys);
        const online = [];
        const stale = [];
        values.forEach((raw, idx) => {
          if (!raw) {
            stale.push(ids[idx]);
          } else {
            try {
              online.push(JSON.parse(raw));
            } catch (_) {
              stale.push(ids[idx]);
            }
          }
        });
        if (stale.length > 0) {
          await this.client.srem('tw:presence:online', ...stale);
        }
        return online;
      } catch (_) {}
    }

    const now = Date.now();
    const result = [];
    for (const [id, entry] of this.localPresence.entries()) {
      if (entry.expiresAt <= now) {
        this.localPresence.delete(id);
      } else {
        result.push(entry.record);
      }
    }
    return result;
  }

  async getCachedJson(key) {
    if (this.redisReady && this.client) {
      try {
        const raw = await this.client.get(`tw:cache:${key}`);
        if (raw) return JSON.parse(raw);
      } catch (_) {}
    }
    const entry = this.localCache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.localCache.delete(key);
      return null;
    }
    return entry.value;
  }

  async setCachedJson(key, value, ttlSeconds = 300) {
    if (this.localCache.size > 200) {
      const oldestKey = this.localCache.keys().next().value;
      if (oldestKey) this.localCache.delete(oldestKey);
    }
    this.localCache.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    if (this.redisReady && this.client) {
      try {
        await this.client.set(`tw:cache:${key}`, JSON.stringify(value), 'EX', ttlSeconds);
      } catch (_) {}
    }
  }

  getStatus() {
    return {
      mode: this.redisReady ? 'redis' : 'memory',
      redisConnected: this.redisReady,
      cachedKeys: this.localCache.size,
      localPresenceCount: this.localPresence.size,
    };
  }

  async close() {
    if (this.client) {
      await this.client.quit().catch(() => {});
      this.client = null;
      this.redisReady = false;
    }
  }
}

module.exports = {
  PresenceCache,
};
