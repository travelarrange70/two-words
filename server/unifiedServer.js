const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const selfsigned = require('selfsigned');
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const https = require('https');
const Stripe = require('stripe');

const { getConfig } = require('./config/env');
const { PersistenceStore } = require('./db/persistenceStore');
const { PresenceCache } = require('./db/presenceCache');
const { MessageBroker } = require('./broker/messageBroker');
const { EventPipeline } = require('./pipeline/eventPipeline');
const { ActivityPipelineClient } = require('./grpc/activityClient');
const { UnifiedWsGateway } = require('./ws/wsGateway');
const aiAgent = require('./services/aiAgentService');
const wordEngine = require('./services/wordEngineService');
const gisService = require('./services/gisService');
const algorithmicEngine = require('./services/algorithmicEngine');
const { createOrderReference, processStripeEvent } = require('./services/stripeWebhook');

const OAKLAND_CENTER = { latitude: 37.804456, longitude: -122.271356 };
const MAX_FLEET_EVENTS = 12;
const MAX_RECENT_AMBITIONS = 100;

const EVENT_TEMPLATES = [
  { kind: 'kraken', title: 'The Abyssal Kraken', hp: 300, reward: 500, altitude: 2.0, radiusMeters: 180 },
  { kind: 'convoy', title: 'Royal Armada Gold Convoy', hp: 200, reward: 350, altitude: 0.0, radiusMeters: 220 },
  { kind: 'sky_galleon', title: 'Sky Galleon Treasure Drop', hp: 150, reward: 275, altitude: 35.0, radiusMeters: 150 },
  { kind: 'ghost_ship', title: 'Flying Dutchman Raid', hp: 250, reward: 420, altitude: 4.0, radiusMeters: 200 },
];

const SHOP_ITEMS = {
  doubloons_500: { name: 'Pouch of 500 Doubloons', amount: 499, doubloons: 500 },
  doubloons_1200: { name: 'Chest of 1,200 Doubloons', amount: 999, doubloons: 1200 },
  doubloons_3000: { name: "Captain's Hoard (3,000 Doubloons)", amount: 1999, doubloons: 3000 },
  ship_black_pearl: { name: 'Black Pearl Legendary Vessel', amount: 1499, ship: 'Black Pearl', doubloons: 1000 },
};

const clampNumber = (value, fallback, min, max) => {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

const cleanText = (value, maxLength) => String(value ?? '').slice(0, maxLength).trim();

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function isNearOakland(lat, lon) {
  return (
    Math.abs(lat - OAKLAND_CENTER.latitude) < 0.02 &&
    Math.abs(lon - OAKLAND_CENTER.longitude) < 0.02
  );
}

function getLocalIP() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}

async function getOrGenerateCerts() {
  const certPath = path.join(__dirname, '.certs');
  const certFile = path.join(certPath, 'cert.pem');
  const keyFile = path.join(certPath, 'key.pem');
  try {
    const stat = fs.statSync(certFile);
    const ageDays = (Date.now() - stat.mtimeMs) / 86400000;
    if (ageDays < 30) {
      return { cert: fs.readFileSync(certFile, 'utf8'), private: fs.readFileSync(keyFile, 'utf8') };
    }
  } catch (_) {}

  const pems = await selfsigned.generate([{ name: 'commonName', value: 'twowords.local' }], {
    days: 365,
    keySize: 2048,
  });
  fs.mkdirSync(certPath, { recursive: true });
  fs.writeFileSync(certFile, pems.cert);
  fs.writeFileSync(keyFile, pems.private);
  return pems;
}

async function startUnifiedServer(options = {}) {
  const config = getConfig(options);
  const projectRoot = path.resolve(__dirname, '..');
  const stripe = config.stripeSecretKey ? new Stripe(config.stripeSecretKey) : null;
  if (!stripe) {
    console.warn('[Stripe] WARNING: STRIPE_SECRET_KEY not set in environment. Stripe payments will return 503.');
  }

  const persistence = new PersistenceStore({ databaseUrl: config.databaseUrl });
  const presenceCache = new PresenceCache({
    redisUrl: config.redisUrl,
    instanceId: config.instanceId,
  });
  const broker = new MessageBroker({
    redisUrl: config.redisUrl,
    instanceId: config.instanceId,
  });

  const [dbStatus, cacheStatus, brokerStatus] = await Promise.all([
    persistence.init(),
    presenceCache.init(),
    broker.init(),
  ]);

  const pipeline = new EventPipeline({ broker, persistence, presenceCache });
  const activityClient = new ActivityPipelineClient({
    pyGrpcTarget: config.pyGrpcTarget,
    pyHttpUrl: config.pyHttpUrl,
    presenceCache,
  });

  const state = {
    activeFleetRegistry: new Map(),
    fleetMessageLog: [],
    activeFleetEvents: new Map(),
    connectedPlayers: new Map(),
    recentAmbitions: [],
    lastEngageAt: new Map(),
    gpsLockState: {
      locked: true,
      lat: 37.87132368487204,
      lon: -122.27626754844508,
      accuracy: 12,
      ambition: 'CRIMSON TIDE',
      updatedAt: new Date().toISOString(),
    },
    database: {
      players: new Map(),
      currentCalibration: {
        latitude: 37.804456,
        longitude: -122.271356,
        heading: 45,
        altitude: 15,
        accuracy: 3.5,
        city: 'Oakland, CA',
        ambition: 'PLAY GOLF',
        timestamp: Date.now(),
      },
      activeMatch: {
        name: 'Alex M.',
        avatar: '🏌️',
        latitude: 37.8075,
        longitude: -122.268,
        ambition: 'PLAY GOLF',
      },
      pois: [
        { id: '1', title: 'Oakland City Center', category: 'Landmark', latitude: 37.8038, longitude: -122.273, altitude: 0, icon: '🏛️', color: '#00e5ff' },
        { id: '2', title: 'Fox Theater Oakland', category: 'Culture', latitude: 37.808, longitude: -122.2705, altitude: 0, icon: '🎭', color: '#a855f7' },
        { id: '3', title: 'Lake Merritt Pergola', category: 'Scenic', latitude: 37.801, longitude: -122.259, altitude: 0, icon: '⛵', color: '#00ff99' },
        { id: '4', title: 'Jack London Square', category: 'Landmark', latitude: 37.7945, longitude: -122.277, altitude: 0, icon: '⚓', color: '#00d4ff' },
        { id: '5', title: 'Grand Lake Theatre', category: 'Culture', latitude: 37.8115, longitude: -122.2478, altitude: 0, icon: '🎬', color: '#ff7043' },
        { id: '6', title: 'Oakland Museum of CA', category: 'Culture', latitude: 37.7986, longitude: -122.2638, altitude: 0, icon: '🎨', color: '#e91e63' },
        { id: '7', title: 'Snow Park Waterfront', category: 'Park', latitude: 37.8055, longitude: -122.263, altitude: 0, icon: '🌳', color: '#22c55e' },
      ],
      chatMessages: [
        {
          id: 'm1',
          sender: 'Alex M.',
          avatar: '🏌️',
          text: "Hey! I'm waiting near Broadway & 15th St. Ready when you are!",
          timestamp: Date.now() - 120000,
        },
      ],
    },
  };

  // Register staged pipeline processors
  pipeline.registerProcessor('fleet.message', async (payload) => {
    await persistence.persistFleetMessage(payload);
    return {
      broadcast: {
        type: 'fleet_message',
        message: payload,
      },
    };
  });

  pipeline.registerProcessor('fleet.loot', async (payload) => {
    await persistence.persistFleetMessage(payload.alertMsg);
    return {
      broadcast: {
        type: 'fleet_loot_alert',
        actorId: payload.actorId,
        victimName: payload.victimName,
        stolen: payload.stolen,
        message: payload.alertMsg,
      },
    };
  });

  pipeline.registerProcessor('gps.calibrate', async (payload) => {
    return {
      broadcasts: [
        {
          type: 'GPS_CALIBRATE',
          player: {
            latitude: payload.lat,
            longitude: payload.lon,
            heading: payload.heading,
            altitude: payload.altitude,
            ambition: payload.ambition,
          },
          destLat: state.database.activeMatch.latitude,
          destLon: state.database.activeMatch.longitude,
          matchName: state.database.activeMatch.name,
          matchAvatar: state.database.activeMatch.avatar,
        },
        {
          type: 'MATCH_DESTINATION',
          latitude: state.database.activeMatch.latitude,
          longitude: state.database.activeMatch.longitude,
          name: state.database.activeMatch.name,
          avatar: state.database.activeMatch.avatar,
        },
      ],
    };
  });

  pipeline.registerProcessor('world.ambition', async (payload) => {
    await persistence.persistAmbition(payload.entry);
    return {
      broadcast: {
        type: 'ambition_updated',
        ambition: payload.entry.ambition,
        word1: payload.entry.word1,
        word2: payload.entry.word2,
        match: state.database.activeMatch,
      },
    };
  });

  pipeline.registerProcessor('mmo.packet', async (payload) => {
    return {
      broadcast: {
        type: 'mmo_event',
        packetType: payload.type,
        playerId: payload.playerId,
        zoneId: payload.zoneId,
        timestamp: payload.timestamp,
        payload: payload.payload,
        _excludeId: payload.playerId,
      },
    };
  });

  function pruneAndCapFleetEvents(now = Date.now()) {
    for (const [id, ev] of state.activeFleetEvents.entries()) {
      if (ev.expiresAt <= now || (ev.hp <= 0 && now - ev.updatedAt > 10000)) {
        state.activeFleetEvents.delete(id);
      }
    }
    while (state.activeFleetEvents.size > MAX_FLEET_EVENTS) {
      let oldestId = null;
      let oldestTs = Infinity;
      for (const [id, ev] of state.activeFleetEvents) {
        if (ev.createdAt < oldestTs) {
          oldestTs = ev.createdAt;
          oldestId = id;
        }
      }
      if (!oldestId) break;
      state.activeFleetEvents.delete(oldestId);
    }
  }

  function ensureDefaultFleetEvents(centerLat = OAKLAND_CENTER.latitude, centerLng = OAKLAND_CENTER.longitude) {
    const now = Date.now();
    pruneAndCapFleetEvents(now);
    let idx = 0;
    while (state.activeFleetEvents.size < 3 && idx < EVENT_TEMPLATES.length) {
      const tpl = EVENT_TEMPLATES[(Math.floor(now / 60000) + idx) % EVENT_TEMPLATES.length];
      const angle = idx * 2.1 + (now % 100) * 0.01;
      const offset = 0.0022 + idx * 0.0008;
      const id = `evt_${tpl.kind}_${now}_${idx}`;
      const ev = {
        id,
        kind: tpl.kind,
        title: tpl.title,
        lat: Number((centerLat + Math.cos(angle) * offset).toFixed(6)),
        lng: Number((centerLng + Math.sin(angle) * offset).toFixed(6)),
        altitude: tpl.altitude,
        hp: tpl.hp,
        maxHp: tpl.hp,
        reward: tpl.reward,
        radiusMeters: tpl.radiusMeters,
        participants: [],
        createdAt: now,
        updatedAt: now,
        expiresAt: now + 15 * 60 * 1000,
      };
      state.activeFleetEvents.set(id, ev);
      idx++;
    }
    pruneAndCapFleetEvents(now);
  }

  const app = express();
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'unpkg.com', 'cdnjs.cloudflare.com', 'maps.googleapis.com', 'maps.gstatic.com'],
          scriptSrcAttr: ["'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'fonts.googleapis.com', 'unpkg.com'],
          fontSrc: ["'self'", 'fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:', '*.cartocdn.com', '*.openstreetmap.org', '*.openstreetmap.fr', '*.arcgisonline.com', '*.openfreemap.org', '*.googleapis.com', '*.gstatic.com', 'maps.gstatic.com', 'source.unsplash.com', 'api.qrserver.com'],
          connectSrc: ["'self'", 'ws:', 'wss:', '*.cartocdn.com', '*.overpass-api.de', 'nominatim.openstreetmap.org', '*.arcgisonline.com', '*.openfreemap.org', 'maps.googleapis.com', '*.googleapis.com', 'generativelanguage.googleapis.com', 'en.wikipedia.org'],
          mediaSrc: ["'self'", 'blob:', 'data:'],
          workerSrc: ["'self'", 'blob:'],
          frameSrc: ["'self'", 'www.google.com'],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: null,
        },
      },
      hsts: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || config.allowedOrigins.has(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
          return cb(null, true);
        }
        return cb(new Error('CORS origin not allowed'));
      },
      credentials: true,
    })
  );
  app.use(compression({ level: 6, threshold: 1024 }));
  if (config.nodeEnv !== 'test') {
    app.use(morgan(':method :url :status :res[content-length] - :response-time ms'));
  }
  // Stripe webhooks need the raw body for signature verification, so this route is
  // registered before the JSON body parser and before the API rate limiter.
  app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
    if (!stripe || !config.stripeWebhookSecret) {
      return res.status(503).json({ received: false, error: 'Stripe webhook is not configured (STRIPE_WEBHOOK_SECRET missing)' });
    }
    const signature = req.headers['stripe-signature'];
    if (!signature) return res.status(400).json({ received: false, error: 'Missing stripe-signature header' });

    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, signature, config.stripeWebhookSecret);
    } catch (err) {
      return res.status(400).json({ received: false, error: `Signature verification failed: ${err.message}` });
    }

    try {
      const result = await processStripeEvent(event, persistence, SHOP_ITEMS);
      return res.status(200).json({ received: true, ...result });
    } catch (err) {
      console.warn('[Stripe webhook] processing failed:', err.message);
      return res.status(400).json({ received: false, error: err.message });
    }
  });

  app.use(express.json({ limit: '256kb' }));

  const apiLimiter = rateLimit({
    windowMs: 60_000,
    max: 240,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many requests — please slow down.' },
    skip: (req) => req.ip === '::1' || req.ip === '127.0.0.1' || req.ip === '::ffff:127.0.0.1',
  });
  app.use('/api/', apiLimiter);

  const wsGateway = new UnifiedWsGateway({
    config,
    state,
    persistence,
    presenceCache,
    pipeline,
  });

  // ── Health & Observability ────────────────────────────────────────────────
  app.get('/favicon.ico', (_req, res) => res.status(204).end());

  app.get('/api/status', (_req, res) => {
    res.json({
      status: 'online',
      service: 'TwoWords Unified Backend',
      instanceId: config.instanceId,
      uptimeSeconds: Math.floor(process.uptime()),
      activePlayers: state.connectedPlayers.size + state.database.players.size,
      totalPois: state.database.pois.length,
      infrastructure: { db: dbStatus, cache: cacheStatus, broker: brokerStatus },
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      status: 'healthy',
      instanceId: config.instanceId,
      wsClients: wsGateway.liveSockets.size,
      fleetPlayers: state.connectedPlayers.size,
      pipeline: pipeline.getMetrics(),
      activityTransport: activityClient.lastTransport,
    });
  });

  app.get('/api/pipeline/metrics', (_req, res) => {
    res.json({
      success: true,
      instanceId: config.instanceId,
      ws: {
        activeSockets: wsGateway.liveSockets.size,
        fleetPlayers: state.connectedPlayers.size,
        serverTick: wsGateway.serverTick,
      },
      activityTransport: activityClient.lastTransport,
      telemetryDigest: algorithmicEngine.getTelemetryDigest(),
      ...pipeline.getMetrics(),
    });
  });

  // ── Fleet Sync, Events, Messages & Loot ───────────────────────────────────
  app.post('/api/fleet/sync', async (req, res) => {
    const {
      playerId = 'p3',
      name = 'Captain Dread',
      altitude = 0,
      heading = 0,
      ship = 'The Sea Sparrow',
      faction = 'Black Flag Corsairs',
      platform = 'web',
    } = req.body || {};
    const lat = req.body?.lat ?? req.body?.latitude;
    const lng = req.body?.lng ?? req.body?.longitude;

    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const entry = {
        id: playerId,
        name,
        lat,
        lng,
        altitude,
        heading,
        ship,
        faction,
        platform,
        type: 'player_ship',
        lastSeen: Date.now(),
      };
      state.activeFleetRegistry.set(playerId, entry);
      await presenceCache.setPlayerPresence(playerId, entry);
    }

    const now = Date.now();
    for (const [id, entry] of state.activeFleetRegistry.entries()) {
      if (now - entry.lastSeen > 120000 && id !== playerId) {
        state.activeFleetRegistry.delete(id);
      }
    }

    const peerMap = new Map();
    for (const [id, entry] of state.activeFleetRegistry.entries()) {
      if (id !== playerId) peerMap.set(id, entry);
    }
    const onlinePresence = await presenceCache.listOnlinePresence();
    for (const p of onlinePresence) {
      if (p?.playerId && p.playerId !== playerId && !peerMap.has(p.playerId)) {
        peerMap.set(p.playerId, { ...p, id: p.playerId, type: 'player_ship' });
      }
    }
    for (const [id, conn] of state.connectedPlayers.entries()) {
      if (id !== playerId && conn.data) {
        peerMap.set(id, {
          ...conn.data,
          platform: conn.data.platform || 'ws',
          type: 'player_ship',
        });
      }
    }

    ensureDefaultFleetEvents(
      typeof lat === 'number' ? lat : OAKLAND_CENTER.latitude,
      typeof lng === 'number' ? lng : OAKLAND_CENTER.longitude
    );

    const nearbyPeers = Array.from(peerMap.values());
    const myMessages = state.fleetMessageLog
      .filter((m) => !m.targetId || m.targetId === playerId || m.senderId === playerId)
      .slice(-20);

    res.json({
      success: true,
      count: nearbyPeers.length,
      peers: nearbyPeers,
      events: Array.from(state.activeFleetEvents.values()).filter((e) => e.hp > 0),
      messages: myMessages,
    });
  });

  app.get('/api/fleet/events', (req, res) => {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    ensureDefaultFleetEvents(
      Number.isFinite(lat) ? lat : OAKLAND_CENTER.latitude,
      Number.isFinite(lng) ? lng : OAKLAND_CENTER.longitude
    );
    const events = Array.from(state.activeFleetEvents.values()).filter((e) => e.hp > 0);
    res.json({ success: true, count: events.length, events });
  });

  app.post('/api/fleet/events/spawn', (req, res) => {
    const body = req.body || {};
    const KIND_ALLOWLIST = new Set(['kraken', 'convoy', 'sky_galleon', 'ghost_ship']);
    const kind = KIND_ALLOWLIST.has(body.kind) ? body.kind : 'kraken';
    const title = cleanText(body.title || 'The Abyssal Kraken', 120) || 'The Abyssal Kraken';

    const numLat = Number(body.lat);
    const numLng = Number(body.lng);
    if (!Number.isFinite(numLat) || !Number.isFinite(numLng) || Math.abs(numLat) > 90 || Math.abs(numLng) > 180) {
      return res.status(400).json({ success: false, error: 'Invalid lat/lng coordinates' });
    }

    const now = Date.now();
    const hp = Math.round(clampNumber(body.hp, 250, 1, 10000));
    const reward = Math.round(clampNumber(body.reward, 400, 0, 100000));
    const radiusMeters = Math.round(clampNumber(body.radiusMeters, 180, 10, 5000));
    const altitude = clampNumber(body.altitude, 0, -10000, 10000);
    const ev = {
      id: `evt_${kind}_${now}_${Math.random().toString(36).slice(2, 8)}`,
      kind,
      title,
      lat: Number(numLat.toFixed(6)),
      lng: Number(numLng.toFixed(6)),
      altitude,
      hp,
      maxHp: hp,
      reward,
      radiusMeters,
      participants: [],
      createdAt: now,
      updatedAt: now,
      expiresAt: now + 15 * 60 * 1000,
    };

    pruneAndCapFleetEvents(now);
    state.activeFleetEvents.set(ev.id, ev);
    void persistence.persistFleetEvent(ev);
    wsGateway.broadcastFleet({ type: 'fleet_event_spawned', event: ev });
    res.json({ success: true, event: ev });
  });

  app.post('/api/fleet/events/engage', async (req, res) => {
    const { eventId, playerId = 'p3', playerName = 'Captain Dread', damage = 35 } = req.body || {};
    const ev = state.activeFleetEvents.get(eventId);
    if (!ev) {
      return res.status(404).json({ success: false, error: 'Fleet event not found or expired' });
    }
    if (ev.hp <= 0) {
      return res.json({ success: false, error: 'Fleet event already defeated', event: ev });
    }

    const now = Date.now();
    if (state.lastEngageAt.size > 5000) {
      for (const [key, ts] of state.lastEngageAt) {
        if (now - ts > 300000) state.lastEngageAt.delete(key);
      }
    }
    const cooldownKey = `${playerId}:${eventId}`;
    const lastHit = state.lastEngageAt.get(cooldownKey) || 0;
    if (now - lastHit < config.engageCooldownMs) {
      return res.status(429).json({
        success: false,
        error: 'Engage too fast',
        retryAfterMs: config.engageCooldownMs - (now - lastHit),
      });
    }

    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && ev.radiusMeters > 0) {
      const meters = haversineMeters(lat, lng, ev.lat, ev.lng);
      if (meters > ev.radiusMeters) {
        return res.status(403).json({
          success: false,
          error: 'Out of range',
          distanceMeters: Math.round(meters),
          radiusMeters: ev.radiusMeters,
        });
      }
    }
    state.lastEngageAt.set(cooldownKey, now);

    const dmg = Math.max(1, Math.min(200, Number(damage) || 35));
    ev.hp = Math.max(0, ev.hp - dmg);
    ev.updatedAt = Date.now();
    if (!ev.participants.includes(playerId)) {
      ev.participants.push(playerId);
    }

    const defeated = ev.hp === 0;
    let doubloonsAwarded = 0;
    if (defeated) {
      doubloonsAwarded = ev.reward;
      await persistence.creditPlayer(playerId, doubloonsAwarded, 1);
      wsGateway.broadcastFleet({
        type: 'fleet_event_completed',
        eventId: ev.id,
        title: ev.title,
        victorId: playerId,
        victorName: playerName,
        reward: doubloonsAwarded,
      });
    } else {
      wsGateway.broadcastFleet({
        type: 'fleet_event_updated',
        event: ev,
        attackerId: playerId,
        attackerName: playerName,
        damage: dmg,
      });
    }
    void persistence.persistFleetEvent(ev);

    res.json({
      success: true,
      defeated,
      damageDealt: dmg,
      doubloonsAwarded,
      event: ev,
    });
  });

  app.post('/api/fleet/message', async (req, res) => {
    const { senderId = 'p3', senderName = 'Captain Dread', targetId, targetName, text, type = 'parley' } =
      req.body || {};
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ success: false, error: 'Message cannot be empty' });
    }

    const msg = {
      id: 'msg_' + Date.now(),
      senderId: String(senderId).slice(0, 64),
      senderName: String(senderName).slice(0, 64),
      targetId: targetId ? String(targetId).slice(0, 64) : null,
      targetName: targetName ? String(targetName).slice(0, 64) : 'All Vessels in Range',
      text: text.trim().substring(0, 160),
      type: ['parley', 'taunt', 'alliance', 'heist_alert'].includes(type) ? type : 'parley',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    state.fleetMessageLog.push(msg);
    if (state.fleetMessageLog.length > 100) state.fleetMessageLog.shift();
    await pipeline.ingest('fleet.message', msg);
    res.json({ success: true, message: msg });
  });

  app.post('/api/fleet/loot', async (req, res) => {
    const body = req.body || {};
    const actorId = String(body.playerId || body.thiefId || 'p3').slice(0, 64);
    const victimName = String(body.victimName || body.itemId || 'Merchant Vessel').slice(0, 64);
    const reportedValue = Number(body.valueDoubloons);
    const stolen =
      Number.isFinite(reportedValue) && reportedValue > 0
        ? Math.min(500, Math.round(reportedValue))
        : Math.floor(Math.random() * 45) + 15;

    const lb = await persistence.creditPlayer(actorId, stolen, 0);
    const alertMsg = {
      id: 'msg_' + Date.now(),
      senderId: 'SYSTEM',
      senderName: '🏴‍☠️ Sea Watch',
      targetId: null,
      targetName: 'High Seas',
      text: `${lb ? lb.name : actorId} plundered ${victimName} for ${stolen} Doubloons!`,
      type: 'heist_alert',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    state.fleetMessageLog.push(alertMsg);
    if (state.fleetMessageLog.length > 100) state.fleetMessageLog.shift();
    await pipeline.ingest('fleet.loot', { actorId, victimName, stolen, alertMsg });

    res.json({
      ok: true,
      success: true,
      stolen,
      lootAmount: stolen,
      doubloons: lb ? lb.doubloons : stolen,
      message: `Heist successful! Plundered ${stolen} doubloons!`,
    });
  });

  app.get('/api/fleet/online', async (_req, res) => {
    const byId = new Map();
    for (const [id, p] of state.connectedPlayers) {
      byId.set(id, { id, name: p.data.name, ship: p.data.ship, faction: p.data.faction });
    }
    const onlinePresence = await presenceCache.listOnlinePresence();
    for (const p of onlinePresence) {
      if (p?.playerId && !byId.has(p.playerId)) {
        byId.set(p.playerId, { id: p.playerId, name: p.name, ship: p.ship, faction: p.faction });
      }
    }
    const players = Array.from(byId.values());
    res.json({ success: true, count: players.length, players });
  });

  // ── Leaderboard, Save & Load ──────────────────────────────────────────────
  app.get('/api/leaderboard', (_req, res) => {
    const board = persistence.getLeaderboardSync();
    res.json({ success: true, leaderboard: board.slice(0, 10) });
  });

  app.post('/api/save', async (req, res) => {
    const playerData = req.body;
    if (!playerData || typeof playerData !== 'object') {
      return res.status(400).json({ error: 'No player data provided' });
    }
    const playerId = String(playerData.playerId || 'p3').slice(0, 64);
    try {
      await persistence.upsertPlayerSave(playerId, playerData);
      res.json({ ok: true, success: true, playerId, message: 'Game progress saved' });
    } catch (err) {
      console.error('[UnifiedServer] Error saving file:', err);
      res.status(500).json({ error: 'Failed to write save' });
    }
  });

  app.get('/api/load', async (req, res) => {
    const playerId = String(req.query.playerId || 'p3').slice(0, 64);
    try {
      const data = await persistence.loadPlayerSave(playerId);
      if (!data) {
        return res.status(404).json({ ok: false, error: 'Save not found' });
      }
      res.json({ ok: true, success: true, data, ...data });
    } catch (err) {
      console.error('[UnifiedServer] Error reading save:', err);
      res.status(500).json({ error: 'Failed to read save' });
    }
  });

  // ── Geographic Buildings, Routes & Geocoding ──────────────────────────────
  app.get('/api/buildings', async (req, res) => {
    const rawLat = Number(req.query.lat);
    const rawLon = Number(req.query.lon);
    const lat = Number.isFinite(rawLat) ? rawLat : OAKLAND_CENTER.latitude;
    const lon = Number.isFinite(rawLon) ? rawLon : OAKLAND_CENTER.longitude;
    const radius = Math.min(Math.max(parseInt(req.query.radius, 10) || 450, 100), 1200);
    const cacheKey = `buildings:${lat.toFixed(3)},${lon.toFixed(3)},${radius}`;

    const cached = await presenceCache.getCachedJson(cacheKey);
    if (cached) {
      return res.json({ success: true, source: 'osm-cache', count: cached.length, buildings: cached });
    }

    try {
      const query = `[out:json][timeout:8];(way["building"](around:${radius},${lat},${lon}););out center 80;`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8500);
      const osmRes = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'TwoWords/1.0',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (osmRes.ok) {
        const data = await osmRes.json();
        const buildings = (data.elements || [])
          .filter((el) => el.center && typeof el.center.lat === 'number' && typeof el.center.lon === 'number')
          .map((el) => {
            const tags = el.tags || {};
            const levels = parseInt(tags['building:levels'], 10) || 3;
            const height = parseFloat(tags.height) || levels * 3.5;
            return {
              id: el.id,
              name: tags.name || tags['addr:street'] || `Building #${el.id}`,
              type: tags.building || 'yes',
              lat: el.center.lat,
              lon: el.center.lon,
              height,
              levels,
            };
          });

        if (buildings.length > 0) {
          await presenceCache.setCachedJson(cacheKey, buildings, 600);
          return res.json({ success: true, source: 'osm-overpass', count: buildings.length, buildings });
        }

        if (!isNearOakland(lat, lon)) {
          return res.json({
            success: false,
            source: 'none',
            count: 0,
            buildings: [],
            note: 'No OSM buildings found in this area',
          });
        }
      }
    } catch (err) {
      console.warn('[UnifiedServer] Overpass API fallback:', err.message);
    }

    if (!isNearOakland(lat, lon)) {
      return res.json({
        success: false,
        source: 'none',
        count: 0,
        buildings: [],
        note: 'No OSM buildings found in this area',
      });
    }

    const gisBuildings = gisService.getCachedOaklandBuildings();
    if (gisBuildings.length > 0) {
      return res.json({ success: true, source: 'cached_oakland', count: gisBuildings.length, buildings: gisBuildings });
    }

    const sampleBuildings = [
      { id: 22971147, name: '1001 Broadway Tower', type: 'commercial', lat: 37.80206, lon: -122.273086, height: 83, levels: 21 },
      { id: 22971155, name: '1814 Franklin Street', type: 'office', lat: 37.806987, lon: -122.267631, height: 49, levels: 11 },
      { id: 25169843, name: '260 13th Street', type: 'residential', lat: 37.802269, lon: -122.267333, height: 41, levels: 7 },
      { id: 25169852, name: '1314 Franklin Sky Tower', type: 'apartments', lat: 37.803393, lon: -122.269677, height: 122, levels: 40 },
      { id: 25347592, name: '250 14th Street', type: 'apartments', lat: 37.802898, lon: -122.266669, height: 22, levels: 6 },
      { id: 27809056, name: 'Oakland City Hall', type: 'public', lat: 37.8053, lon: -122.2728, height: 98, levels: 18 },
      { id: 31149191, name: 'Fox Theater', type: 'theatre', lat: 37.808058, lon: -122.270467, height: 28, levels: 4 },
      { id: 31149229, name: '1615 Broadway Financial Center', type: 'office', lat: 37.806235, lon: -122.270256, height: 65, levels: 16 },
    ];
    res.json({ success: true, source: 'fallback', count: sampleBuildings.length, buildings: sampleBuildings });
  });

  app.get('/api/streets', async (req, res) => {
    const rawLat = Number(req.query.lat);
    const rawLon = Number(req.query.lon);
    const lat = Number.isFinite(rawLat) ? rawLat : OAKLAND_CENTER.latitude;
    const lon = Number.isFinite(rawLon) ? rawLon : OAKLAND_CENTER.longitude;
    const radius = Math.min(Math.max(parseInt(req.query.radius, 10) || 450, 100), 1200);
    const cacheKey = `streets:${lat.toFixed(3)},${lon.toFixed(3)},${radius}`;

    const cached = await presenceCache.getCachedJson(cacheKey);
    if (cached) {
      return res.json({ success: true, source: 'osm-cache', count: cached.length, streets: cached });
    }

    try {
      const query = `[out:json][timeout:8];way["highway"](around:${radius},${lat},${lon});out geom 250;`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8500);
      const osmRes = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'TwoWords/1.0',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (osmRes.ok) {
        const data = await osmRes.json();
        const ROAD_WIDTH_BY_CLASS = {
          motorway: 11, trunk: 10, primary: 8.5, secondary: 7, tertiary: 5.5,
          residential: 4.5, unclassified: 4, service: 3, living_street: 3,
          pedestrian: 3.5, footway: 1.8, path: 1.5, cycleway: 2,
        };
        const streets = (data.elements || [])
          .filter((el) => Array.isArray(el.geometry) && el.geometry.length >= 2)
          .filter((el) => {
            const hw = el.tags && el.tags.highway;
            return hw && !/^(proposed|construction|abandoned|razed)$/i.test(hw);
          })
          .map((el) => {
            const tags = el.tags || {};
            const hw = tags.highway || 'road';
            return {
              id: el.id,
              name: tags.name || '',
              highway: hw,
              width: ROAD_WIDTH_BY_CLASS[hw] || 3.4,
              points: el.geometry
                .filter((pt) => typeof pt.lat === 'number' && typeof pt.lon === 'number')
                .map((pt) => ({ lat: pt.lat, lon: pt.lon })),
            };
          })
          .filter((s) => s.points.length >= 2);

        if (streets.length > 0) {
          await presenceCache.setCachedJson(cacheKey, streets, 600);
          return res.json({ success: true, source: 'osm-overpass', count: streets.length, streets });
        }
      }
    } catch (err) {
      console.warn('[UnifiedServer] Overpass /api/streets fallback:', err.message);
    }

    return res.json({
      success: false,
      source: 'none',
      count: 0,
      streets: [],
      note: 'No OSM streets found in this area',
    });
  });

  app.get('/api/submerged/geo', async (req, res) => {
    const rawLat = Number(req.query.lat);
    const rawLon = Number(req.query.lon);
    const lat = Number.isFinite(rawLat) ? rawLat : OAKLAND_CENTER.latitude;
    const lon = Number.isFinite(rawLon) ? rawLon : OAKLAND_CENTER.longitude;
    const depth = Number(req.query.depth);
    const baseDepthM = Number.isFinite(depth) ? depth : 320;

    try {
      const { fetchSubmergedGeo } = await import('../submerged-geo-server.mjs');
      const data = await fetchSubmergedGeo({
        lat,
        lon,
        radius: req.query.radius || 500,
        mode: req.query.mode || 'both',
        baseDepthM,
      });
      res.setHeader('X-Spatial-Cache-Key', data.cacheKey);
      res.setHeader('X-Spatial-Cache-Hit', String(data.cacheHit));
      return res.json({ success: true, ...data });
    } catch (err) {
      console.warn('[UnifiedServer] /api/submerged/geo failed:', err.message);
      return res.status(502).json({ success: false, error: err.message });
    }
  });

  app.post('/api/routes', (req, res) => {
    const apiKey = req.headers['x-goog-api-key'] || req.query.key || process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      return res.status(401).json({ success: false, error: 'Google Maps API key is required.' });
    }
    const { origin, destination, travelMode = 'WALK' } = req.body || {};
    if (!origin || !destination) {
      return res.status(400).json({ success: false, error: 'Origin and destination { lat, lon } are required.' });
    }

    const postData = JSON.stringify({
      origin: { location: { latLng: { latitude: Number(origin.lat), longitude: Number(origin.lon) } } },
      destination: { location: { latLng: { latitude: Number(destination.lat), longitude: Number(destination.lon) } } },
      travelMode,
      routingPreference: travelMode === 'DRIVE' ? 'TRAFFIC_AWARE' : undefined,
      computeAlternativeRoutes: false,
      languageCode: 'en-US',
      units: 'METRIC',
    });

    const gReq = https.request(
      {
        hostname: 'routes.googleapis.com',
        port: 443,
        path: '/directions/v2:computeRoutes',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.steps',
        },
      },
      (gRes) => {
        let data = '';
        gRes.on('data', (chunk) => (data += chunk));
        gRes.on('end', () => {
          try {
            res.json({ success: true, data: JSON.parse(data) });
          } catch (_) {
            res.status(500).json({ success: false, error: 'Failed to parse Routes API response' });
          }
        });
      }
    );
    gReq.on('error', (e) => res.status(500).json({ success: false, error: e.message }));
    gReq.write(postData);
    gReq.end();
  });

  app.get('/api/geocode', async (req, res) => {
    const { q, address, lat, lon } = req.query;
    if (q) {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5`;
        const response = await fetch(url, { headers: { 'User-Agent': 'TwoWords-Backend/1.0' } });
        if (!response.ok) return res.status(response.status).json({ error: 'Geocoding upstream error' });
        return res.json(await response.json());
      } catch (err) {
        return res.status(500).json({ error: 'Geocoding failed', message: err.message });
      }
    }

    if (address || (lat && lon)) {
      const apiKey = req.headers['x-goog-api-key'] || req.query.key || process.env.GOOGLE_MAPS_API_KEY;
      if (!apiKey) return res.status(401).json({ success: false, error: 'Google Maps API key is required.' });
      const targetUrl = address
        ? `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${encodeURIComponent(apiKey)}`
        : `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(lat)},${encodeURIComponent(lon)}&key=${encodeURIComponent(apiKey)}`;

      return https
        .get(targetUrl, (gRes) => {
          let data = '';
          gRes.on('data', (chunk) => (data += chunk));
          gRes.on('end', () => {
            try {
              res.json({ success: true, data: JSON.parse(data) });
            } catch (_) {
              res.status(500).json({ success: false, error: 'Failed to parse Geocoding response' });
            }
          });
        })
        .on('error', (e) => res.status(500).json({ success: false, error: e.message }));
    }

    return res.status(400).json({
      success: false,
      error: 'Provide "q" (Nominatim) or "address" / "lat" & "lon" (Google Geocoding) query parameters.',
    });
  });

  app.get('/api/reverse-geocode', (req, res) => {
    const lat = parseFloat(req.query.lat);
    const lon = parseFloat(req.query.lon);
    if (isNaN(lat) || isNaN(lon)) {
      return res.status(400).json({ success: false, error: 'Provide lat and lon query parameters.' });
    }
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=14&addressdetails=1`;
    https
      .get(nominatimUrl, { headers: { 'User-Agent': 'TwoWords-AR-GPS/1.0 (contact: support@twowords.app)' } }, (apiRes) => {
        let data = '';
        apiRes.on('data', (chunk) => (data += chunk));
        apiRes.on('end', () => {
          try {
            const json = JSON.parse(data);
            const addr = json.address || {};
            const city = addr.city || addr.town || addr.municipality || addr.village || addr.suburb || addr.hamlet || addr.county || 'Local Area';
            const stateName = addr.state || addr.region || addr.country_code?.toUpperCase() || '';
            const country = addr.country || '';
            const formatted = stateName ? `${city}, ${stateName}` : `${city}, ${country}`;
            res.json({ success: true, city: formatted, details: addr, displayName: json.display_name });
          } catch (_) {
            res.json({ success: true, city: `${lat.toFixed(4)}°, ${lon.toFixed(4)}°` });
          }
        });
      })
      .on('error', () => {
        res.json({ success: true, city: `${lat.toFixed(4)}°, ${lon.toFixed(4)}°` });
      });
  });

  // ── GPS Lock, Calibration, Ambitions & Semantic Activities Pipeline ───────
  app.get('/api/gps/lock', (_req, res) => {
    res.json({
      success: true,
      ...state.gpsLockState,
      calibration: state.database.currentCalibration,
      activeMatch: state.database.activeMatch,
    });
  });

  app.get('/api/gps/current', (_req, res) => {
    res.json({
      success: true,
      calibration: state.database.currentCalibration,
      activeMatch: state.database.activeMatch,
    });
  });

  app.post('/api/gps/calibrate', async (req, res) => {
    const body = req.body || {};
    const lat = body.lat !== undefined ? body.lat : body.latitude;
    const lon = body.lon !== undefined ? body.lon : body.longitude;
    const accuracy = body.accuracy;

    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      state.gpsLockState.lat = lat;
      state.gpsLockState.lon = lon;
      state.database.currentCalibration.latitude = lat;
      state.database.currentCalibration.longitude = lon;
    }
    if (Number.isFinite(accuracy)) {
      state.gpsLockState.accuracy = accuracy;
      state.database.currentCalibration.accuracy = accuracy;
    }
    if (body.city) state.database.currentCalibration.city = String(body.city).slice(0, 120);
    if (Number.isFinite(Number(body.heading))) {
      state.database.currentCalibration.heading = Number(body.heading);
    }
    if (Number.isFinite(Number(body.altitude))) {
      state.database.currentCalibration.altitude = Number(body.altitude);
    }
    if (typeof body.ambition === 'string' && body.ambition.trim()) {
      state.gpsLockState.ambition = cleanText(body.ambition.toUpperCase(), 120);
      state.database.currentCalibration.ambition = state.gpsLockState.ambition;
    }

    if (Number.isFinite(Number(body.matchLat)) && Number.isFinite(Number(body.matchLon))) {
      state.database.activeMatch = {
        name: body.matchName || 'Alex M.',
        avatar: body.matchAvatar || '🏌️',
        latitude: Number(body.matchLat),
        longitude: Number(body.matchLon),
        ambition: state.database.currentCalibration.ambition,
      };
    }

    state.gpsLockState.updatedAt = new Date().toISOString();
    state.database.currentCalibration.timestamp = Date.now();
    algorithmicEngine.crunchTelemetry({
      lat: state.gpsLockState.lat,
      lon: state.gpsLockState.lon,
      heading: state.database.currentCalibration.heading,
      accuracy: state.gpsLockState.accuracy,
    });

    await pipeline.ingest('gps.calibrate', {
      lat: state.gpsLockState.lat,
      lon: state.gpsLockState.lon,
      heading: state.database.currentCalibration.heading,
      altitude: state.database.currentCalibration.altitude,
      ambition: state.gpsLockState.ambition,
    });

    res.json({
      success: true,
      ...state.gpsLockState,
      calibration: state.database.currentCalibration,
      activeMatch: state.database.activeMatch,
    });
  });

  app.get('/api/ambitions', (_req, res) => {
    res.json({ success: true, ambitions: state.recentAmbitions.slice(-20) });
  });

  app.post('/api/ambitions', async (req, res) => {
    const body = req.body || {};
    if (body.ambition !== undefined && typeof body.ambition !== 'string') {
      return res.status(400).json({ success: false, error: 'Ambition must be a string' });
    }
    if (body.words !== undefined && typeof body.words !== 'string') {
      return res.status(400).json({ success: false, error: 'words must be a string' });
    }
    if (body.word1 !== undefined && typeof body.word1 !== 'string') {
      return res.status(400).json({ success: false, error: 'word1 must be a string' });
    }
    if (body.word2 !== undefined && typeof body.word2 !== 'string') {
      return res.status(400).json({ success: false, error: 'word2 must be a string' });
    }

    const word1 = cleanText(body.word1, 60);
    const word2 = cleanText(body.word2, 60);
    const rawCombined =
      body.ambition !== undefined
        ? body.ambition
        : body.words !== undefined
          ? body.words
          : `${word1} ${word2}`;
    const ambition = cleanText(rawCombined, 120);
    if (!ambition) {
      return res.status(400).json({ success: false, error: 'Ambition must be a non-empty string' });
    }

    state.gpsLockState.ambition = ambition;
    state.gpsLockState.updatedAt = new Date().toISOString();
    state.database.currentCalibration.ambition = ambition.toUpperCase();

    const entry = { word1, word2, ambition, createdAt: state.gpsLockState.updatedAt };
    state.recentAmbitions.push(entry);
    if (state.recentAmbitions.length > MAX_RECENT_AMBITIONS) state.recentAmbitions.shift();

    await pipeline.ingest('world.ambition', { entry });

    res.json({
      success: true,
      ambition: state.gpsLockState.ambition,
      count: state.recentAmbitions.length,
      match: state.database.activeMatch,
    });
  });

  app.get('/api/activities/local', async (req, res) => {
    const rawLat = Number(req.query.lat);
    const rawLng = Number(req.query.lng ?? req.query.lon);
    const lat = Number.isFinite(rawLat) ? rawLat : state.gpsLockState.lat;
    const lng = Number.isFinite(rawLng) ? rawLng : state.gpsLockState.lon;
    const radiusM = clampNumber(req.query.radius_m ?? req.query.radius, 1500, 100, 15000);
    const wordA = String(req.query.word_a || 'crimson').trim().toLowerCase() || 'crimson';
    const wordB = String(req.query.word_b || 'tide').trim().toLowerCase() || 'tide';

    const payload = await activityClient.getLocalActivities({ wordA, wordB, lat, lng, radiusM });
    if (req.query.broadcast === '1') {
      wsGateway.broadcastFleet({
        type: 'WORLD_SYNC_UPDATE',
        word_a: wordA,
        word_b: wordB,
        activities: payload.activities,
        nearby_matches: payload.matches || [],
      });
    }
    res.json(payload);
  });

  // ── POIs, Players, Discover & Chat ────────────────────────────────────────
  app.get('/api/pois', (_req, res) => {
    res.json({ success: true, count: state.database.pois.length, pois: state.database.pois });
  });

  app.post('/api/pois', (req, res) => {
    const { title, category, latitude, longitude, altitude } = req.body || {};
    if (!title || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, error: 'Missing title or coordinates.' });
    }
    const newPoi = {
      id: 'poi_' + Date.now(),
      title: cleanText(title, 120),
      category: cleanText(category || 'Custom', 40),
      latitude: Number(latitude),
      longitude: Number(longitude),
      altitude: Number(altitude) || 0,
    };
    state.database.pois.push(newPoi);
    wsGateway.broadcastMain({ type: 'NEW_POI', poi: newPoi });
    res.status(201).json({ success: true, poi: newPoi });
  });

  app.get('/api/players', (_req, res) => {
    res.json({
      success: true,
      count: state.database.players.size,
      players: Array.from(state.database.players.values()),
    });
  });

  app.post('/api/player/update', (req, res) => {
    const { playerId, latitude, longitude, altitude, heading, score, level, mode } = req.body || {};
    const id = playerId || 'Player_1';
    const playerData = {
      id,
      latitude: Number(latitude) || 37.7749,
      longitude: Number(longitude) || -122.4194,
      altitude: Number(altitude) || 0,
      heading: Number(heading) || 0,
      score: Number(score) || 0,
      level: Number(level) || 1,
      mode: mode || 'ThirdPerson_GameView',
      lastSeen: Date.now(),
    };
    state.database.players.set(id, playerData);
    wsGateway.broadcastMain({ type: 'PLAYER_UPDATE', player: playerData });
    res.json({ success: true, player: playerData });
  });

  app.post('/api/player/position', (req, res) => {
    const { id, latitude, longitude, heading, mode } = req.body || {};
    if (id) {
      const playerData = {
        id,
        latitude: Number(latitude) || 37.7749,
        longitude: Number(longitude) || -122.4194,
        heading: Number(heading) || 0,
        mode: mode || 'Sunlit3D',
        lastSeen: Date.now(),
      };
      state.database.players.set(id, playerData);
      wsGateway.broadcastMain({ type: 'PLAYER_UPDATE', player: playerData });
    }
    res.json({ success: true, count: state.database.players.size });
  });

  app.get('/api/discover/nearby', (_req, res) => {
    const cal = state.database.currentCalibration;
    const nearby = [
      state.database.activeMatch,
      { name: 'Elena R.', avatar: '🍜', latitude: cal.latitude + 0.002, longitude: cal.longitude - 0.0015, ambition: cal.ambition },
      { name: 'Marcus K.', avatar: '☕', latitude: cal.latitude - 0.0025, longitude: cal.longitude + 0.002, ambition: cal.ambition },
    ];
    res.json({ success: true, matches: nearby });
  });

  app.get('/api/chat/messages', (_req, res) => {
    res.json({
      success: true,
      count: state.database.chatMessages.length,
      messages: state.database.chatMessages,
    });
  });

  app.post('/api/chat/messages', (req, res) => {
    const { sender, avatar, text } = req.body || {};
    if (!text) return res.status(400).json({ error: 'Text is required' });
    const newMsg = {
      id: 'm_' + Date.now(),
      sender: sender || 'You',
      avatar: avatar || '🎯',
      text: String(text).trim().slice(0, 280),
      timestamp: Date.now(),
    };
    state.database.chatMessages.push(newMsg);
    if (state.database.chatMessages.length > 200) state.database.chatMessages.shift();
    wsGateway.broadcastMain({ type: 'CHAT_MESSAGE', message: newMsg });
    res.json({ success: true, message: newMsg });
  });

  // ── VERA AI Agent Endpoints ───────────────────────────────────────────────
  app.post('/api/ai/chat', async (req, res) => {
    const { sessionId, message, context } = req.body || {};
    if (!message) return res.status(400).json({ success: false, error: 'message is required' });
    const apiKey = process.env.GEMINI_API_KEY;
    try {
      const result = await aiAgent.chat({ sessionId: sessionId || 'default', message, context: context || {}, apiKey });
      res.json({ success: true, ...result });
    } catch (err) {
      console.error('[VERA] Chat error:', err.message);
      const fallback = aiAgent.generateSmartVeraResponse({ message, context: context || {} });
      res.json({ success: true, ...fallback });
    }
  });

  app.post('/api/ai/greet', async (req, res) => {
    const { word1, word2, city } = req.body || {};
    const apiKey = process.env.GEMINI_API_KEY;
    try {
      const result = await aiAgent.generateGreeting({ word1, word2, city, apiKey });
      res.json({ success: true, ...result });
    } catch (err) {
      console.error('[VERA] Greet error:', err.message);
      res.json({
        success: true,
        text: `Hey! I am VERA, your TwoWords companion. Ready to explore ${word1 || 'PLAY'} ${word2 || 'GOLF'} in ${city || 'Oakland'}?`,
        action: null,
      });
    }
  });

  app.post('/api/ai/set-key', (req, res) => {
    const ip = req.socket?.remoteAddress || '';
    const isLocal = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
    if (!isLocal) return res.status(403).json({ success: false, error: 'Forbidden: localhost only' });
    const { apiKey } = req.body || {};
    if (!apiKey || typeof apiKey !== 'string') return res.status(400).json({ success: false, error: 'apiKey string required' });
    process.env.GEMINI_API_KEY = apiKey.trim();
    try {
      const envPath = path.join(__dirname, '.env');
      let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
      if (envContent.includes('GEMINI_API_KEY=')) {
        envContent = envContent.replace(/GEMINI_API_KEY=.*/g, 'GEMINI_API_KEY=' + apiKey.trim());
      } else {
        envContent += '\nGEMINI_API_KEY=' + apiKey.trim() + '\n';
      }
      fs.writeFileSync(envPath, envContent, 'utf8');
    } catch (_) {}
    res.json({ success: true, message: 'Gemini API key configured successfully' });
  });

  app.delete('/api/ai/session/:sessionId', (req, res) => {
    aiAgent.clearHistory(req.params.sessionId);
    res.json({ success: true, message: 'Session cleared' });
  });

  // ── TwoWords World & Dashboard Endpoints ──────────────────────────────────
  app.post('/api/world/generate', (req, res) => {
    const { word1, word2, densityMultiplier, densityMode, latitude, longitude } = req.body || {};
    const result = wordEngine.generateWorld({
      word1: word1 || state.database.currentCalibration.ambition.split(' ')[0] || 'PLAY',
      word2: word2 || state.database.currentCalibration.ambition.split(' ')[1] || 'GOLF',
      densityMultiplier: Number(densityMultiplier) || 1.0,
      densityMode: densityMode || 'Balanced (Suburban)',
      lat: Number(latitude) || state.database.currentCalibration.latitude,
      lon: Number(longitude) || state.database.currentCalibration.longitude,
    });
    state.database.currentCalibration.ambition = `${result.world.word1} ${result.world.word2}`;
    wsGateway.broadcastMain({ type: 'WORLD_GENERATED', world: result.world, config: result.config });
    res.json(result);
  });

  app.get('/api/world/codex', (_req, res) => {
    res.json({
      success: true,
      words: `${wordEngine.worldDatabase.activeWorld.word1} · ${wordEngine.worldDatabase.activeWorld.word2}`,
      theme: wordEngine.worldDatabase.activeWorld.theme,
      codex: wordEngine.worldDatabase.activeWorld.codex,
      stats: wordEngine.worldDatabase.playerStats,
    });
  });

  app.post('/api/world/node-action', (req, res) => {
    const { nodeId, choiceId, playerId } = req.body || {};
    if (!nodeId || !choiceId) {
      return res.status(400).json({ success: false, error: 'nodeId and choiceId are required' });
    }
    const outcome = wordEngine.handleNodeAction({ nodeId, choiceId, playerId: playerId || 'Player_1' });
    wsGateway.broadcastMain({ type: 'NODE_ACTION_RESOLVED', outcome });
    res.json(outcome);
  });

  app.get('/api/dashboard/feed', (req, res) => {
    const feedType = req.query.feed || 'live_map';
    const logsData = wordEngine.getLogs(feedType);
    res.json({
      ...logsData,
      databaseSnapshot: {
        activePlayers: state.database.players.size + state.connectedPlayers.size,
        totalPois: state.database.pois.length,
        currentCalibration: state.database.currentCalibration,
        pipelineMetrics: pipeline.getMetrics(),
        worldState: {
          activeWords: `${wordEngine.worldDatabase.activeWorld.word1} ${wordEngine.worldDatabase.activeWorld.word2}`,
          densityMode: wordEngine.worldDatabase.config.densityMode,
          densityMultiplier: wordEngine.worldDatabase.config.densityMultiplier,
          inventoryCount: wordEngine.worldDatabase.playerInventory.length,
          nodesCount: wordEngine.worldDatabase.activeWorld.nodes.length,
        },
      },
    });
  });

  // ── Stripe Payment Endpoints ──────────────────────────────────────────────
  app.get('/api/shop/items', (_req, res) => {
    res.json({ success: true, items: SHOP_ITEMS });
  });

  app.post('/api/payment/create-payment-intent', async (req, res) => {
    if (!stripe) return res.status(503).json({ success: false, error: 'Stripe is not configured (STRIPE_SECRET_KEY missing)' });
    try {
      const { itemId, playerId = 'p3' } = req.body || {};
      const item = SHOP_ITEMS[itemId];
      if (!item) return res.status(400).json({ success: false, error: 'Invalid item ID' });
      const orderRef = createOrderReference();
      const paymentIntent = await stripe.paymentIntents.create({
        amount: item.amount,
        currency: 'usd',
        metadata: { orderRef, itemId, playerId, doubloons: item.doubloons || 0, ship: item.ship || '' },
        description: `TwoWords Store: ${item.name}`,
      });
      res.json({
        success: true,
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amount: item.amount,
        itemName: item.name,
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/payment/create-checkout-session', async (req, res) => {
    if (!stripe) return res.status(503).json({ success: false, error: 'Stripe is not configured (STRIPE_SECRET_KEY missing)' });
    try {
      const { itemId, playerId = 'p3' } = req.body || {};
      const item = SHOP_ITEMS[itemId];
      if (!item) return res.status(400).json({ success: false, error: 'Invalid item ID' });

      const requestOrigin = req.headers.origin;
      if (
        requestOrigin &&
        !config.allowedOrigins.has(requestOrigin) &&
        !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(requestOrigin)
      ) {
        return res.status(403).json({ success: false, error: 'Origin not allowed' });
      }
      const origin = requestOrigin || config.appUrl || `http://localhost:${config.port}`;
      const orderRef = createOrderReference();
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: item.name,
                description: item.doubloons ? `Adds ${item.doubloons} Doubloons to your pirate stash` : item.name,
              },
              unit_amount: item.amount,
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        metadata: { orderRef, itemId, playerId, doubloons: item.doubloons || 0 },
        success_url: `${origin}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?payment=cancelled`,
      });
      res.json({ success: true, url: session.url, sessionId: session.id });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/payment/confirm-order', async (req, res) => {
    if (!stripe) return res.status(503).json({ success: false, error: 'Stripe is not configured (STRIPE_SECRET_KEY missing)' });
    try {
      const { paymentIntentId, sessionId } = req.body || {};
      let object = null;
      let type = '';
      if (paymentIntentId) {
        const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
        if (intent.status !== 'succeeded') return res.status(400).json({ success: false, error: 'Payment not completed' });
        object = intent;
        type = 'payment_intent.succeeded';
      } else if (sessionId) {
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        if (session.payment_status !== 'paid') return res.status(400).json({ success: false, error: 'Payment not completed' });
        object = session;
        type = 'checkout.session.completed';
      }
      if (!object) return res.status(400).json({ success: false, error: 'Missing paymentIntentId or sessionId' });

      // Same idempotent award path as the webhook, so a client confirmation can
      // never double-award an order the webhook already credited.
      const result = await processStripeEvent(
        { id: paymentIntentId || sessionId, type, data: { object } },
        persistence,
        SHOP_ITEMS
      );
      if (result.ignored) return res.status(400).json({ success: false, error: 'Payment not completed' });

      const entry = persistence.findLeaderboardEntry(object.metadata?.playerId);
      res.json({
        success: true,
        message: result.duplicate
          ? 'Purchase already credited.'
          : `Purchase confirmed! Granted ${result.doubloonsAwarded} Doubloons.`,
        duplicate: result.duplicate,
        doubloonsAwarded: result.doubloonsAwarded,
        newTotal: entry ? entry.doubloons : null,
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/payment/charges', async (req, res) => {
    if (!stripe) return res.status(503).json({ success: false, error: 'Stripe is not configured (STRIPE_SECRET_KEY missing)' });
    try {
      const limit = parseInt(req.query.limit, 10) || 10;
      const charges = await stripe.charges.list({ limit });
      res.json({ success: true, data: charges.data });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ── Static Assets & Error Handlers ────────────────────────────────────────
  app.use('/sw.js', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    next();
  });
  app.use('/manifest.json', (_req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    next();
  });
  const jsCacheControl = config.isDev ? 'no-store' : 'public, max-age=31536000, immutable';
  app.use(
    express.static(path.join(projectRoot, 'dist'), {
      setHeaders(res, filePath) {
        if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-store');
        else if (filePath.endsWith('.js') && !filePath.includes('sw.js')) res.setHeader('Cache-Control', jsCacheControl);
        else res.setHeader('Cache-Control', 'public, max-age=86400');
      },
    })
  );
  app.use(
    express.static(path.join(__dirname, 'public'), {
      setHeaders(res) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      },
    })
  );

  app.use((_req, res) => {
    res.status(404).json({ success: false, error: 'Not found' });
  });

  app.use((err, _req, res, _next) => {
    const status = err?.status || err?.statusCode || (err?.message === 'CORS origin not allowed' ? 403 : 500);
    if (status >= 500) console.error('[UnifiedServer] unhandled error:', err);
    res.status(status).json({
      success: false,
      error: status >= 500 ? 'Internal server error' : err?.message || 'Request failed',
    });
  });

  const httpServer = http.createServer(app);
  wsGateway.attachToServer(httpServer);

  let httpsServer = null;
  if (config.enableHttps) {
    try {
      const pems = await getOrGenerateCerts();
      httpsServer = https.createServer({ key: pems.private, cert: pems.cert }, app);
      wsGateway.attachToServer(httpsServer);
      await new Promise((resolve) => {
        httpsServer.once('error', (err) => {
          console.warn(`[TLS] HTTPS port ${config.portSsl} skipped:`, err.message);
          httpsServer = null;
          resolve();
        });
        httpsServer.listen(config.portSsl, () => {
          console.log(`🔒 HTTPS server listening on port ${config.portSsl}`);
          resolve();
        });
      });
    } catch (err) {
      console.warn('[TLS] Could not start HTTPS server:', err.message);
    }
  }

  await new Promise((resolve) => {
    httpServer.listen(config.port, () => {
      const localIP = getLocalIP();
      console.log(`=================================================`);
      console.log(`⚓ TwoWords Unified Server LIVE [${config.instanceId}]`);
      console.log(`🌐 HTTP:     http://localhost:${config.port}`);
      if (httpsServer) console.log(`🔒 HTTPS:    https://${localIP}:${config.portSsl}`);
      console.log(`🔌 WS Fleet: ws://localhost:${config.port}/ws/fleet`);
      console.log(`🔌 WS Main:  ws://localhost:${config.port}/`);
      console.log(`⚙️  Infra:    db=${dbStatus.mode} cache=${cacheStatus.mode} broker=${brokerStatus.mode}`);
      console.log(`=================================================`);
      resolve();
    });
  });

  async function shutdown() {
    await wsGateway.close();
    activityClient.close();
    await broker.close();
    await presenceCache.close();
    await persistence.close();
    if (httpsServer) await new Promise((r) => httpsServer.close(() => r()));
    await new Promise((r) => httpServer.close(() => r()));
  }

  const onSignal = () => {
    shutdown().finally(() => process.exit(0));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  return { app, httpServer, httpsServer, wsGateway, pipeline, broker, persistence, presenceCache, shutdown };
}

module.exports = {
  startUnifiedServer,
};
