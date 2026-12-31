const express = require('express');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer, WebSocket } = require('ws');

// Security & performance middleware
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const selfsigned = require('selfsigned');

// ── Load .env ─────────────────────────────────────────────────────────────────
(function loadEnvFiles() {
  const loadFile = (envPath, { skipKeys = [] } = {}) => {
    try {
      if (!fs.existsSync(envPath)) return;
      fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return;
        const idx = line.indexOf('=');
        if (idx <= 0) return;
        const key = line.slice(0, idx).trim();
        const val = line.slice(idx + 1).trim();
        if (key && !skipKeys.includes(key) && !process.env[key]) {
          process.env[key] = val;
        }
      });
    } catch (_) { }
  };
  loadFile(path.join(__dirname, '.env'));
  // Also load root .env (e.g. STRIPE_SECRET_KEY) without letting legacy PORT=3001 override unified :3001
  loadFile(path.join(__dirname, '..', '.env'), { skipKeys: ['PORT'] });
})();

// ── Stripe Payment Client (Optional — disabled if STRIPE_SECRET_KEY missing) ──
let Stripe = null;
try {
  Stripe = require('stripe');
} catch (err) {
  console.warn('[Stripe] stripe package not available:', err.message);
}
if (!process.env.STRIPE_SECRET_KEY) {
  console.warn('[Stripe] WARNING: STRIPE_SECRET_KEY not set in environment. Stripe payments will return 503.');
}
const stripe = (Stripe && process.env.STRIPE_SECRET_KEY) ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

// ── VERA AI Agent Service ─────────────────────────────────────────────────────
const aiAgent = require('./services/aiAgentService');
const wordEngine = require('./services/wordEngineService');

// ── Self-Signed TLS Cert (enables camera/GPS on mobile over LAN) ─────────────
async function getOrGenerateCerts() {
  const certPath = path.join(__dirname, '.certs');
  const certFile = path.join(certPath, 'cert.pem');
  const keyFile = path.join(certPath, 'key.pem');

  try {
    const stat = fs.statSync(certFile);
    const ageDays = (Date.now() - stat.mtimeMs) / 86400000;
    if (ageDays < 30) {
      console.log('[TLS] Reusing cached self-signed cert');
      return { cert: fs.readFileSync(certFile, 'utf8'), private: fs.readFileSync(keyFile, 'utf8') };
    }
  } catch (_) { }

  const pems = await selfsigned.generate([{ name: 'commonName', value: 'twowords.local' }], { days: 365, keySize: 2048 });
  fs.mkdirSync(certPath, { recursive: true });
  fs.writeFileSync(certFile, pems.cert);
  fs.writeFileSync(keyFile, pems.private);
  console.log('[TLS] Generated new self-signed cert (valid 365 days)');
  return pems;
}

// ── App & Servers ─────────────────────────────────────────────────────────────
const app = express();
const httpServer = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
const wssFleet = new WebSocketServer({ noServer: true });
let httpsServer = null;
let wssSSL = null;

const PORT = Number(process.env.PORT) || 3001;
const PORT_SSL = Number(process.env.PORT_SSL) || 3443;

// keep legacy alias
const server = httpServer;

function getLocalIP() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}

// ── Security Headers ──────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'unpkg.com', 'cdnjs.cloudflare.com', 'maps.googleapis.com', 'maps.gstatic.com'],
      scriptSrcAttr: ["'unsafe-inline'"],  // Allow onclick= handlers in HTML
      styleSrc: ["'self'", "'unsafe-inline'", 'fonts.googleapis.com', 'unpkg.com'],
      fontSrc: ["'self'", 'fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', '*.cartocdn.com', '*.openstreetmap.org', '*.openstreetmap.fr', '*.arcgisonline.com', '*.openfreemap.org', '*.googleapis.com', '*.gstatic.com', 'maps.gstatic.com', 'source.unsplash.com', 'api.qrserver.com'],
      connectSrc: ["'self'", 'ws:', 'wss:', '*.cartocdn.com', '*.overpass-api.de', 'nominatim.openstreetmap.org', '*.arcgisonline.com', '*.openfreemap.org', 'maps.googleapis.com', '*.googleapis.com', 'generativelanguage.googleapis.com', 'en.wikipedia.org'],
      mediaSrc: ["'self'", 'blob:', 'data:'],
      workerSrc: ["'self'", 'blob:'],
      frameSrc: ["'self'", 'www.google.com'],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: null,  // CRITICAL: prevents browser upgrading http://localhost:3001 to https://localhost:3001
    }
  },
  hsts: false,  // Disable HSTS for local dev (was forcing HTTPS redirect)
  crossOriginEmbedderPolicy: false,  // needed for SharedArrayBuffer / camera
}));

// ── CORS ──────────────────────────────────────────────────────────────────────
const ALLOWED_ORIGINS = new Set([
  'http://localhost:3001',
  'https://localhost:3443',
  'http://localhost:5173',
  'https://localhost:5173',
  'http://127.0.0.1:3001',
  'http://127.0.0.1:5173',
]);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || ALLOWED_ORIGINS.has(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return cb(null, true);
    }
    return cb(new Error('CORS origin not allowed'));
  },
  credentials: true,
}));

// ── Compression (Brotli → gzip fallback) ─────────────────────────────────────
app.use(compression({ level: 6, threshold: 1024 }));

// ── Structured HTTP logging ───────────────────────────────────────────────────
app.use(morgan(':method :url :status :res[content-length] - :response-time ms'));

// ── Body Parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '256kb' }));

// ── Rate Limiting ─────────────────────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 60_000,   // 1 minute
  max: 120,           // 2 req/sec average
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests — please slow down.' },
  skip: (req) => req.ip === '::1' || req.ip === '127.0.0.1', // no limit for localhost
});
app.use('/api/', apiLimiter);

// ── Static File Serving ───────────────────────────────────────────────────────
// Service worker must be served from root with no-cache so it updates promptly
app.use('/sw.js', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  next();
});
// Manifest & icons — short cache
app.use('/manifest.json', (req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  next();
});
// JS modules — versioned, long cache in production; no-cache in dev
const isDev = process.env.NODE_ENV !== 'production';
const jsCacheControl = isDev
  ? 'no-store'
  : 'public, max-age=31536000, immutable';

// Serve built Vite bundle (dist/) first so / serves compiled JS instead of raw /src/main.ts
app.use(express.static(path.join(__dirname, '..', 'dist'), {
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store');
    } else if (filePath.endsWith('.js') && !filePath.includes('sw.js')) {
      res.setHeader('Cache-Control', jsCacheControl);
    } else {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }
}));
// Removed express.static(projectRoot) for security (prevents exposing .env, saves, accounts.json)
// Public assets (icons, screenshots, etc.)
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders(res) { res.setHeader('Cache-Control', 'public, max-age=86400'); }
}));


// In-Memory Database
const database = {
  players: new Map(),
  currentCalibration: {
    latitude: 37.804456,
    longitude: -122.271356,
    heading: 45,
    altitude: 15,
    accuracy: 3.5,
    city: "Oakland, CA",
    ambition: "PLAY GOLF",
    timestamp: Date.now()
  },
  activeMatch: {
    name: "Alex M.",
    avatar: "🏌️",
    latitude: 37.8075,
    longitude: -122.2680,
    ambition: "PLAY GOLF"
  },
  pois: [
    { id: '1', title: 'Oakland City Center', category: 'Landmark', latitude: 37.8038, longitude: -122.2730, altitude: 0, icon: '🏛️', color: '#00e5ff' },
    { id: '2', title: 'Fox Theater Oakland', category: 'Culture', latitude: 37.8080, longitude: -122.2705, altitude: 0, icon: '🎭', color: '#a855f7' },
    { id: '3', title: 'Lake Merritt Pergola', category: 'Scenic', latitude: 37.8010, longitude: -122.2590, altitude: 0, icon: '⛵', color: '#00ff99' },
    { id: '4', title: 'Jack London Square', category: 'Landmark', latitude: 37.7945, longitude: -122.2770, altitude: 0, icon: '⚓', color: '#00d4ff' },
    { id: '5', title: 'Grand Lake Theatre', category: 'Culture', latitude: 37.8115, longitude: -122.2478, altitude: 0, icon: '🎬', color: '#ff7043' },
    { id: '6', title: 'Oakland Museum of CA', category: 'Culture', latitude: 37.7986, longitude: -122.2638, altitude: 0, icon: '🎨', color: '#e91e63' },
    { id: '7', title: 'Snow Park Waterfront', category: 'Park', latitude: 37.8055, longitude: -122.2630, altitude: 0, icon: '🌳', color: '#22c55e' }
  ],
  collectibles: [],
  chatMessages: [
    {
      id: 'm1',
      sender: 'Alex M.',
      avatar: '🏌️',
      text: "Hey! I'm waiting near Broadway & 15th St. Ready when you are!",
      timestamp: Date.now() - 120000
    }
  ]
};

// REST API Endpoints

// 1. Health Status
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    service: 'TwoWords GPS Backend',
    uptimeSeconds: Math.floor(process.uptime()),
    activePlayers: database.players.size,
    totalPois: database.pois.length,
    timestamp: new Date().toISOString()
  });
});

// ── Pirate Fleet & Leaderboard Endpoints ─────────────────────────────────────
let pirateLeaderboard = [
  { id: 'p1', name: 'Blackbeard Sam', faction: 'Black Flag Corsairs', doubloons: 4250, ship: 'Queen Anne Revenge', wins: 34 },
  { id: 'p2', name: 'Anne Bonny Jr', faction: 'Kraken Syndicate', doubloons: 3890, ship: 'Crimson Cutter', wins: 29 },
  { id: 'p3', name: 'Captain Dread (You)', faction: 'Black Flag Corsairs', doubloons: 150, ship: 'The Sea Sparrow', wins: 1 },
  { id: 'p4', name: 'Cap\'n Dave', faction: 'Royal Armada', doubloons: 2100, ship: 'Ghost Galleon', wins: 18 },
  { id: 'p5', name: 'Calico Jack', faction: 'Rogue Skiffs', doubloons: 1450, ship: 'Kingston Raider', wins: 11 }
];
const saveFilePath = path.join(__dirname, 'player_save.json');

app.get('/api/leaderboard', (req, res) => {
  pirateLeaderboard.sort((a, b) => b.doubloons - a.doubloons);
  res.json({ success: true, leaderboard: pirateLeaderboard.slice(0, 10) });
});

app.post('/api/save', (req, res) => {
  const playerData = req.body;
  if (!playerData) return res.status(400).json({ error: 'No player data provided' });
  const existing = pirateLeaderboard.find(p => p.id === 'p3');
  if (existing) {
    existing.doubloons = playerData.doubloons || existing.doubloons;
    if (playerData.activeShip) existing.ship = playerData.activeShip.name;
  }
  fs.writeFile(saveFilePath, JSON.stringify(playerData, null, 2), (err) => {
    if (err) return res.status(500).json({ error: 'Failed to write save' });
    res.json({ success: true, message: 'Game progress saved' });
  });
});

// GET /api/activities/local - Ranked Two-Words quests near player GPS
app.get('/api/activities/local', (req, res) => {
  const lat = Number(req.query.lat) || gpsLockState.lat;
  const lon = Number(req.query.lng ?? req.query.lon) || gpsLockState.lon;
  const wordA = String(req.query.word_a || 'crimson').toLowerCase();
  const wordB = String(req.query.word_b || 'tide').toLowerCase();
  const activities = [
    {
      id: `quest-${wordA}-${wordB}-1`,
      title: `${wordA} ${wordB} Harbor Recon`,
      activity: `${wordA} ${wordB} Harbor Recon`,
      venue: 'Harbor Beacon',
      description: `Sail to the ${wordA} ${wordB} beacon and log a live GPS discovery.`,
      category: 'exploration',
      lat: lat + 0.0007,
      lon: lon + 0.0006,
      distance_m: 95,
      score: 0.96,
      reward_doubloons: 25
    },
    {
      id: `quest-${wordA}-${wordB}-2`,
      title: `Submerged ${wordA} Street Survey`,
      activity: `Submerged ${wordA} Street Survey`,
      venue: 'Sunken Corridor',
      description: `Chart the sunken ${wordA} corridor beneath the waves.`,
      category: 'cartography',
      lat: lat - 0.0005,
      lon: lon + 0.0008,
      distance_m: 110,
      score: 0.91,
      reward_doubloons: 25
    }
  ];
  res.json({ success: true, word_a: wordA, word_b: wordB, activities, matches: [] });
});

app.get('/api/load', (req, res) => {
  if (!fs.existsSync(saveFilePath)) return res.json({ success: false, message: 'No save exists' });
  fs.readFile(saveFilePath, 'utf8', (err, data) => {
    if (err) return res.status(500).json({ error: 'Failed to read save' });
    try {
      res.json({ success: true, data: JSON.parse(data) });
    } catch (e) {
      res.status(500).json({ error: 'Corrupt save file' });
    }
  });
});

// ── Live Active Fleet, Events & Bottle Radio ─────────────────────────────────
const activeFleetRegistry = new Map();
const fleetMessageLog = [];
const activeFleetEvents = new Map();
const connectedPlayers = new Map();

const EVENT_TEMPLATES = [
  { kind: 'kraken', title: 'The Abyssal Kraken', hp: 300, reward: 500, altitude: 2.0, radiusMeters: 180 },
  { kind: 'convoy', title: 'Royal Armada Gold Convoy', hp: 200, reward: 350, altitude: 0.0, radiusMeters: 220 },
  { kind: 'sky_galleon', title: 'Sky Galleon Treasure Drop', hp: 150, reward: 275, altitude: 35.0, radiusMeters: 150 },
  { kind: 'ghost_ship', title: 'Flying Dutchman Raid', hp: 250, reward: 420, altitude: 4.0, radiusMeters: 200 }
];

function broadcastFleet(message, excludeId = null) {
  const payload = JSON.stringify(message);
  for (const [id, player] of connectedPlayers) {
    if (id !== excludeId && player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(payload);
    }
  }
}

function pushFleetMessage(entry) {
  fleetMessageLog.push(entry);
  if (fleetMessageLog.length > 100) fleetMessageLog.shift();
}

function ensureDefaultFleetEvents(centerLat = 37.804456, centerLng = -122.271356) {
  const now = Date.now();
  for (const [id, ev] of activeFleetEvents.entries()) {
    if (ev.expiresAt <= now || (ev.hp <= 0 && now - ev.updatedAt > 10000)) {
      activeFleetEvents.delete(id);
    }
  }
  let idx = 0;
  while (activeFleetEvents.size < 3 && idx < EVENT_TEMPLATES.length) {
    const tpl = EVENT_TEMPLATES[(Math.floor(now / 60000) + idx) % EVENT_TEMPLATES.length];
    const angle = (idx * 2.1) + (now % 100) * 0.01;
    const offset = 0.0022 + idx * 0.0008;
    const id = `evt_${tpl.kind}_${now}_${idx}`;
    activeFleetEvents.set(id, {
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
      expiresAt: now + 15 * 60 * 1000
    });
    idx++;
  }
}

// POST /api/fleet/sync - Push player GPS and retrieve nearby ships/rivals + active events
app.post('/api/fleet/sync', (req, res) => {
  const {
    playerId = 'p3',
    name = 'Captain Dread',
    lat,
    lng,
    altitude = 0,
    heading = 0,
    ship = 'The Sea Sparrow',
    faction = 'Black Flag Corsairs',
    platform = 'web'
  } = req.body || {};

  if (typeof lat === 'number' && typeof lng === 'number') {
    activeFleetRegistry.set(playerId, {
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
      lastSeen: Date.now()
    });
  }

  const now = Date.now();
  for (const [id, entry] of activeFleetRegistry.entries()) {
    if (now - entry.lastSeen > 120000 && id !== playerId) {
      activeFleetRegistry.delete(id);
    }
  }

  const peerMap = new Map();
  for (const [id, entry] of activeFleetRegistry.entries()) {
    if (id !== playerId) peerMap.set(id, entry);
  }
  for (const [id, conn] of connectedPlayers.entries()) {
    if (id !== playerId && conn.data) {
      peerMap.set(id, {
        ...conn.data,
        platform: conn.data.platform || 'ws',
        type: 'player_ship'
      });
    }
  }

  ensureDefaultFleetEvents(
    typeof lat === 'number' ? lat : 37.804456,
    typeof lng === 'number' ? lng : -122.271356
  );

  const nearbyPeers = Array.from(peerMap.values());
  const myMessages = fleetMessageLog.filter(m => !m.targetId || m.targetId === playerId || m.senderId === playerId).slice(-20);

  res.json({
    success: true,
    count: nearbyPeers.length,
    peers: nearbyPeers,
    events: Array.from(activeFleetEvents.values()).filter(e => e.hp > 0),
    messages: myMessages
  });
});

// GET /api/fleet/events - List active multiplayer fleet world events
app.get('/api/fleet/events', (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  ensureDefaultFleetEvents(
    Number.isFinite(lat) ? lat : 37.804456,
    Number.isFinite(lng) ? lng : -122.271356
  );
  const events = Array.from(activeFleetEvents.values()).filter(e => e.hp > 0);
  res.json({ success: true, count: events.length, events });
});

// POST /api/fleet/events/spawn - Spawn a custom world event and broadcast to fleet
app.post('/api/fleet/events/spawn', (req, res) => {
  const {
    kind = 'kraken',
    title = 'The Abyssal Kraken',
    lat = 37.804456,
    lng = -122.271356,
    altitude = 0,
    hp = 250,
    reward = 400,
    radiusMeters = 180
  } = req.body || {};

  const now = Date.now();
  const ev = {
    id: `evt_${kind}_${now}`,
    kind,
    title,
    lat: Number(lat),
    lng: Number(lng),
    altitude: Number(altitude) || 0,
    hp: Number(hp) || 250,
    maxHp: Number(hp) || 250,
    reward: Number(reward) || 400,
    radiusMeters: Number(radiusMeters) || 180,
    participants: [],
    createdAt: now,
    updatedAt: now,
    expiresAt: now + 15 * 60 * 1000
  };

  activeFleetEvents.set(ev.id, ev);
  broadcastFleet({ type: 'fleet_event_spawned', event: ev });
  res.json({ success: true, event: ev });
});

// POST /api/fleet/events/engage - Deal damage to an active fleet event (Web or Unity AR)
app.post('/api/fleet/events/engage', (req, res) => {
  const { eventId, playerId = 'p3', playerName = 'Captain Dread', damage = 35 } = req.body || {};
  const ev = activeFleetEvents.get(eventId);
  if (!ev) {
    return res.status(404).json({ success: false, error: 'Fleet event not found or expired' });
  }
  if (ev.hp <= 0) {
    return res.json({ success: false, error: 'Fleet event already defeated', event: ev });
  }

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
    const lb = pirateLeaderboard.find(p => p.id === playerId);
    if (lb) {
      lb.doubloons += doubloonsAwarded;
      lb.wins += 1;
    }
    broadcastFleet({
      type: 'fleet_event_completed',
      eventId: ev.id,
      title: ev.title,
      victorId: playerId,
      victorName: playerName,
      reward: doubloonsAwarded
    });
  } else {
    broadcastFleet({
      type: 'fleet_event_updated',
      event: ev,
      attackerId: playerId,
      attackerName: playerName,
      damage: dmg
    });
  }

  res.json({
    success: true,
    defeated,
    damageDealt: dmg,
    doubloonsAwarded,
    event: ev
  });
});

// POST /api/fleet/message - Hail a captain or broadcast in spatial bottle radio
app.post('/api/fleet/message', (req, res) => {
  const { senderId = 'p3', senderName = 'Captain Dread', targetId, targetName, text, type = 'parley' } = req.body || {};
  if (!text || !text.trim()) {
    return res.status(400).json({ success: false, error: 'Message cannot be empty' });
  }

  const msg = {
    id: 'msg_' + Date.now(),
    senderId,
    senderName,
    targetId: targetId || null,
    targetName: targetName || 'All Vessels in Range',
    text: text.trim().substring(0, 160),
    type,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };

  pushFleetMessage(msg);
  res.json({ success: true, message: msg });
});

// POST /api/fleet/loot - Attempt to rob / plunder cargo from another ship
app.post('/api/fleet/loot', (req, res) => {
  const { victimName = 'Merchant Vessel' } = req.body || {};
  const stolen = Math.floor(Math.random() * 45) + 15; // 15 - 60 doubloons

  pushFleetMessage({
    id: 'msg_' + Date.now(),
    senderId: 'SYSTEM',
    senderName: '🏴‍☠️ Sea Watch',
    targetId: null,
    targetName: 'High Seas',
    text: `Captain Dread successfully raided ${victimName} and plundered ${stolen} Doubloons!`,
    type: 'heist_alert',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });

  res.json({ success: true, stolen, message: `Heist successful! Plundered ${stolen} doubloons!` });
});

// GET /api/fleet/online - Current online player count
app.get('/api/fleet/online', (req, res) => {
  const players = [];
  for (const [id, p] of connectedPlayers) {
    players.push({ id, name: p.data.name, ship: p.data.ship, faction: p.data.faction });
  }
  res.json({ success: true, count: players.length, players });
});

// ── Shop & Stripe Payment Endpoints ──────────────────────────────────────────
const SHOP_ITEMS = {
  doubloons_500: { name: 'Pouch of 500 Doubloons', amount: 499, doubloons: 500 },
  doubloons_1200: { name: 'Chest of 1,200 Doubloons', amount: 999, doubloons: 1200 },
  doubloons_3001: { name: 'Captain\'s Hoard (3,000 Doubloons)', amount: 1999, doubloons: 3001 },
  ship_black_pearl: { name: 'Black Pearl Legendary Vessel', amount: 1499, ship: 'Black Pearl', doubloons: 1000 }
};

function requireStripe(res) {
  if (!stripe) {
    res.status(503).json({
      success: false,
      error: 'Stripe payments are unavailable (STRIPE_SECRET_KEY is not configured).'
    });
    return false;
  }
  return true;
}

// GET /api/shop/items - Available purchasable items
app.get('/api/shop/items', (req, res) => {
  res.json({ success: true, items: SHOP_ITEMS });
});

// POST /api/payment/create-payment-intent
app.post('/api/payment/create-payment-intent', async (req, res) => {
  if (!requireStripe(res)) return;
  try {
    const { itemId, playerId = 'p3' } = req.body || {};
    const item = SHOP_ITEMS[itemId];
    if (!item) {
      return res.status(400).json({ success: false, error: 'Invalid item ID' });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: item.amount,
      currency: 'usd',
      metadata: {
        itemId,
        playerId,
        doubloons: item.doubloons || 0,
        ship: item.ship || ''
      },
      description: `TwoWords Store: ${item.name}`
    });

    res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: item.amount,
      itemName: item.name
    });
  } catch (error) {
    console.error('[Stripe] create-payment-intent error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/payment/create-checkout-session
app.post('/api/payment/create-checkout-session', async (req, res) => {
  if (!requireStripe(res)) return;
  try {
    const { itemId, playerId = 'p3' } = req.body || {};
    const item = SHOP_ITEMS[itemId];
    if (!item) {
      return res.status(400).json({ success: false, error: 'Invalid item ID' });
    }

    const origin = req.headers.origin || `http://localhost:${PORT}`;
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: item.name,
              description: item.doubloons ? `Adds ${item.doubloons} Doubloons to your pirate stash` : item.name
            },
            unit_amount: item.amount
          },
          quantity: 1
        }
      ],
      mode: 'payment',
      metadata: {
        itemId,
        playerId,
        doubloons: item.doubloons || 0
      },
      success_url: `${origin}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?payment=cancelled`
    });

    res.json({ success: true, url: session.url, sessionId: session.id });
  } catch (error) {
    console.error('[Stripe] create-checkout-session error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/payment/confirm-order
app.post('/api/payment/confirm-order', async (req, res) => {
  if (!requireStripe(res)) return;
  try {
    const { paymentIntentId, sessionId } = req.body || {};
    let metadata = null;
    let isPaid = false;

    if (paymentIntentId) {
      const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
      isPaid = intent.status === 'succeeded';
      metadata = intent.metadata;
    } else if (sessionId) {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      isPaid = session.payment_status === 'paid';
      metadata = session.metadata;
    }

    if (!isPaid || !metadata) {
      return res.status(400).json({ success: false, error: 'Payment not completed' });
    }

    const doubloonBonus = parseInt(metadata.doubloons, 10) || 0;
    const existing = pirateLeaderboard.find(p => p.id === metadata.playerId);
    if (existing && doubloonBonus > 0) {
      existing.doubloons += doubloonBonus;
    }

    res.json({
      success: true,
      message: `Purchase confirmed! Granted ${doubloonBonus} doubloons.`,
      doubloonsAwarded: doubloonBonus,
      newTotal: existing ? existing.doubloons : null
    });
  } catch (error) {
    console.error('[Stripe] confirm-order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/payment/charges - List recent charges for testing / audit
app.get('/api/payment/charges', async (req, res) => {
  if (!requireStripe(res)) return;
  try {
    const limit = parseInt(req.query.limit, 10) || 10;
    const charges = await stripe.charges.list({ limit });
    res.json({ success: true, data: charges.data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 1b. Real 3D Geographic Buildings (Cached Oakland + Dynamic Overpass)
app.get('/api/buildings', (req, res) => {
  // NB: use Number.isFinite, not `||` — a legitimate 0 latitude/longitude must not
  // fall back to the calibration default.
  const rawLat = Number(req.query.lat);
  const rawLon = Number(req.query.lon);
  const reqLat = Number.isFinite(rawLat) ? rawLat : database.currentCalibration.latitude;
  const reqLon = Number.isFinite(rawLon) ? rawLon : database.currentCalibration.longitude;
  const radius = parseInt(req.query.radius) || 450;

  // If near Oakland calibration center (~1.5km), return high-speed cached real buildings
  const dLat = Math.abs(reqLat - 37.804456);
  const dLon = Math.abs(reqLon - (-122.271356));
  if (dLat < 0.02 && dLon < 0.02) {
    try {
      const bldgsPath = path.join(__dirname, 'oakland_buildings.json');
      if (fs.existsSync(bldgsPath)) {
        const buildings = JSON.parse(fs.readFileSync(bldgsPath, 'utf8'));
        return res.json({ success: true, count: buildings.length, source: 'cached_oakland', buildings });
      }
    } catch (err) {
      console.warn('Error reading oakland_buildings.json:', err.message);
    }
  }

  // Live Overpass API fallback for other GPS locations
  try {
    const query = `[out:json][timeout:15];way["building"](around:${radius},${reqLat},${reqLon});out center geom tags 60;`;
    const overpassUrl = 'https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query);

    https.get(overpassUrl, { headers: { 'User-Agent': 'TwoWords-AR/1.0' } }, apiRes => {
      let data = '';
      apiRes.on('data', chunk => data += chunk);
      apiRes.on('end', () => {
        try {
          const json = JSON.parse(data);
          const buildings = (json.elements || []).map(el => {
            const center = el.center || (el.geometry && el.geometry.length > 0 ? {
              lat: el.geometry.reduce((a, p) => a + p.lat, 0) / el.geometry.length,
              lon: el.geometry.reduce((a, p) => a + p.lon, 0) / el.geometry.length
            } : null);
            const tags = el.tags || {};
            const levels = parseFloat(tags['building:levels']) || (tags.height ? parseFloat(tags.height) / 3.5 : null);
            const height = parseFloat(tags.height) || (levels ? levels * 3.6 : (15 + ((el.id * 17) % 45)));
            return {
              id: el.id,
              name: tags.name || (tags['addr:street'] ? `${tags['addr:housenumber'] || ''} ${tags['addr:street']}`.trim() : null),
              type: tags.building || 'yes',
              lat: center ? center.lat : null,
              lon: center ? center.lon : null,
              height: Math.round(height * 10) / 10,
              levels: levels ? Math.round(levels) : Math.round(height / 3.5),
              geometry: el.geometry ? el.geometry.slice(0, 16) : null
            };
          }).filter(b => b.lat && b.lon);
          res.json({ success: true, count: buildings.length, source: 'overpass_live', buildings });
        } catch (e) {
          res.status(500).json({ success: false, error: 'Failed to parse Overpass response' });
        }
      });
    }).on('error', e => {
      res.status(500).json({ success: false, error: e.message });
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// 1c. Google Maps Routes API Proxy (Turn-by-Turn Navigation & Polyline)
app.post('/api/routes', (req, res) => {
  const apiKey = req.headers['x-goog-api-key'] || req.query.key || process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return res.status(401).json({ success: false, error: 'Google Maps API key is required. Set GOOGLE_MAPS_API_KEY or send via X-Goog-Api-Key header.' });
  }

  const { origin, destination, travelMode = 'WALK' } = req.body;
  if (!origin || !destination) {
    return res.status(400).json({ success: false, error: 'Origin and destination { lat, lon } are required.' });
  }

  try {
    const postData = JSON.stringify({
      origin: {
        location: {
          latLng: {
            latitude: Number(origin.lat),
            longitude: Number(origin.lon)
          }
        }
      },
      destination: {
        location: {
          latLng: {
            latitude: Number(destination.lat),
            longitude: Number(destination.lon)
          }
        }
      },
      travelMode: travelMode,
      routingPreference: travelMode === 'DRIVE' ? 'TRAFFIC_AWARE' : undefined,
      computeAlternativeRoutes: false,
      languageCode: 'en-US',
      units: 'METRIC'
    });

    const options = {
      hostname: 'routes.googleapis.com',
      port: 443,
      path: '/directions/v2:computeRoutes',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.steps'
      }
    };

    const gReq = https.request(options, gRes => {
      let data = '';
      gRes.on('data', chunk => data += chunk);
      gRes.on('end', () => {
        try {
          const json = JSON.parse(data);
          res.json({ success: true, data: json });
        } catch (e) {
          res.status(500).json({ success: false, error: 'Failed to parse Routes API response' });
        }
      });
    });

    gReq.on('error', e => {
      res.status(500).json({ success: false, error: e.message });
    });

    gReq.write(postData);
    gReq.end();
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 1d. Unified Geocoding API Proxy (Nominatim ?q= + Google Maps Geocoding ?address= / ?lat=&lon=)
app.get('/api/geocode', async (req, res) => {
  const { q, address, lat, lon } = req.query;

  // Nominatim search (?q=...)
  if (q) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'TwoWords-Backend/1.0' }
      });
      if (!response.ok) {
        return res.status(response.status).json({ error: 'Geocoding upstream error', status: response.status });
      }
      const data = await response.json();
      return res.json(data);
    } catch (err) {
      return res.status(500).json({ error: 'Geocoding failed', message: err.message });
    }
  }

  // Google Maps Geocoding (?address=... or ?lat=...&lon=...)
  if (address || (lat && lon)) {
    const apiKey = req.headers['x-goog-api-key'] || req.query.key || process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      return res.status(401).json({ success: false, error: 'Google Maps API key is required. Set GOOGLE_MAPS_API_KEY or send via X-Goog-Api-Key header.' });
    }

    const targetUrl = address
      ? `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${encodeURIComponent(apiKey)}`
      : `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(lat)},${encodeURIComponent(lon)}&key=${encodeURIComponent(apiKey)}`;

    return https.get(targetUrl, gRes => {
      let data = '';
      gRes.on('data', chunk => data += chunk);
      gRes.on('end', () => {
        try {
          const json = JSON.parse(data);
          res.json({ success: true, data: json });
        } catch (e) {
          res.status(500).json({ success: false, error: 'Failed to parse Geocoding response' });
        }
      });
    }).on('error', e => {
      res.status(500).json({ success: false, error: e.message });
    });
  }

  return res.status(400).json({
    success: false,
    error: 'Provide "q" (Nominatim) or "address" / "lat" & "lon" (Google Geocoding) query parameters.'
  });
});

// 1e. Reverse Geocoding (OpenStreetMap Nominatim + Google Maps fallback)
app.get('/api/reverse-geocode', (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lon = parseFloat(req.query.lon);
  if (isNaN(lat) || isNaN(lon)) {
    return res.status(400).json({ success: false, error: 'Provide lat and lon query parameters.' });
  }

  const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=14&addressdetails=1`;
  https.get(nominatimUrl, { headers: { 'User-Agent': 'TwoWords-AR-GPS/1.0 (contact: support@twowords.app)' } }, apiRes => {
    let data = '';
    apiRes.on('data', chunk => data += chunk);
    apiRes.on('end', () => {
      try {
        const json = JSON.parse(data);
        const addr = json.address || {};
        const city = addr.city || addr.town || addr.municipality || addr.village || addr.suburb || addr.hamlet || addr.county || 'Local Area';
        const state = addr.state || addr.region || addr.country_code?.toUpperCase() || '';
        const country = addr.country || '';
        const formatted = state ? `${city}, ${state}` : `${city}, ${country}`;
        res.json({ success: true, city: formatted, details: addr, displayName: json.display_name });
      } catch (e) {
        res.json({ success: true, city: `${lat.toFixed(4)}°, ${lon.toFixed(4)}°` });
      }
    });
  }).on('error', e => {
    res.json({ success: true, city: `${lat.toFixed(4)}°, ${lon.toFixed(4)}°` });
  });
});


// 2. Get all POIs
app.get('/api/pois', (req, res) => {
  res.json({ success: true, count: database.pois.length, pois: database.pois });
});

// 3. Create a new custom POI
app.post('/api/pois', (req, res) => {
  const { title, category, latitude, longitude, altitude } = req.body;
  if (!title || latitude === undefined || longitude === undefined) {
    return res.status(400).json({ success: false, error: 'Missing title or coordinates.' });
  }

  const newPoi = {
    id: 'poi_' + Date.now(),
    title,
    category: category || 'Custom',
    latitude: Number(latitude),
    longitude: Number(longitude),
    altitude: Number(altitude) || 0
  };

  database.pois.push(newPoi);
  broadcastToAll({ type: 'NEW_POI', poi: newPoi });

  res.status(201).json({ success: true, poi: newPoi });
});

// 4. Get active players
app.get('/api/players', (req, res) => {
  const playersList = Array.from(database.players.values());
  res.json({ success: true, count: playersList.length, players: playersList });
});

// 5. Update player location and stats
app.post('/api/player/update', (req, res) => {
  const { playerId, latitude, longitude, altitude, heading, score, level, mode } = req.body;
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
    lastSeen: Date.now()
  };

  database.players.set(id, playerData);
  broadcastToAll({ type: 'PLAYER_UPDATE', player: playerData });

  res.json({ success: true, player: playerData });
});

// 6. Live GPS Calibration Endpoint
app.post('/api/gps/calibrate', (req, res) => {
  const { latitude, longitude, heading, altitude, accuracy, ambition, city, matchLat, matchLon, matchName, matchAvatar } = req.body;

  if (latitude !== undefined && longitude !== undefined) {
    database.currentCalibration.latitude = Number(latitude);
    database.currentCalibration.longitude = Number(longitude);
  }
  if (city) database.currentCalibration.city = String(city);
  if (heading !== undefined) database.currentCalibration.heading = Number(heading);
  if (altitude !== undefined) database.currentCalibration.altitude = Number(altitude);
  if (accuracy !== undefined) database.currentCalibration.accuracy = Number(accuracy);
  if (ambition) database.currentCalibration.ambition = ambition.toUpperCase();
  database.currentCalibration.timestamp = Date.now();

  // If match destination provided or needs recalculation
  if (matchLat !== undefined && matchLon !== undefined) {
    database.activeMatch = {
      name: matchName || 'Alex M.',
      avatar: matchAvatar || '🏌️',
      latitude: Number(matchLat),
      longitude: Number(matchLon),
      ambition: database.currentCalibration.ambition
    };
  } else {
    // Generate default match ~350m ahead along current heading
    const rad = ((database.currentCalibration.heading || 0) * Math.PI) / 180;
    const distOffset = 0.003; // ~330m
    database.activeMatch = {
      name: matchName || 'Alex M.',
      avatar: matchAvatar || '🏌️',
      latitude: database.currentCalibration.latitude + Math.cos(rad) * distOffset,
      longitude: database.currentCalibration.longitude + Math.sin(rad) * distOffset,
      ambition: database.currentCalibration.ambition
    };
  }

  // Broadcast to all connected web and Unity clients
  broadcastToAll({
    type: 'GPS_CALIBRATE',
    player: {
      latitude: database.currentCalibration.latitude,
      longitude: database.currentCalibration.longitude,
      heading: database.currentCalibration.heading,
      altitude: database.currentCalibration.altitude,
      ambition: database.currentCalibration.ambition
    },
    destLat: database.activeMatch.latitude,
    destLon: database.activeMatch.longitude,
    matchName: database.activeMatch.name,
    matchAvatar: database.activeMatch.avatar
  });

  broadcastToAll({
    type: 'MATCH_DESTINATION',
    latitude: database.activeMatch.latitude,
    longitude: database.activeMatch.longitude,
    name: database.activeMatch.name,
    avatar: database.activeMatch.avatar
  });

  console.log(`[GPS Calibrate] Position calibrated: (${database.currentCalibration.latitude}, ${database.currentCalibration.longitude}) @ ${database.currentCalibration.heading}° | Match: ${database.activeMatch.name}`);

  res.json({
    success: true,
    calibration: database.currentCalibration,
    activeMatch: database.activeMatch
  });
});

// 7. Get Current Calibrated State  (also aliased as /api/gps/lock)
app.get('/api/gps/current', (req, res) => {
  res.json({
    success: true,
    calibration: database.currentCalibration,
    activeMatch: database.activeMatch
  });
});
app.get('/api/gps/lock', (req, res) => {
  res.json({
    success: true,
    locked: true,
    calibration: database.currentCalibration,
    activeMatch: database.activeMatch
  });
});

// 8. Set Two Words Ambition
app.post('/api/ambitions', (req, res) => {
  const { words } = req.body;
  if (!words) return res.status(400).json({ error: 'Field "words" required' });

  database.currentCalibration.ambition = words.trim().toUpperCase();
  const rad = ((database.currentCalibration.heading || 0) * Math.PI) / 180;
  database.activeMatch = {
    name: 'Alex M.',
    avatar: '🏌️',
    latitude: database.currentCalibration.latitude + Math.cos(rad) * 0.003,
    longitude: database.currentCalibration.longitude + Math.sin(rad) * 0.003,
    ambition: database.currentCalibration.ambition
  };

  broadcastToAll({
    type: 'MATCH_DESTINATION',
    latitude: database.activeMatch.latitude,
    longitude: database.activeMatch.longitude,
    name: database.activeMatch.name,
    avatar: database.activeMatch.avatar
  });

  res.json({ success: true, ambition: database.currentCalibration.ambition, match: database.activeMatch });
});

// 9. Discover Nearby Users
app.get('/api/discover/nearby', (req, res) => {
  const nearby = [
    database.activeMatch,
    {
      name: 'Elena R.',
      avatar: '🍜',
      latitude: database.currentCalibration.latitude + 0.002,
      longitude: database.currentCalibration.longitude - 0.0015,
      ambition: database.currentCalibration.ambition
    },
    {
      name: 'Marcus K.',
      avatar: '☕',
      latitude: database.currentCalibration.latitude - 0.0025,
      longitude: database.currentCalibration.longitude + 0.002,
      ambition: database.currentCalibration.ambition
    }
  ];
  res.json({ success: true, matches: nearby });
});

// 11. Get Chat Messages
app.get('/api/chat/messages', (req, res) => {
  res.json({ success: true, count: (database.chatMessages || []).length, messages: database.chatMessages || [] });
});

// 12. Send Chat Message
app.post('/api/chat/messages', (req, res) => {
  const { sender, avatar, text } = req.body;
  if (!text) return res.status(400).json({ error: 'Text is required' });
  const newMsg = {
    id: 'm_' + Date.now(),
    sender: sender || 'You',
    avatar: avatar || '🎯',
    text: text.trim(),
    timestamp: Date.now()
  };
  if (!database.chatMessages) database.chatMessages = [];
  database.chatMessages.push(newMsg);
  broadcastToAll({ type: 'CHAT_MESSAGE', message: newMsg });
  res.json({ success: true, message: newMsg });
});

// 13. VERA AI Agent Chat Endpoint
// POST /api/ai/chat  { sessionId, message, context:{word1,word2,city,arMode,matchName,distToMatch} }
app.post('/api/ai/chat', async (req, res) => {
  const { sessionId, message, context } = req.body;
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

// POST /api/ai/greet  { word1, word2, city }
app.post('/api/ai/greet', async (req, res) => {
  const { word1, word2, city } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;
  try {
    const result = await aiAgent.generateGreeting({ word1, word2, city, apiKey });
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('[VERA] Greet error:', err.message);
    res.json({
      success: true,
      text: 'Hey! I am VERA, your TwoWords companion. Ready to explore ' + (word1 || 'PLAY') + ' ' + (word2 || 'GOLF') + ' in ' + (city || 'Oakland') + '? Ask me for instructional videos, courses, or directions!',
      action: null
    });
  }
});

// POST /api/ai/set-key { apiKey } — restricted to loopback (localhost) callers only
app.post('/api/ai/set-key', (req, res) => {
  const ip = req.socket?.remoteAddress || '';
  const isLocal = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  if (!isLocal) return res.status(403).json({ success: false, error: 'Forbidden: localhost only' });
  const { apiKey } = req.body;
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
  } catch (e) { }
  res.json({ success: true, message: 'Gemini API key configured successfully' });
});

// DELETE /api/ai/session/:id  — clear history
app.delete('/api/ai/session/:sessionId', (req, res) => {
  aiAgent.clearHistory(req.params.sessionId);
  res.json({ success: true, message: 'Session cleared' });
});

// ============================================================
// 14. TWO WORDS INTERACTION & STATE MATRIX API ENDPOINTS
// ============================================================
// POST /api/world/generate  — Landing / Initialization Page (/init)
app.post('/api/world/generate', (req, res) => {
  const { word1, word2, densityMultiplier, densityMode, latitude, longitude } = req.body;
  const result = wordEngine.generateWorld({
    word1: word1 || database.currentCalibration.ambition.split(' ')[0] || 'PLAY',
    word2: word2 || database.currentCalibration.ambition.split(' ')[1] || 'GOLF',
    densityMultiplier: Number(densityMultiplier) || 1.0,
    densityMode: densityMode || 'Balanced (Suburban)',
    lat: Number(latitude) || database.currentCalibration.latitude,
    lon: Number(longitude) || database.currentCalibration.longitude
  });

  // Update server active ambition & calibration
  database.currentCalibration.ambition = `${result.world.word1} ${result.world.word2}`;
  broadcastToAll({
    type: 'WORLD_GENERATED',
    world: result.world,
    config: result.config
  });

  res.json(result);
});

// GET /api/world/codex  — Active Map View (/world) HUD Menu
app.get('/api/world/codex', (req, res) => {
  res.json({
    success: true,
    words: `${wordEngine.worldDatabase.activeWorld.word1} · ${wordEngine.worldDatabase.activeWorld.word2}`,
    theme: wordEngine.worldDatabase.activeWorld.theme,
    codex: wordEngine.worldDatabase.activeWorld.codex,
    stats: wordEngine.worldDatabase.playerStats
  });
});

// POST /api/world/node-action  — Contextual POI Choice Dropdown (/world)
app.post('/api/world/node-action', (req, res) => {
  const { nodeId, choiceId, playerId } = req.body;
  if (!nodeId || !choiceId) {
    return res.status(400).json({ success: false, error: 'nodeId and choiceId are required' });
  }

  const outcome = wordEngine.handleNodeAction({ nodeId, choiceId, playerId: playerId || 'Player_1' });

  // Broadcast node event so visual path and inventory update across all clients
  broadcastToAll({
    type: 'NODE_ACTION_RESOLVED',
    outcome
  });

  res.json(outcome);
});

// GET /api/dashboard/feed  — System & Logs Dashboard (/dashboard)
app.get('/api/dashboard/feed', (req, res) => {
  const feedType = req.query.feed || 'live_map';
  const logsData = wordEngine.getLogs(feedType);
  res.json({
    ...logsData,
    databaseSnapshot: {
      activePlayers: database.players.size,
      totalPois: database.pois.length,
      currentCalibration: database.currentCalibration,
      worldState: {
        activeWords: `${wordEngine.worldDatabase.activeWorld.word1} ${wordEngine.worldDatabase.activeWorld.word2}`,
        densityMode: wordEngine.worldDatabase.config.densityMode,
        densityMultiplier: wordEngine.worldDatabase.config.densityMultiplier,
        inventoryCount: wordEngine.worldDatabase.playerInventory.length,
        nodesCount: wordEngine.worldDatabase.activeWorld.nodes.length
      }
    }
  });
});

// Real-Time WebSocket Server
function attachWSHandlers(wsServer) {
  if (wsServer) {
    wsServer.on('connection', handleWSConnection);
  }
}

function handleWSConnection(ws, req) {
  console.log('[WebSocket] Client connected from ' + req.socket.remoteAddress);

  // Send full state snapshot on connect
  ws.send(JSON.stringify({
    type: 'INIT_STATE',
    pois: database.pois,
    players: Array.from(database.players.values()),
    calibration: database.currentCalibration,
    activeMatch: database.activeMatch,
    messages: database.chatMessages || []
  }));

  ws.send(JSON.stringify({
    type: 'GPS_CALIBRATE',
    player: {
      latitude: database.currentCalibration.latitude,
      longitude: database.currentCalibration.longitude,
      heading: database.currentCalibration.heading,
      altitude: database.currentCalibration.altitude,
      ambition: database.currentCalibration.ambition
    },
    destLat: database.activeMatch.latitude,
    destLon: database.activeMatch.longitude,
    matchName: database.activeMatch.name,
    matchAvatar: database.activeMatch.avatar
  }));

  ws.send(JSON.stringify({
    type: 'MATCH_DESTINATION',
    latitude: database.activeMatch.latitude,
    longitude: database.activeMatch.longitude,
    name: database.activeMatch.name,
    avatar: database.activeMatch.avatar
  }));

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      if (data.type === 'PLAYER_MOVE') {
        const id = data.playerId || 'Player_1';
        database.players.set(id, { ...data, lastSeen: Date.now() });
        broadcastToAll({ type: 'PLAYER_UPDATE', player: data }, ws);
      } else if (data.type === 'GPS_CALIBRATE' || data.type === 'LIVE_WALK_STEP') {
        if (data.player) {
          database.currentCalibration.latitude = Number(data.player.latitude) || database.currentCalibration.latitude;
          database.currentCalibration.longitude = Number(data.player.longitude) || database.currentCalibration.longitude;
          if (data.player.city) database.currentCalibration.city = String(data.player.city);
          if (data.player.heading !== undefined) database.currentCalibration.heading = Number(data.player.heading);
        }
        broadcastToAll(data);
      } else if (data.type === 'ITEM_COLLECTED') {
        broadcastToAll({ type: 'ITEM_COLLECTED', ...data });
      } else if (data.type === 'GO_LIVE_START' || data.type === 'GO_LIVE_STOP') {
        broadcastToAll(data, ws);
      } else if (data.type === 'CHAT_MESSAGE') {
        const msg = {
          id: 'm_' + Date.now(),
          sender: data.sender || 'You',
          avatar: data.avatar || '🎯',
          text: (data.text || '').trim(),
          timestamp: Date.now()
        };
        if (!database.chatMessages) database.chatMessages = [];
        database.chatMessages.push(msg);
        broadcastToAll({ type: 'CHAT_MESSAGE', message: msg });
      } else if (data.type === 'PING') {
        ws.send(JSON.stringify({ type: 'PONG', ts: Date.now() }));
      }
    } catch (e) {
      console.error('[WebSocket] Bad message payload:', e.message);
    }
  });

  ws.on('close', () => {
    console.log('[WebSocket] Client disconnected.');
  });

  ws.on('error', (err) => {
    console.warn('[WebSocket] Client error:', err.message);
  });
}

// Process-level safety to prevent crashes from abrupt socket closures
process.on('uncaughtException', (err) => {
  console.warn('[Server Warning] Caught unhandled exception:', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.warn('[Server Warning] Caught unhandled rejection:', reason);
});

// Broadcast to ALL clients across both HTTP and HTTPS WS servers
function broadcastToAll(payload, excludeWs = null) {
  const msg = JSON.stringify(payload);
  [wss, wssSSL].filter(Boolean).forEach(wsServer => {
    wsServer.clients.forEach((client) => {
      if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
        try {
          client.send(msg, (err) => {
            if (err) console.warn('[WebSocket] Broadcast error:', err.message);
          });
        } catch (e) {
          console.warn('[WebSocket] Broadcast send failed:', e.message);
        }
      }
    });
  });
}

// Keepalive: ping all clients on active servers every 25 seconds
setInterval(() => {
  [wss, wssSSL].filter(Boolean).forEach(wsServer => {
    wsServer.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(JSON.stringify({ type: 'KEEPALIVE', ts: Date.now() }), (err) => {
            if (err) console.warn('[WebSocket] Keepalive send error:', err.message);
          });
        } catch (e) {
          console.warn('[WebSocket] Keepalive send failed:', e.message);
        }
      }
    });
  });
}, 25000);

// ── WebSocket Real-Time Fleet Sync (/ws/fleet) ────────────────────────────────
function attachFleetWSHandlers(fleetWss) {
  fleetWss.on('connection', (ws) => {
    let playerId = null;

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }

      switch (msg.type) {
        case 'join': {
          playerId = msg.playerId || ('anon_' + Date.now());
          connectedPlayers.set(playerId, {
            ws,
            data: {
              id: playerId,
              name: msg.name || 'Unknown Captain',
              ship: msg.ship || 'The Sea Sparrow',
              faction: msg.faction || 'Black Flag Corsairs',
              lat: msg.lat || 0,
              lng: msg.lng || 0,
              heading: msg.heading || 0,
              level: msg.level || 1,
              avatar: msg.avatar || '🏴‍☠️',
              doubloons: msg.doubloons || 0,
              joinedAt: Date.now()
            }
          });

          const roster = [];
          for (const [id, p] of connectedPlayers) {
            if (id !== playerId) roster.push(p.data);
          }
          ws.send(JSON.stringify({ type: 'fleet_roster', players: roster, yourId: playerId }));

          broadcastFleet({
            type: 'player_joined',
            player: connectedPlayers.get(playerId).data
          }, playerId);

          console.log(`⚓ ${msg.name || playerId} joined the fleet (${connectedPlayers.size} online)`);
          break;
        }

        case 'position': {
          if (!playerId || !connectedPlayers.has(playerId)) break;
          const entry = connectedPlayers.get(playerId);
          entry.data.lat = msg.lat;
          entry.data.lng = msg.lng;
          entry.data.heading = msg.heading || entry.data.heading;
          entry.data.speed = msg.speed || 0;

          broadcastFleet({
            type: 'player_moved',
            playerId,
            lat: msg.lat,
            lng: msg.lng,
            heading: msg.heading || 0,
            speed: msg.speed || 0
          }, playerId);
          break;
        }

        case 'hail': {
          if (!playerId) break;
          const sender = connectedPlayers.get(playerId);
          const hailMsg = {
            type: 'hail',
            senderId: playerId,
            senderName: sender?.data?.name || 'Unknown',
            targetId: msg.targetId || null,
            text: (msg.text || '').substring(0, 200),
            hailType: msg.hailType || 'parley',
            timestamp: Date.now()
          };

          if (msg.targetId && connectedPlayers.has(msg.targetId)) {
            const target = connectedPlayers.get(msg.targetId);
            if (target.ws.readyState === WebSocket.OPEN) target.ws.send(JSON.stringify(hailMsg));
            ws.send(JSON.stringify({ ...hailMsg, type: 'hail_sent' }));
          } else {
            broadcastFleet(hailMsg);
          }

          pushFleetMessage({
            id: 'msg_' + Date.now(),
            ...hailMsg,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          });
          break;
        }

        case 'battle_challenge': {
          if (!playerId || !msg.targetId) break;
          const challenger = connectedPlayers.get(playerId);
          const target = connectedPlayers.get(msg.targetId);
          if (target && target.ws.readyState === WebSocket.OPEN) {
            target.ws.send(JSON.stringify({
              type: 'battle_challenge',
              challengerId: playerId,
              challengerName: challenger?.data?.name || 'Unknown',
              challengerShip: challenger?.data?.ship || 'Unknown Vessel',
              bounty: msg.bounty || 100
            }));
          }
          break;
        }

        case 'battle_result': {
          if (!playerId) break;
          const winner = connectedPlayers.get(playerId);
          broadcastFleet({
            type: 'battle_result',
            winnerId: playerId,
            winnerName: winner?.data?.name || 'Unknown',
            loserId: msg.loserId,
            loserName: msg.loserName || 'Unknown',
            doubloonsStolen: msg.doubloonsStolen || 0
          });

          const lb = pirateLeaderboard.find(p => p.id === playerId);
          if (lb) {
            lb.doubloons += (msg.doubloonsStolen || 0);
            lb.wins += 1;
          }
          break;
        }

        case 'fleet_chat': {
          if (!playerId) break;
          const sender = connectedPlayers.get(playerId);
          const text = String(msg.text || '').slice(0, 280).trim();
          if (!text) break;
          broadcastFleet({
            type: 'fleet_chat',
            fromId: playerId,
            fromName: sender?.data?.name || 'Sailor',
            text,
            timestamp: Date.now()
          });
          break;
        }

        case 'fleet_emote': {
          if (!playerId) break;
          const sender = connectedPlayers.get(playerId);
          broadcastFleet({
            type: 'fleet_emote',
            fromId: playerId,
            fromName: sender?.data?.name || 'Sailor',
            emote: String(msg.emote || '').slice(0, 32),
            timestamp: Date.now()
          });
          break;
        }

        case 'fleet_beacon': {
          if (!playerId) break;
          const sender = connectedPlayers.get(playerId);
          broadcastFleet({
            type: 'fleet_beacon',
            fromId: playerId,
            fromName: sender?.data?.name || 'Sailor',
            lat: Number(msg.lat) || 0,
            lng: Number(msg.lng) || 0,
            label: String(msg.label || 'Beacon').slice(0, 64),
            timestamp: Date.now()
          });
          break;
        }

        case 'crew_invite': {
          if (!playerId) break;
          const sender = connectedPlayers.get(playerId);
          broadcastFleet({
            type: 'crew_invite',
            fromId: playerId,
            fromName: sender?.data?.name || 'Sailor',
            crewName: String(msg.crewName || 'Crew').slice(0, 64),
            timestamp: Date.now()
          });
          break;
        }

        case 'territory_capture': {
          if (!playerId) break;
          const sender = connectedPlayers.get(playerId);
          broadcastFleet({
            type: 'territory_capture',
            fromId: playerId,
            fromName: sender?.data?.name || 'Sailor',
            nodeId: String(msg.nodeId || ''),
            nodeName: String(msg.nodeName || '').slice(0, 80),
            faction: String(msg.faction || sender?.data?.faction || 'Black Flag Corsairs'),
            progress: Math.max(0, Math.min(100, Number(msg.progress) || 0)),
            timestamp: Date.now()
          });
          break;
        }

        case 'fleet_whisper': {
          if (!playerId) break;
          const sender = connectedPlayers.get(playerId);
          const targetName = String(msg.targetName || '').trim().toLowerCase();
          const text = String(msg.text || '').slice(0, 280).trim();
          if (!targetName || !text) break;
          for (const [, p] of connectedPlayers) {
            if ((p.data?.name || '').toLowerCase() === targetName && p.ws?.readyState === 1) {
              p.ws.send(JSON.stringify({
                type: 'fleet_whisper',
                fromId: playerId,
                fromName: sender?.data?.name || 'Sailor',
                targetName: p.data.name,
                text,
                timestamp: Date.now()
              }));
            }
          }
          break;
        }

        case 'duel_challenge': {
          if (!playerId) break;
          const sender = connectedPlayers.get(playerId);
          broadcastFleet({
            type: 'duel_challenge',
            fromId: playerId,
            fromName: sender?.data?.name || 'Sailor',
            targetName: String(msg.targetName || '').slice(0, 64),
            timestamp: Date.now()
          });
          break;
        }

        case 'raid_damage': {
          if (!playerId) break;
          const sender = connectedPlayers.get(playerId);
          broadcastFleet({
            type: 'raid_damage',
            fromId: playerId,
            fromName: sender?.data?.name || 'Sailor',
            bossName: String(msg.bossName || 'Sea Monster').slice(0, 80),
            damage: Math.max(0, Math.min(10000, Number(msg.damage) || 0)),
            timestamp: Date.now()
          });
          break;
        }

        default:
          break;
      }
    });

    ws.on('close', () => {
      if (playerId) {
        const player = connectedPlayers.get(playerId);
        broadcastFleet({
          type: 'player_left',
          playerId,
          playerName: player?.data?.name || 'Unknown'
        }, playerId);
        connectedPlayers.delete(playerId);
        console.log(`🚪 ${player?.data?.name || playerId} left the fleet (${connectedPlayers.size} online)`);
      }
    });

    ws.on('error', () => {
      if (playerId) connectedPlayers.delete(playerId);
    });
  });
}

function attachUpgradeRouter(srv, mainWss) {
  srv.on('upgrade', (request, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(request.url, `http://${request.headers.host || 'localhost'}`).pathname;
    } catch (_) { }

    if (pathname === '/ws/fleet') {
      wssFleet.handleUpgrade(request, socket, head, (ws) => {
        wssFleet.emit('connection', ws, request);
      });
    } else {
      mainWss.handleUpgrade(request, socket, head, (ws) => {
        mainWss.emit('connection', ws, request);
      });
    }
  });
}

async function startServer() {
  // Attach WS connection handlers to HTTP server
  attachWSHandlers(wss);
  attachFleetWSHandlers(wssFleet);
  attachUpgradeRouter(httpServer, wss);

  // Setup HTTPS with self-signed certificate
  try {
    const pems = await getOrGenerateCerts();
    httpsServer = https.createServer({ key: pems.private, cert: pems.cert }, app);
    wssSSL = new WebSocketServer({ noServer: true });
    attachWSHandlers(wssSSL);
    attachUpgradeRouter(httpsServer, wssSSL);

    httpsServer.listen(PORT_SSL, () => {
      console.log(`🔒 HTTPS server listening on port ${PORT_SSL}`);
    });
  } catch (err) {
    console.error('[TLS Error] Could not start HTTPS server:', err.message);
  }

  // Start HTTP Server
  httpServer.listen(PORT, () => {
    const localIP = getLocalIP();
    console.log(`\n======================================================`);
    console.log(`🚀 TwoWords Unified GPS & Fleet Backend LIVE`);
    console.log(`   HTTP  → http://localhost:${PORT}   (desktop)`);
    console.log(`   WS    → ws://localhost:${PORT}/ws/fleet`);
    console.log(`   HTTPS → https://${localIP}:${PORT_SSL}  (📱 USE THIS ON PHONE)`);
    console.log(`   ⚠️  Phone browser will warn "not secure" — tap Advanced → Proceed`);
    console.log(`   ✅  Camera AR, GPS & mic work once you accept the self-signed cert`);
    console.log(`======================================================\n`);
  });
}

startServer();
