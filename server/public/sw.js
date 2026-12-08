/**
 * TwoWords — Service Worker (PWA)
 * Strategy: Cache-first for assets, Network-first for API.
 * Enables offline map tiles, offline UI shell, and background sync.
 */

const CACHE_VERSION  = 'tw-v3.2.0-pirate-sync';
const SHELL_CACHE    = `${CACHE_VERSION}-shell`;
const TILE_CACHE     = `${CACHE_VERSION}-tiles`;
const API_CACHE      = `${CACHE_VERSION}-api`;

// Static shell assets to pre-cache on install
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/js/config.js',
  '/js/eventbus.js',
  '/js/state.js',
  '/js/ws.js',
  '/js/gps.js',
  '/js/camera.js',
  '/js/geo.js',
  '/manifest.json',
  // Fonts (if self-hosted in future)
];

// ── Install ───────────────────────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(SHELL_ASSETS).catch(err => {
        console.warn('[SW] Pre-cache partial failure (ok in dev):', err.message);
      }))
      .then(() => self.skipWaiting())
  );
});

// ── Activate ──────────────────────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith('tw-') && !k.startsWith(CACHE_VERSION))
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch ─────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests we don't control (except tiles)
  if (url.hostname !== location.hostname &&
      !url.hostname.endsWith('cartocdn.com') &&
      !url.hostname.endsWith('arcgisonline.com') &&
      !url.hostname.endsWith('openfreemap.org') &&
      !url.hostname.endsWith('openstreetmap.org') &&
      !url.hostname.endsWith('tile.openstreetmap.org')) {
    return; // let browser handle it
  }

  // Map tiles → Cache-first (they rarely change)
  if (url.pathname.match(/\.(png|jpg|jpeg|webp|pbf|mvt)$/) ||
      url.hostname.endsWith('arcgisonline.com') ||
      url.hostname.endsWith('openfreemap.org') ||
      url.hostname.endsWith('tile.openstreetmap.org')) {
    event.respondWith(_cacheFirst(TILE_CACHE, request));
    return;
  }

  // API routes → Network-first with stale fallback
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(_networkFirst(API_CACHE, request));
    return;
  }

  // App HTML & Navigation → Network-first (so live updates appear immediately)
  if (request.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) {
    event.respondWith(_networkFirst(SHELL_CACHE, request));
    return;
  }

  // Other static assets (images, css, js) → Stale-while-revalidate / Cache-first
  event.respondWith(_cacheFirst(SHELL_CACHE, request));
});

// ── Background Sync ───────────────────────────────────────────────────────────
self.addEventListener('sync', event => {
  if (event.tag === 'gps-sync') {
    event.waitUntil(_flushGPSQueue());
  }
});

// ── Push Notifications ────────────────────────────────────────────────────────
self.addEventListener('push', event => {
  const data = event.data?.json() ?? { title: 'TwoWords', body: 'New activity nearby!' };
  event.waitUntil(
    self.registration.showNotification(data.title || 'TwoWords', {
      body:  data.body  || '',
      icon:  '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
      tag:   'twowords-push',
      data:  { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    clients.openWindow(event.notification.data.url || '/')
  );
});

// ── Cache Strategies ──────────────────────────────────────────────────────────

async function _cacheFirst(cacheName, request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const resp = await fetch(request);
    if (resp.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, resp.clone());
    }
    return resp;
  } catch (_) {
    return new Response('Offline', { status: 503 });
  }
}

async function _networkFirst(cacheName, request) {
  try {
    const resp = await fetch(request);
    if (resp.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, resp.clone());
    }
    return resp;
  } catch (_) {
    const cached = await caches.match(request);
    return cached ?? new Response(JSON.stringify({ error: 'offline' }), {
      status: 503, headers: { 'Content-Type': 'application/json' }
    });
  }
}

async function _openGPSQueueDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('twowords-gps-queue', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('positions')) {
        db.createObjectStore('positions', { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function _enqueueGPSPosition(payload) {
  const db = await _openGPSQueueDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('positions', 'readwrite');
    tx.objectStore('positions').add({ ...payload, queuedAt: Date.now() });
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

self.addEventListener('message', event => {
  if (event.data?.type === 'QUEUE_GPS' && event.data.payload) {
    event.waitUntil(_enqueueGPSPosition(event.data.payload));
  }
});

async function _flushGPSQueue() {
  const db = await _openGPSQueueDB();
  const entries = await new Promise((resolve, reject) => {
    const tx = db.transaction('positions', 'readonly');
    const req = tx.objectStore('positions').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });

  if (!entries.length) {
    db.close();
    return;
  }

  for (const entry of entries) {
    const { id, queuedAt, ...payload } = entry;
    const resp = await fetch('/api/gps/calibrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      db.close();
      throw new Error(`[SW] GPS sync failed with status ${resp.status}`);
    }
    await new Promise((resolve, reject) => {
      const tx = db.transaction('positions', 'readwrite');
      tx.objectStore('positions').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  db.close();
  console.log(`[SW] Flushed ${entries.length} queued GPS position(s)`);
}
