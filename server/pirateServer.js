/**
* pirateServer.js
* Express + WebSocket backend providing:
* 1. JSON Leaderboard & Bounties
* 2. Persistent Player Saves (Doubloons, Fleet, Battles)
* 3. Real-Time WebSocket Fleet Sync (GPS positions, hails, battles)
* 4. Stripe In-Game Payments
* 5. Static Game Server
*/

import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import dotenv from 'dotenv';
import Stripe from 'stripe';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize Stripe Client — key must be set via STRIPE_SECRET_KEY in .env
if (!process.env.STRIPE_SECRET_KEY) {
  console.warn('[Stripe] WARNING: STRIPE_SECRET_KEY not set in environment. Stripe payments will be disabled.');
}
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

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
app.use(express.json());

// In-Memory Leaderboard with Default Pirate Crews
let leaderboard = [
  { id: 'p1', name: 'Blackbeard Sam', faction: 'Black Flag Corsairs', doubloons: 4250, ship: 'Queen Anne Revenge', wins: 34 },
  { id: 'p2', name: 'Anne Bonny Jr', faction: 'Kraken Syndicate', doubloons: 3890, ship: 'Crimson Cutter', wins: 29 },
  { id: 'p3', name: 'Captain Dread (You)', faction: 'Black Flag Corsairs', doubloons: 150, ship: 'The Sea Sparrow', wins: 1 },
  { id: 'p4', name: 'Cap\'n Dave', faction: 'Royal Armada', doubloons: 2100, ship: 'Ghost Galleon', wins: 18 },
  { id: 'p5', name: 'Calico Jack', faction: 'Rogue Skiffs', doubloons: 1450, ship: 'Kingston Raider', wins: 11 }
];

// Persistent Player Profile Storage Path
const saveFilePath = path.join(__dirname, 'player_save.json');

// ── Live Active Fleet & Player Positions ──────────────────────────────────
// In-memory registry of online active vessels synchronized across devices
const activeFleetRegistry = new Map();

// In-memory global & vessel bottle messages log
const fleetMessageLog = [];

// ── Multiplayer Fleet World Events (Web + Unity 3D AR) ────────────────────
const activeFleetEvents = new Map();
const MAX_FLEET_EVENTS = 12;
const MAX_RECENT_AMBITIONS = 100;
const clampNumber = (value, fallback, min, max) => {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const cleanText = (value, maxLength) => String(value ?? '').slice(0, maxLength).trim();
const EVENT_TEMPLATES = [
  { kind: 'kraken', title: 'The Abyssal Kraken', hp: 300, reward: 500, altitude: 2.0, radiusMeters: 180 },
  { kind: 'convoy', title: 'Royal Armada Gold Convoy', hp: 200, reward: 350, altitude: 0.0, radiusMeters: 220 },
  { kind: 'sky_galleon', title: 'Sky Galleon Treasure Drop', hp: 150, reward: 275, altitude: 35.0, radiusMeters: 150 },
  { kind: 'ghost_ship', title: 'Flying Dutchman Raid', hp: 250, reward: 420, altitude: 4.0, radiusMeters: 200 }
];

function ensureDefaultFleetEvents(centerLat = 37.804456, centerLng = -122.271356) {
  const now = Date.now();
  // Purge expired or defeated events older than 10s
  for (const [id, ev] of activeFleetEvents.entries()) {
    if (ev.expiresAt <= now || (ev.hp <= 0 && now - ev.updatedAt > 10000)) {
      activeFleetEvents.delete(id);
    }
  }
  // Keep up to 3 active world events around the fleet origin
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
  // Purge expired/defeated events and cap the live list (oldest first)
  for (const [id, ev] of activeFleetEvents) {
    if (ev.expiresAt <= now || (ev.hp <= 0 && now - ev.updatedAt > 10000)) {
      activeFleetEvents.delete(id);
    }
  }
  while (activeFleetEvents.size > MAX_FLEET_EVENTS) {
    let oldestId = null;
    let oldestTs = Infinity;
    for (const [id, ev] of activeFleetEvents) {
      if (ev.createdAt < oldestTs) {
        oldestTs = ev.createdAt;
        oldestId = id;
      }
    }
    if (!oldestId) break;
    activeFleetEvents.delete(oldestId);
  }
}

// POST /api/fleet/sync - Push player GPS and retrieve nearby ships/rivals + active events
app.post('/api/fleet/sync', (req, res) => {
  const {
    playerId = 'p3',
    name = 'Captain Dread',
    altitude = 0,
    heading = 0,
    ship = 'The Sea Sparrow',
    faction = 'Black Flag Corsairs',
    platform = 'web'
  } = req.body || {};
  const lat = req.body?.lat ?? req.body?.latitude;
  const lng = req.body?.lng ?? req.body?.longitude;

  if (Number.isFinite(lat) && Number.isFinite(lng)) {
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

  // Purge vessels inactive for > 2 minutes
  const now = Date.now();
  for (const [id, entry] of activeFleetRegistry.entries()) {
    if (now - entry.lastSeen > 120000 && id !== playerId) {
      activeFleetRegistry.delete(id);
    }
  }

  // Merge HTTP-synced peers and WebSocket-connected peers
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
  const body = req.body || {};
  const KIND_ALLOWLIST = new Set(['kraken', 'convoy', 'sky_galleon', 'ghost_ship']);
  const kind = KIND_ALLOWLIST.has(body.kind) ? body.kind : 'kraken';
  const title = cleanText(body.title || 'The Abyssal Kraken', 120) || 'The Abyssal Kraken';

  const numLat = Number(body.lat);
  const numLng = Number(body.lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng) ||
      Math.abs(numLat) > 90 || Math.abs(numLng) > 180) {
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
    expiresAt: now + 15 * 60 * 1000
  };

  // Prune expired/defeated and cap the live list so custom spawns can't grow memory.
  for (const [id, ev2] of activeFleetEvents) {
    if (ev2.expiresAt <= now || (ev2.hp <= 0 && now - ev2.updatedAt > 10000)) activeFleetEvents.delete(id);
  }
  while (activeFleetEvents.size > MAX_FLEET_EVENTS) {
    let oldestId = null;
    let oldestTs = Infinity;
    for (const [id, ev2] of activeFleetEvents) {
      if (ev2.createdAt < oldestTs) {
        oldestTs = ev2.createdAt;
        oldestId = id;
      }
    }
    if (!oldestId) break;
    activeFleetEvents.delete(oldestId);
  }

  activeFleetEvents.set(ev.id, ev);
  broadcast({ type: 'fleet_event_spawned', event: ev });
  res.json({ success: true, event: ev });
});

// POST /api/fleet/events/engage - Deal damage to an active fleet event (Web or Unity AR)
const lastEngageAt = new Map();
const ENGAGE_COOLDOWN_MS = Number(process.env.ENGAGE_COOLDOWN_MS) || 250;

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

app.post('/api/fleet/events/engage', (req, res) => {
  const { eventId, playerId = 'p3', playerName = 'Captain Dread', damage = 35 } = req.body || {};
  const ev = activeFleetEvents.get(eventId);
  if (!ev) {
    return res.status(404).json({ success: false, error: 'Fleet event not found or expired' });
  }
  if (ev.hp <= 0) {
    return res.json({ success: false, error: 'Fleet event already defeated', event: ev });
  }

  const now = Date.now();

  // Rate-limit per player+event so one client can't burn an event in a single frame.
  if (lastEngageAt.size > 5000) {
    for (const [key, ts] of lastEngageAt) {
      if (now - ts > 300000) lastEngageAt.delete(key);
    }
  }
  const cooldownKey = `${playerId}:${eventId}`;
  const lastHit = lastEngageAt.get(cooldownKey) || 0;
  if (now - lastHit < ENGAGE_COOLDOWN_MS) {
    return res.status(429).json({
      success: false,
      error: 'Engage too fast',
      retryAfterMs: ENGAGE_COOLDOWN_MS - (now - lastHit)
    });
  }

  // Proximity is enforced when the caller sends its position; callers without
  // coordinates (older Unity builds) keep the previous behaviour.
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && ev.radiusMeters > 0) {
    const meters = haversineMeters(lat, lng, ev.lat, ev.lng);
    if (meters > ev.radiusMeters) {
      return res.status(403).json({
        success: false,
        error: 'Out of range',
        distanceMeters: Math.round(meters),
        radiusMeters: ev.radiusMeters
      });
    }
  }
  lastEngageAt.set(cooldownKey, now);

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
    const lb = leaderboard.find(p => p.id === playerId);
    if (lb) {
      lb.doubloons += doubloonsAwarded;
      lb.wins += 1;
    }
    broadcast({
      type: 'fleet_event_completed',
      eventId: ev.id,
      title: ev.title,
      victorId: playerId,
      victorName: playerName,
      reward: doubloonsAwarded
    });
  } else {
    broadcast({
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
  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ success: false, error: 'Message cannot be empty' });
  }

  const msg = {
    id: 'msg_' + Date.now(),
    senderId,
    senderName,
    targetId: targetId || null,
    targetName: targetName || 'All Vessels in Range',
    text: text.trim().substring(0, 160),
    type, // 'parley', 'taunt', 'alliance', 'heist_alert'
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };

  fleetMessageLog.push(msg);
  if (fleetMessageLog.length > 100) fleetMessageLog.shift(); // retain last 100

  res.json({ success: true, message: msg });
});

// POST /api/fleet/loot - Attempt to rob / plunder cargo or report collected loot
app.post('/api/fleet/loot', (req, res) => {
  const body = req.body || {};
  const actorId = String(body.playerId || body.thiefId || 'p3').slice(0, 64);
  const victimName = String(body.victimName || body.itemId || 'Merchant Vessel').slice(0, 64);
  const reportedValue = Number(body.valueDoubloons);
  const stolen = Number.isFinite(reportedValue) && reportedValue > 0
    ? Math.min(500, Math.round(reportedValue))
    : Math.floor(Math.random() * 45) + 15; // 15 - 60 doubloons

  const lb = leaderboard.find(p => p.id === actorId);
  if (lb) {
    lb.doubloons += stolen;
  }

  // Register public event log
  fleetMessageLog.push({
    id: 'msg_' + Date.now(),
    senderId: 'SYSTEM',
    senderName: '🏴‍☠️ Sea Watch',
    targetId: null,
    targetName: 'High Seas',
    text: `${lb ? lb.name : actorId} plundered ${victimName} for ${stolen} Doubloons!`,
    type: 'heist_alert',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });
  if (fleetMessageLog.length > 100) fleetMessageLog.shift();

  res.json({
    ok: true,
    success: true,
    stolen,
    lootAmount: stolen,
    doubloons: lb ? lb.doubloons : stolen,
    message: `Heist successful! Plundered ${stolen} doubloons!`
  });
});

// GET /api/leaderboard - Top Pirate Captains
app.get('/api/leaderboard', (req, res) => {
  leaderboard.sort((a, b) => b.doubloons - a.doubloons);
  res.json({ success: true, leaderboard: leaderboard.slice(0, 10) });
});

const savesDir = path.join(__dirname, 'saves');

function getPlayerSavePath(playerId) {
  const safeId = String(playerId || 'p3').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return path.join(savesDir, `${safeId}.json`);
}

// POST /api/save - Atomic per-player progress save
app.post('/api/save', (req, res) => {
  const playerData = req.body;
  if (!playerData || typeof playerData !== 'object') {
    return res.status(400).json({ error: 'No player data provided' });
  }

  const playerId = String(playerData.playerId || 'p3').slice(0, 64);
  const existing = leaderboard.find(p => p.id === playerId);
  if (existing) {
    if (Number.isFinite(Number(playerData.doubloons))) {
      existing.doubloons = Math.max(0, Number(playerData.doubloons));
    }
    if (playerData.activeShip && playerData.activeShip.name) {
      existing.ship = String(playerData.activeShip.name).slice(0, 64);
    }
  }

  try {
    fs.mkdirSync(savesDir, { recursive: true });
    const targetPath = getPlayerSavePath(playerId);
    const tmpPath = `${targetPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify({ ...playerData, playerId, savedAt: Date.now() }, null, 2));
    fs.renameSync(tmpPath, targetPath);
    res.json({ ok: true, success: true, playerId, message: 'Game progress saved' });
  } catch (err) {
    console.error('[PirateServer] Error saving file:', err);
    res.status(500).json({ error: 'Failed to write save' });
  }
});

// GET /api/load - Load per-player progress save (falls back to legacy player_save.json)
app.get('/api/load', (req, res) => {
  const playerId = String(req.query.playerId || 'p3').slice(0, 64);
  const targetPath = getPlayerSavePath(playerId);
  const fallbackPath = fs.existsSync(targetPath) ? targetPath : saveFilePath;
  if (!fs.existsSync(fallbackPath)) {
    return res.status(404).json({ ok: false, error: 'Save not found' });
  }
  try {
    const data = JSON.parse(fs.readFileSync(fallbackPath, 'utf8'));
    res.json({ ok: true, ...data });
  } catch (err) {
    console.error('[PirateServer] Error reading save:', err);
    res.status(500).json({ error: 'Failed to read save' });
  }
});

// GET /api/buildings - Dynamic Geographic Building Stream (Real OSM Overpass API + spatial cache)
const buildingCache = new Map();
const OAKLAND_CENTER = { latitude: 37.804456, longitude: -122.271356 };

function isNearOakland(lat, lon) {
  return (
    Math.abs(lat - OAKLAND_CENTER.latitude) < 0.02 &&
    Math.abs(lon - OAKLAND_CENTER.longitude) < 0.02
  );
}

app.get('/api/buildings', async (req, res) => {
  // NB: use Number.isFinite, not `||` — a legitimate 0 latitude/longitude must not
  // fall back to the Oakland default.
  const rawLat = Number(req.query.lat);
  const rawLon = Number(req.query.lon);
  const lat = Number.isFinite(rawLat) ? rawLat : 37.804456;
  const lon = Number.isFinite(rawLon) ? rawLon : -122.271356;
  const radius = Math.min(Math.max(parseInt(req.query.radius) || 450, 100), 1200);
  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)},${radius}`;

  if (buildingCache.has(cacheKey)) {
    const cached = buildingCache.get(cacheKey);
    return res.json({ success: true, source: 'osm-cache', count: cached.length, buildings: cached });
  }

  try {
    const query = `[out:json][timeout:3];(way["building"](around:${radius},${lat},${lon}););out center 80;`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const osmRes = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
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
          const levels = parseInt(tags['building:levels']) || 3;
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
        buildingCache.set(cacheKey, buildings);
        if (buildingCache.size > 50) {
          const firstKey = buildingCache.keys().next().value;
          buildingCache.delete(firstKey);
        }
        return res.json({ success: true, source: 'osm-overpass', count: buildings.length, buildings });
      }

      // Never answer an unrelated GPS fix with another city's buildings.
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
    console.warn('[PirateServer] Overpass API fallback:', err.message);
  }

  // Oakland fallback only near Oakland, so a far-away GPS fix never gets the
  // wrong city's skyline.
  if (!isNearOakland(lat, lon)) {
    return res.json({
      success: false,
      source: 'none',
      count: 0,
      buildings: [],
      note: 'No OSM buildings found in this area',
    });
  }

  // Fallback Oakland buildings data if Overpass is unreachable
  const sampleBuildings = [
    { id: 22971147, name: "1001 Broadway Tower", type: "commercial", lat: 37.80206, lon: -122.273086, height: 83, levels: 21 },
    { id: 22971155, name: "1814 Franklin Street", type: "office", lat: 37.806987, lon: -122.267631, height: 49, levels: 11 },
    { id: 25169843, name: "260 13th Street", type: "residential", lat: 37.802269, lon: -122.267333, height: 41, levels: 7 },
    { id: 25169852, name: "1314 Franklin Sky Tower", type: "apartments", lat: 37.803393, lon: -122.269677, height: 122, levels: 40 },
    { id: 25347592, name: "250 14th Street", type: "apartments", lat: 37.802898, lon: -122.266669, height: 22, levels: 6 },
    { id: 27809056, name: "Oakland City Hall", type: "public", lat: 37.8053, lon: -122.2728, height: 98, levels: 18 },
    { id: 31149191, name: "Fox Theater", type: "theatre", lat: 37.808058, lon: -122.270467, height: 28, levels: 4 },
    { id: 31149229, name: "1615 Broadway Financial Center", type: "office", lat: 37.806235, lon: -122.270256, height: 65, levels: 16 }
  ];

  res.json({ success: true, source: 'fallback', count: sampleBuildings.length, buildings: sampleBuildings });
});

// In-memory GPS lock & Two-Words ambitions state
let gpsLockState = {
  locked: true,
  lat: 37.87132368487204,
  lon: -122.27626754844508,
  accuracy: 12,
  ambition: 'CRIMSON TIDE',
  updatedAt: new Date().toISOString()
};
const recentAmbitions = [];

// GET /favicon.ico - Return empty 204 so browser never logs 404
app.get('/favicon.ico', (_req, res) => res.status(204).end());

// GET /api/gps/lock - Return current GPS lock & active ambition
app.get('/api/gps/lock', (req, res) => {
  res.json({ success: true, ...gpsLockState });
});

// POST /api/gps/calibrate - Update GPS coordinates
app.post('/api/gps/calibrate', (req, res) => {
  const { lat, lon, accuracy } = req.body || {};
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    gpsLockState.lat = lat;
    gpsLockState.lon = lon;
  }
  if (Number.isFinite(accuracy)) gpsLockState.accuracy = accuracy;
  gpsLockState.updatedAt = new Date().toISOString();
  res.json({ success: true, ...gpsLockState });
});

// GET /api/ambitions & POST /api/ambitions - Two-Words ambition persistence
app.get('/api/ambitions', (req, res) => {
  res.json({ success: true, ambitions: recentAmbitions.slice(-20) });
});

app.post('/api/ambitions', (req, res) => {
  const body = req.body || {};
  if (body.ambition !== undefined && typeof body.ambition !== 'string') {
    return res.status(400).json({ success: false, error: 'Ambition must be a string' });
  }
  if (body.word1 !== undefined && typeof body.word1 !== 'string') {
    return res.status(400).json({ success: false, error: 'word1 must be a string' });
  }
  if (body.word2 !== undefined && typeof body.word2 !== 'string') {
    return res.status(400).json({ success: false, error: 'word2 must be a string' });
  }

  const word1 = cleanText(body.word1, 60);
  const word2 = cleanText(body.word2, 60);
  const ambition = cleanText(
    body.ambition !== undefined ? body.ambition : `${word1} ${word2}`,
    120
  );
  if (!ambition) {
    return res.status(400).json({ success: false, error: 'Ambition must be a non-empty string' });
  }

  gpsLockState.ambition = ambition;
  gpsLockState.updatedAt = new Date().toISOString();
  recentAmbitions.push({ word1, word2, ambition, createdAt: gpsLockState.updatedAt });
  if (recentAmbitions.length > MAX_RECENT_AMBITIONS) recentAmbitions.shift();
  res.json({ success: true, ambition: gpsLockState.ambition, count: recentAmbitions.length });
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

// GET /api/load - Load Player Progress
app.get('/api/load', (req, res) => {
  if (!fs.existsSync(saveFilePath)) {
    return res.json({ success: false, message: 'No save exists' });
  }
  fs.readFile(saveFilePath, 'utf8', (err, data) => {
    if (err) return res.status(500).json({ error: 'Failed to read save' });
    try {
      res.json({ success: true, data: JSON.parse(data) });
    } catch (e) {
      res.status(500).json({ error: 'Corrupt save file' });
    }
  });
});

// ── Stripe Payment Endpoints ──────────────────────────────────────────
// Catalog of in-game purchases
const SHOP_ITEMS = {
  doubloons_500: { name: 'Pouch of 500 Doubloons', amount: 499, doubloons: 500 },
  doubloons_1200: { name: 'Chest of 1,200 Doubloons', amount: 999, doubloons: 1200 },
  doubloons_3000: { name: 'Captain\'s Hoard (3,000 Doubloons)', amount: 1999, doubloons: 3000 },
  ship_black_pearl: { name: 'Black Pearl Legendary Vessel', amount: 1499, ship: 'Black Pearl', doubloons: 1000 }
};

// GET /api/shop/items - Available purchasable items
app.get('/api/shop/items', (req, res) => {
  res.json({ success: true, items: SHOP_ITEMS });
});

// POST /api/payment/create-payment-intent
// Client requests a PaymentIntent to process in-game via Stripe Elements or mobile SDK
app.post('/api/payment/create-payment-intent', async (req, res) => {
  if (!stripe) return res.status(503).json({ success: false, error: 'Stripe is not configured (STRIPE_SECRET_KEY missing)' });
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
// Generates a hosted Stripe Checkout URL for browser/mobile redirects
app.post('/api/payment/create-checkout-session', async (req, res) => {
  if (!stripe) return res.status(503).json({ success: false, error: 'Stripe is not configured (STRIPE_SECRET_KEY missing)' });
  try {
    const { itemId, playerId = 'p3' } = req.body || {};
    const item = SHOP_ITEMS[itemId];
    if (!item) {
      return res.status(400).json({ success: false, error: 'Invalid item ID' });
    }

    const requestOrigin = req.headers.origin;
    if (requestOrigin &&
        !ALLOWED_ORIGINS.has(requestOrigin) &&
        !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(requestOrigin)) {
      return res.status(403).json({ success: false, error: 'Origin not allowed' });
    }
    const origin = requestOrigin || process.env.APP_URL || `http://localhost:${PORT}`;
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
// Grants rewards upon confirmed payment
app.post('/api/payment/confirm-order', async (req, res) => {
  if (!stripe) return res.status(503).json({ success: false, error: 'Stripe is not configured (STRIPE_SECRET_KEY missing)' });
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

    // Reward player doubloons in save file & leaderboard
    const doubloonBonus = parseInt(metadata.doubloons, 10) || 0;
    const existing = leaderboard.find(p => p.id === metadata.playerId);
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
  if (!stripe) return res.status(503).json({ success: false, error: 'Stripe is not configured (STRIPE_SECRET_KEY missing)' });
  try {
    const limit = parseInt(req.query.limit, 10) || 10;
    const charges = await stripe.charges.list({ limit });
    res.json({ success: true, data: charges.data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Serve frontend static files (built Vite dist/ first, then projectRoot fallback)
app.use(express.static(path.join(projectRoot, 'dist')));
// Removed express.static(projectRoot) for security (prevents exposing .env, saves, accounts.json)

// ── WebSocket Real-Time Fleet Sync ────────────────────────────────────────
const server = http.createServer(app);
const wss = new WebSocketServer({
  server,
  path: '/ws/fleet',
  maxPayload: 16 * 1024,
  verifyClient: (info, cb) => {
    const origin = info.origin;
    const allowed = !origin ||
      ALLOWED_ORIGINS.has(origin) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    if (allowed) cb(true);
    else cb(false, 401, 'Origin not allowed');
  }
});

// Connected players: Map<playerId, { ws, data }>
const connectedPlayers = new Map();
const liveSockets = new Set();
const dirtyPositions = new Set();

// 3x3 Spatial Grid AOI (~0.003 deg ~= 330m cells) + 5 Hz batched snapshot tick
const AOI_CELL_DEG = 0.003;
const SNAPSHOT_TICK_MS = Number(process.env.WS_SNAPSHOT_TICK_MS) || 200;
let serverTick = 0;

function cellKey(lat, lng) {
  const cx = Math.floor((Number(lat) || 0) / AOI_CELL_DEG);
  const cy = Math.floor((Number(lng) || 0) / AOI_CELL_DEG);
  return `${cx},${cy}`;
}

function isWithinAoi(a, b) {
  const ax = Math.floor((Number(a.lat) || 0) / AOI_CELL_DEG);
  const ay = Math.floor((Number(a.lng) || 0) / AOI_CELL_DEG);
  const bx = Math.floor((Number(b.lat) || 0) / AOI_CELL_DEG);
  const by = Math.floor((Number(b.lng) || 0) / AOI_CELL_DEG);
  return Math.abs(ax - bx) <= 1 && Math.abs(ay - by) <= 1;
}

const snapshotTimer = setInterval(() => {
  if (dirtyPositions.size === 0) return;
  serverTick += 1;
  const dirtyIds = Array.from(dirtyPositions);
  dirtyPositions.clear();

  for (const [viewerId, viewer] of connectedPlayers) {
    if (viewer.ws.readyState !== 1) continue;
    const updates = [];
    for (const movedId of dirtyIds) {
      if (movedId === viewerId) continue;
      const moved = connectedPlayers.get(movedId);
      if (!moved || !moved.data) continue;
      if (isWithinAoi(viewer.data, moved.data)) {
        updates.push({
          playerId: movedId,
          lat: Number(moved.data.lat.toFixed(6)),
          lng: Number(moved.data.lng.toFixed(6)),
          heading: Math.round(moved.data.heading || 0),
          speed: Number((moved.data.speed || 0).toFixed(2)),
        });
      }
    }
    if (updates.length > 0) {
      viewer.ws.send(JSON.stringify({
        type: 'fleet_snapshot',
        tick: serverTick,
        ts: Date.now(),
        peers: updates,
      }));
    }
  }
}, SNAPSHOT_TICK_MS);

// WS heartbeat: ping every HEARTBEAT_MS and drop sockets that stop ponging,
// so half-open connections don't linger in the roster or hold sockets open.
const HEARTBEAT_MS = Number(process.env.WS_HEARTBEAT_MS) || 30000;

function broadcast(message, excludeId = null) {
  const payload = JSON.stringify(message);
  for (const [id, player] of connectedPlayers) {
    if (id !== excludeId && player.ws.readyState === 1) {
      player.ws.send(payload);
    }
  }
}

const heartbeat = setInterval(() => {
  for (const ws of liveSockets) {
    if (ws.readyState !== 1) { liveSockets.delete(ws); continue; }
    if (ws.isAlive === false) {
      ws.terminate();
      liveSockets.delete(ws);
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, HEARTBEAT_MS);
wss.on('close', () => {
  clearInterval(heartbeat);
  clearInterval(snapshotTimer);
});

wss.on('connection', (ws) => {
  let playerId = null;
  ws.isAlive = true;
  liveSockets.add(ws);
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('close', () => {
    liveSockets.delete(ws);
    if (playerId) connectedPlayers.delete(playerId);
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    switch (msg.type) {
      // Player joins the fleet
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

        // Send current fleet roster to new player
        const roster = [];
        for (const [id, p] of connectedPlayers) {
          if (id !== playerId) roster.push(p.data);
        }
        if (ws.readyState === 1) {
          ws.send(JSON.stringify({ type: 'fleet_roster', players: roster, yourId: playerId }));
        }

        // Announce join to everyone else
        broadcast({
          type: 'player_joined',
          player: connectedPlayers.get(playerId).data
        }, playerId);

        console.log(`⚓ ${msg.name || playerId} joined the fleet (${connectedPlayers.size} online)`);
        break;
      }

      // GPS position update (high frequency — batched via 5 Hz AOI snapshot tick)
      case 'position': {
        if (!playerId || !connectedPlayers.has(playerId)) break;
        if (!Number.isFinite(msg.lat) || !Number.isFinite(msg.lng)) break;
        const entry = connectedPlayers.get(playerId);
        entry.data.lat = msg.lat;
        entry.data.lng = msg.lng;
        entry.data.heading = Number.isFinite(msg.heading) ? msg.heading : entry.data.heading;
        entry.data.speed = Number.isFinite(msg.speed) ? msg.speed : 0;
        entry.data.cell = cellKey(entry.data.lat, entry.data.lng);
        dirtyPositions.add(playerId);
        break;
      }

      // Hail / chat message
      case 'hail': {
        if (!playerId || typeof msg.text !== 'string' || !msg.text.trim()) break;
        const sender = connectedPlayers.get(playerId);
        const hailMsg = {
          type: 'hail',
          senderId: playerId,
          senderName: sender?.data?.name || 'Unknown',
          targetId: msg.targetId || null,
          text: (msg.text || '').substring(0, 200),
          hailType: msg.hailType || 'parley', // parley, taunt, alliance
          timestamp: Date.now()
        };

        if (msg.targetId && connectedPlayers.has(msg.targetId)) {
          // Direct message
          const target = connectedPlayers.get(msg.targetId);
          if (target.ws.readyState === 1) target.ws.send(JSON.stringify(hailMsg));
          ws.send(JSON.stringify({ ...hailMsg, type: 'hail_sent' }));
        } else {
          // Broadcast to all
          broadcast(hailMsg);
        }

        fleetMessageLog.push({
          id: 'msg_' + Date.now(),
          ...hailMsg,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
        if (fleetMessageLog.length > 100) fleetMessageLog.shift();
        break;
      }

      // Battle challenge
      case 'battle_challenge': {
        if (!playerId || !msg.targetId) break;
        const challenger = connectedPlayers.get(playerId);
        const target = connectedPlayers.get(msg.targetId);
        if (target && target.ws.readyState === 1) {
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

      // Battle result (server-clamped reward)
      case 'battle_result': {
        if (!playerId) break;
        const winner = connectedPlayers.get(playerId);
        const clampedLoot = Math.max(0, Math.min(250, Math.round(Number(msg.doubloonsStolen) || 0)));
        broadcast({
          type: 'battle_result',
          winnerId: playerId,
          winnerName: winner?.data?.name || 'Unknown',
          loserId: msg.loserId,
          loserName: msg.loserName || 'Unknown',
          doubloonsStolen: clampedLoot
        });

        // Update leaderboard
        const lb = leaderboard.find(p => p.id === playerId);
        if (lb) {
          lb.doubloons += clampedLoot;
          lb.wins += 1;
        }
        break;
      }

      case 'fleet_chat': {
        if (!playerId) break;
        const sender = connectedPlayers.get(playerId);
        const text = String(msg.text || '').slice(0, 280).trim();
        if (!text) break;
        broadcast({
          type: 'fleet_chat',
          playerId,
          name: sender?.data?.name || 'Sailor',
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
        broadcast({
          type: 'fleet_emote',
          playerId,
          name: sender?.data?.name || 'Sailor',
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
        const beaconLat = Number(msg.lat);
        const beaconLng = Number(msg.lng);
        if (!Number.isFinite(beaconLat) || !Number.isFinite(beaconLng)) break;
        broadcast({
          type: 'fleet_beacon',
          playerId,
          name: sender?.data?.name || 'Sailor',
          fromId: playerId,
          fromName: sender?.data?.name || 'Sailor',
          lat: beaconLat,
          lng: beaconLng,
          label: String(msg.label || 'Beacon').slice(0, 64),
          timestamp: Date.now()
        });
        break;
      }

      case 'crew_invite': {
        if (!playerId) break;
        const sender = connectedPlayers.get(playerId);
        broadcast({
          type: 'crew_invite',
          playerId,
          name: sender?.data?.name || 'Sailor',
          fromId: playerId,
          fromName: sender?.data?.name || 'Sailor',
          fromPlayerId: playerId,
          crewName: String(msg.crewName || 'Crew').slice(0, 64),
          timestamp: Date.now()
        });
        break;
      }

      case 'territory_capture': {
        if (!playerId) break;
        const sender = connectedPlayers.get(playerId);
        broadcast({
          type: 'territory_capture',
          playerId,
          name: sender?.data?.name || 'Sailor',
          playerName: sender?.data?.name || 'Sailor',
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
              playerId,
              name: sender?.data?.name || 'Sailor',
              fromId: playerId,
              fromName: sender?.data?.name || 'Sailor',
              fromPlayerId: playerId,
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
        broadcast({
          type: 'duel_challenge',
          playerId,
          name: sender?.data?.name || 'Sailor',
          fromId: playerId,
          fromName: sender?.data?.name || 'Sailor',
          fromPlayerId: playerId,
          targetName: String(msg.targetName || '').slice(0, 64),
          timestamp: Date.now()
        });
        break;
      }

      case 'raid_damage': {
        if (!playerId) break;
        const sender = connectedPlayers.get(playerId);
        broadcast({
          type: 'raid_damage',
          playerId,
          name: sender?.data?.name || 'Sailor',
          playerName: sender?.data?.name || 'Sailor',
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
    if (playerId && connectedPlayers.get(playerId)?.ws === ws) {
      const player = connectedPlayers.get(playerId);
      broadcast({
        type: 'player_left',
        playerId,
        playerName: player?.data?.name || 'Unknown'
      }, playerId);
      connectedPlayers.delete(playerId);
      console.log(`🚪 ${player?.data?.name || playerId} left the fleet (${connectedPlayers.size} online)`);
    }
  });

  ws.on('error', () => {
    if (playerId && connectedPlayers.get(playerId)?.ws === ws) {
      connectedPlayers.delete(playerId);
    }
  });
});

// GET /api/fleet/online - Current online player count
app.get('/api/fleet/online', (req, res) => {
  const players = [];
  for (const [id, p] of connectedPlayers) {
    players.push({ id, name: p.data.name, ship: p.data.ship, faction: p.data.faction });
  }
  res.json({ success: true, count: players.length, players });
});

// JSON 404 fallback for unknown routes
app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});

// Global JSON error handler (malformed JSON, CORS rejections, etc.)
app.use((err, req, res, _next) => {
  const status = err?.status || err?.statusCode || (err?.message === 'CORS origin not allowed' ? 403 : 500);
  if (status >= 500) console.error('[pirateServer] unhandled error:', err);
  res.status(status).json({
    success: false,
    error: status >= 500 ? 'Internal server error' : (err?.message || 'Request failed')
  });
});

server.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`⚓ Pirate GPS Game Server running on port ${PORT}`);
  console.log(`🌐 HTTP:  http://localhost:${PORT}`);
  console.log(`🔌 WS:    ws://localhost:${PORT}/ws/fleet`);
  console.log(`📜 API:   http://localhost:${PORT}/api/leaderboard`);
  console.log(`=================================================`);
});