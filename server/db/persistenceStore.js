const fs = require('fs');
const path = require('path');

let Pool = null;
try {
  ({ Pool } = require('pg'));
} catch (_) {
  Pool = null;
}

const DEFAULT_LEADERBOARD = [
  { id: 'p1', name: 'Blackbeard Sam', faction: 'Black Flag Corsairs', doubloons: 4250, ship: 'Queen Anne Revenge', wins: 34 },
  { id: 'p2', name: 'Anne Bonny Jr', faction: 'Kraken Syndicate', doubloons: 3890, ship: 'Crimson Cutter', wins: 29 },
  { id: 'p3', name: 'Captain Dread (You)', faction: 'Black Flag Corsairs', doubloons: 150, ship: 'The Sea Sparrow', wins: 1 },
  { id: 'p4', name: "Cap'n Dave", faction: 'Royal Armada', doubloons: 2100, ship: 'Ghost Galleon', wins: 18 },
  { id: 'p5', name: 'Calico Jack', faction: 'Rogue Skiffs', doubloons: 1450, ship: 'Kingston Raider', wins: 11 },
];

class PersistenceStore {
  constructor(options = {}) {
    this.databaseUrl = options.databaseUrl || '';
    this.savesDir = options.savesDir || path.join(__dirname, '..', 'saves');
    this.legacySavePath = options.legacySavePath || path.join(__dirname, '..', 'player_save.json');
    this.pool = null;
    this.pgReady = false;
    this.leaderboard = DEFAULT_LEADERBOARD.map((row) => ({ ...row }));
    this.dlqEntries = [];
    this.processedStripeOrders = new Set();
  }

  async init() {
    if (!this.databaseUrl || !Pool) {
      return { mode: 'file+memory', postgres: false };
    }

    try {
      this.pool = new Pool({
        connectionString: this.databaseUrl,
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 3000,
      });
      const schemaSql = fs.readFileSync(path.join(__dirname, 'postgresSchema.sql'), 'utf8');
      await this.pool.query(schemaSql);
      await this._seedLeaderboardIfEmpty();
      this.pgReady = true;
      return { mode: 'postgres', postgres: true };
    } catch (err) {
      console.warn('[PersistenceStore] PostgreSQL unavailable, using atomic file/memory store:', err.message);
      if (this.pool) {
        await this.pool.end().catch(() => {});
        this.pool = null;
      }
      this.pgReady = false;
      return { mode: 'file+memory', postgres: false };
    }
  }

  async _seedLeaderboardIfEmpty() {
    if (!this.pool) return;
    const { rows } = await this.pool.query('SELECT COUNT(*)::int AS cnt FROM leaderboard');
    if ((rows[0]?.cnt || 0) === 0) {
      for (const row of DEFAULT_LEADERBOARD) {
        await this.pool.query(
          `INSERT INTO leaderboard (id, name, faction, doubloons, ship, wins)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO NOTHING`,
          [row.id, row.name, row.faction, row.doubloons, row.ship, row.wins]
        );
      }
    } else {
      const synced = await this.pool.query(
        'SELECT id, name, faction, doubloons, ship, wins FROM leaderboard ORDER BY doubloons DESC'
      );
      if (synced.rows.length > 0) {
        this.leaderboard = synced.rows.map((r) => ({ ...r }));
      }
    }
  }

  getLeaderboardSync() {
    this.leaderboard.sort((a, b) => b.doubloons - a.doubloons);
    return this.leaderboard;
  }

  findLeaderboardEntry(playerId) {
    return this.leaderboard.find((p) => p.id === playerId) || null;
  }

  async creditPlayer(playerId, doubloonDelta, winDelta = 0) {
    const entry = this.findLeaderboardEntry(playerId);
    if (entry) {
      entry.doubloons = Math.max(0, entry.doubloons + doubloonDelta);
      entry.wins += winDelta;
    }
    if (this.pgReady && this.pool) {
      try {
        await this.pool.query(
          `UPDATE leaderboard
             SET doubloons = GREATEST(0, doubloons + $2),
                 wins = wins + $3,
                 updated_at = NOW()
           WHERE id = $1`,
          [playerId, doubloonDelta, winDelta]
        );
      } catch (err) {
        console.warn('[PersistenceStore] PG creditPlayer failed:', err.message);
      }
    }
    return entry;
  }

  /**
   * Idempotently credits a Stripe purchase. The order reference is the idempotency
   * key, so a webhook retry or a confirm-order call racing the webhook returns
   * duplicate=true instead of awarding twice. In PostgreSQL the order row and the
   * leaderboard update commit together; in the file+memory fallback an in-memory
   * set plays that role (lost on restart, which only affects un-persisted mode).
   */
  async creditStripeOrder(orderRef, playerId, itemId, doubloons) {
    const ref = String(orderRef || '').slice(0, 200);
    const player = String(playerId || '').slice(0, 64);
    const item = String(itemId || '').slice(0, 64);
    const amount = Math.max(0, Math.floor(Number(doubloons) || 0));

    if (!ref || !player) {
      const error = new Error('Stripe order is missing an order reference or player');
      error.statusCode = 400;
      throw error;
    }

    if (this.pgReady && this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const claim = await client.query(
          `INSERT INTO stripe_orders (order_ref, player_id, item_id, doubloons_awarded, status)
           VALUES ($1, $2, $3, $4, 'awarded')
           ON CONFLICT (order_ref) DO NOTHING
           RETURNING order_ref`,
          [ref, player, item, amount]
        );
        if (claim.rows.length === 0) {
          await client.query('ROLLBACK');
          return { duplicate: true, doubloonsAwarded: 0, orderRef: ref };
        }

        const updated = await client.query(
          'UPDATE leaderboard SET doubloons = GREATEST(0, doubloons + $2), updated_at = NOW() WHERE id = $1',
          [player, amount]
        );
        if (updated.rowCount === 0) {
          // Unknown player: seed a minimal row so the purchase still lands.
          await client.query(
            `INSERT INTO leaderboard (id, name, doubloons)
             VALUES ($1, $2, $3)
             ON CONFLICT (id) DO UPDATE
               SET doubloons = GREATEST(0, leaderboard.doubloons + EXCLUDED.doubloons),
                   updated_at = NOW()`,
            [player, player, amount]
          );
        }

        const entry = this.findLeaderboardEntry(player);
        if (entry) entry.doubloons = Math.max(0, entry.doubloons + amount);
        else this.leaderboard.push({ id: player, name: player, faction: 'Black Flag Corsairs', doubloons: amount, ship: 'The Sea Sparrow', wins: 0 });

        await client.query('COMMIT');
        return { duplicate: false, doubloonsAwarded: amount, orderRef: ref };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }

    if (this.processedStripeOrders.has(ref)) {
      return { duplicate: true, doubloonsAwarded: 0, orderRef: ref };
    }
    let entry = this.findLeaderboardEntry(player);
    if (!entry) {
      entry = { id: player, name: player, faction: 'Black Flag Corsairs', doubloons: 0, ship: 'The Sea Sparrow', wins: 0 };
      this.leaderboard.push(entry);
    }
    entry.doubloons = Math.max(0, entry.doubloons + amount);
    this.processedStripeOrders.add(ref);
    return { duplicate: false, doubloonsAwarded: amount, orderRef: ref };
  }

  async upsertPlayerSave(playerId, playerData) {
    const safeId = String(playerId || 'p3').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const existing = this.findLeaderboardEntry(playerId);
    if (existing) {
      if (Number.isFinite(Number(playerData.doubloons))) {
        existing.doubloons = Math.max(0, Number(playerData.doubloons));
      }
      if (playerData.activeShip && playerData.activeShip.name) {
        existing.ship = String(playerData.activeShip.name).slice(0, 64);
      }
    }

    const record = { ...playerData, playerId, savedAt: Date.now() };
    fs.mkdirSync(this.savesDir, { recursive: true });
    const targetPath = path.join(this.savesDir, `${safeId}.json`);
    const tmpPath = `${targetPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2));
    fs.renameSync(tmpPath, targetPath);

    if (this.pgReady && this.pool) {
      await this.pool.query(
        `INSERT INTO player_saves (player_id, payload, saved_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (player_id) DO UPDATE SET payload = EXCLUDED.payload, saved_at = NOW()`,
        [playerId, JSON.stringify(record)]
      );
      if (existing) {
        await this.pool.query(
          `UPDATE leaderboard SET doubloons = $2, ship = $3, updated_at = NOW() WHERE id = $1`,
          [playerId, existing.doubloons, existing.ship]
        );
      }
    }
    return record;
  }

  async loadPlayerSave(playerId) {
    if (this.pgReady && this.pool) {
      try {
        const { rows } = await this.pool.query(
          'SELECT payload FROM player_saves WHERE player_id = $1',
          [playerId]
        );
        if (rows[0]?.payload) return rows[0].payload;
      } catch (err) {
        console.warn('[PersistenceStore] PG loadPlayerSave failed:', err.message);
      }
    }

    const safeId = String(playerId || 'p3').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const targetPath = path.join(this.savesDir, `${safeId}.json`);
    const fallbackPath = fs.existsSync(targetPath) ? targetPath : this.legacySavePath;
    if (!fs.existsSync(fallbackPath)) return null;
    return JSON.parse(fs.readFileSync(fallbackPath, 'utf8'));
  }

  async persistAmbition(entry) {
    if (this.pgReady && this.pool) {
      this.pool
        .query('INSERT INTO ambitions (word1, word2, ambition) VALUES ($1, $2, $3)', [
          entry.word1 || '',
          entry.word2 || '',
          entry.ambition,
        ])
        .catch((err) => console.warn('[PersistenceStore] PG persistAmbition failed:', err.message));
    }
  }

  async persistFleetMessage(msg) {
    if (this.pgReady && this.pool) {
      this.pool
        .query(
          `INSERT INTO fleet_messages (id, sender_id, sender_name, target_id, target_name, text, msg_type)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (id) DO NOTHING`,
          [
            msg.id,
            msg.senderId || 'SYSTEM',
            msg.senderName || 'Captain',
            msg.targetId || null,
            msg.targetName || null,
            msg.text || '',
            msg.type || 'parley',
          ]
        )
        .catch((err) => console.warn('[PersistenceStore] PG persistFleetMessage failed:', err.message));
    }
  }

  async persistFleetEvent(ev) {
    if (this.pgReady && this.pool) {
      this.pool
        .query(
          `INSERT INTO fleet_events (id, kind, title, lat, lng, altitude, hp, max_hp, reward, radius_meters, participants, created_at, updated_at, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14)
           ON CONFLICT (id) DO UPDATE SET
             hp = EXCLUDED.hp,
             participants = EXCLUDED.participants,
             updated_at = EXCLUDED.updated_at`,
          [
            ev.id,
            ev.kind,
            ev.title,
            ev.lat,
            ev.lng,
            ev.altitude || 0,
            ev.hp,
            ev.maxHp,
            ev.reward || 0,
            ev.radiusMeters || 180,
            JSON.stringify(ev.participants || []),
            ev.createdAt,
            ev.updatedAt,
            ev.expiresAt,
          ]
        )
        .catch((err) => console.warn('[PersistenceStore] PG persistFleetEvent failed:', err.message));
    }
  }

  async recordDeadLetter(entry) {
    this.dlqEntries.push(entry);
    if (this.dlqEntries.length > 500) this.dlqEntries.shift();
    if (this.pgReady && this.pool) {
      this.pool
        .query(
          `INSERT INTO pipeline_dlq (event_id, stage, payload, error, attempts)
           VALUES ($1, $2, $3::jsonb, $4, $5)
           ON CONFLICT (event_id) DO UPDATE SET attempts = EXCLUDED.attempts, error = EXCLUDED.error, failed_at = NOW()`,
          [
            entry.eventId,
            entry.stage,
            JSON.stringify(entry.payload ?? {}),
            String(entry.error || 'Unknown error'),
            entry.attempts || 1,
          ]
        )
        .catch((err) => console.warn('[PersistenceStore] PG recordDeadLetter failed:', err.message));
    }
  }

  getStatus() {
    return {
      mode: this.pgReady ? 'postgres' : 'file+memory',
      postgresConnected: this.pgReady,
      dlqCount: this.dlqEntries.length,
    };
  }

  async close() {
    if (this.pool) {
      await this.pool.end().catch(() => {});
      this.pool = null;
      this.pgReady = false;
    }
  }
}

module.exports = {
  PersistenceStore,
  DEFAULT_LEADERBOARD,
};
