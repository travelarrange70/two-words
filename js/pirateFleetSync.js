/**
 * pirateFleetSync.js - Real-Time WebSocket Fleet Synchronization
 * 
 * Connects to pirateServer WebSocket for live multiplayer:
 * - Broadcasts player GPS position every 2 seconds
 * - Receives other players' positions and renders them on the Leaflet map
 * - Handles hails, battle challenges, and fleet announcements
 */

(function () {
  'use strict';

  // ── Config ──────────────────────────────────────────────────────────────
  const WS_BASE_RECONNECT_MS = 1000;
  const WS_MAX_RECONNECT_MS = 30000;
  const WS_HEARTBEAT_INTERVAL_MS = 15000;
  const WS_PONG_TIMEOUT_MS = 8000;
  const POSITION_BROADCAST_INTERVAL = 2000; // ms
  const STALE_PLAYER_TIMEOUT = 15000;       // remove markers after 15s of silence

  let ws = null;
  let myPlayerId = null;
  let positionInterval = null;
  let heartbeatInterval = null;
  let pongTimeoutTimer = null;
  let reconnectTimer = null;
  let reconnectAttempts = 0;
  let isConnected = false;

  // Live player markers on the Leaflet map: { playerId: L.marker }
  const livePlayerMarkers = {};
  // Live player data cache: { playerId: { ...data, lastSeen } }
  const livePlayers = {};
  // Live Fleet World Events: { eventId: { ...data, marker } }
  const liveFleetEvents = {};

  // ── Connection ──────────────────────────────────────────────────────────
  function getWsUrl() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    if (location.port === '8000' || location.port === '5173' || location.port === '3001' || location.port === '3443' || !location.port) {
      return `${proto}//${location.host}/ws/fleet`;
    }
    return `${proto}//${location.hostname}:3001/ws/fleet`;
  }

  function startHeartbeat() {
    stopHeartbeat();
    heartbeatInterval = setInterval(() => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
      clearTimeout(pongTimeoutTimer);
      pongTimeoutTimer = setTimeout(() => {
        try { if (ws) ws.close(); } catch (_) {}
      }, WS_PONG_TIMEOUT_MS);
    }, WS_HEARTBEAT_INTERVAL_MS);
  }

  function stopHeartbeat() {
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
    clearTimeout(pongTimeoutTimer);
    pongTimeoutTimer = null;
  }

  function connect() {
    if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;

    const url = getWsUrl();
    console.log('[FleetSync] Connecting to', url);

    try {
      ws = new WebSocket(url);
    } catch (e) {
      console.warn('[FleetSync] WebSocket creation failed:', e.message);
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      isConnected = true;
      reconnectAttempts = 0;
      console.log('[FleetSync] ✅ Connected to fleet server');
      clearTimeout(reconnectTimer);

      // Send join message with player identity
      const pg = window.pirateGame || {};
      const player = pg.player || {};
      const appState = window.appState || {};
      const pos = appState.userPos || { lat: 37.8044, lng: -122.2712 };

      let clientId = localStorage.getItem('tw_fleet_client_id');
      if (!clientId) {
        clientId = 'cap_' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem('tw_fleet_client_id', clientId);
      }
      ws.send(JSON.stringify({
        type: 'join',
        playerId: clientId,
        name: player.name || 'Captain Dread',
        ship: player.activeShip?.name || 'The Sea Sparrow',
        faction: player.faction || 'Black Flag Corsairs',
        lat: pos.lat,
        lng: pos.lng,
        heading: appState.heading || 0,
        level: player.level || 1,
        avatar: player.activeShip?.icon || '🏴‍☠️',
        doubloons: player.doubloons || 0
      }));

      startHeartbeat();
      startPositionBroadcast();
      showFleetToast('⚓ Connected to Fleet Server', 'success');
    };

    ws.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.type === 'pong' || msg.type === 'PONG') {
        clearTimeout(pongTimeoutTimer);
        pongTimeoutTimer = null;
        return;
      }
      if (msg.type === 'ping') {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
        return;
      }
      handleMessage(msg);
    };

    ws.onclose = () => {
      isConnected = false;
      stopHeartbeat();
      stopPositionBroadcast();
      console.log('[FleetSync] Connection closed');
      scheduleReconnect();
    };

    ws.onerror = () => {
      // onclose will fire after this
    };
  }

  function scheduleReconnect() {
    clearTimeout(reconnectTimer);
    const delay = Math.min(WS_MAX_RECONNECT_MS, WS_BASE_RECONNECT_MS * Math.pow(2, reconnectAttempts));
    reconnectAttempts += 1;
    reconnectTimer = setTimeout(() => {
      console.log('[FleetSync] Attempting reconnect...');
      connect();
    }, delay);
  }

  function disconnect() {
    stopHeartbeat();
    stopPositionBroadcast();
    clearTimeout(reconnectTimer);
    if (ws) ws.close();
  }

  // ── Position Broadcasting ───────────────────────────────────────────────
  function startPositionBroadcast() {
    stopPositionBroadcast();
    positionInterval = setInterval(() => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;

      const appState = window.appState || {};
      const pos = appState.userPos;
      if (!pos) return;

      ws.send(JSON.stringify({
        type: 'position',
        lat: pos.lat,
        lng: pos.lng,
        heading: appState.heading || 0,
        speed: appState.speed || 0
      }));
    }, POSITION_BROADCAST_INTERVAL);
  }

  function stopPositionBroadcast() {
    if (positionInterval) {
      clearInterval(positionInterval);
      positionInterval = null;
    }
  }

  // ── Message Handling ────────────────────────────────────────────────────
  function handleMessage(msg) {
    switch (msg.type) {
      case 'fleet_roster':
        myPlayerId = msg.yourId;
        // Render all existing players
        (msg.players || []).forEach(p => {
          livePlayers[p.id] = { ...p, lastSeen: Date.now() };
          renderPlayerMarker(p);
        });
        updateOnlineCount();
        break;

      case 'player_joined':
        if (msg.player) {
          livePlayers[msg.player.id] = { ...msg.player, lastSeen: Date.now() };
          renderPlayerMarker(msg.player);
          updateOnlineCount();
          showFleetToast(`🏴‍☠️ ${msg.player.name} joined the high seas!`, 'join');
        }
        break;

      case 'player_moved':
        if (msg.playerId && livePlayers[msg.playerId]) {
          livePlayers[msg.playerId].lat = msg.lat;
          livePlayers[msg.playerId].lng = msg.lng;
          livePlayers[msg.playerId].heading = msg.heading;
          livePlayers[msg.playerId].lastSeen = Date.now();
          updatePlayerMarker(msg.playerId, msg.lat, msg.lng, msg.heading);
        }
        break;

      case 'fleet_snapshot':
        if (Array.isArray(msg.peers)) {
          msg.peers.forEach(peer => {
            if (peer && peer.playerId && livePlayers[peer.playerId]) {
              livePlayers[peer.playerId].lat = peer.lat;
              livePlayers[peer.playerId].lng = peer.lng;
              livePlayers[peer.playerId].heading = peer.heading || 0;
              livePlayers[peer.playerId].lastSeen = Date.now();
              updatePlayerMarker(peer.playerId, peer.lat, peer.lng, peer.heading || 0);
            }
          });
        }
        break;

      case 'player_left':
        removePlayerMarker(msg.playerId);
        delete livePlayers[msg.playerId];
        updateOnlineCount();
        if (msg.playerName) {
          showFleetToast(`🚪 ${msg.playerName} left the fleet`, 'leave');
        }
        break;

      case 'hail':
        handleHail(msg);
        break;

      case 'battle_challenge':
        handleBattleChallenge(msg);
        break;

      case 'battle_result':
        showFleetToast(`⚔️ ${msg.winnerName} defeated ${msg.loserName} and plundered ${msg.doubloonsStolen} doubloons!`, 'battle');
        break;

      case 'fleet_event_spawned':
        if (msg.event) {
          renderFleetEvent(msg.event);
          showFleetToast(`🌊 WORLD EVENT: ${msg.event.title} sighted!`, 'battle');
        }
        break;

      case 'fleet_event_updated':
        if (msg.event) {
          updateFleetEvent(msg.event);
          if (msg.attackerName && msg.damage) {
            showFleetToast(`💥 ${msg.attackerName} struck ${msg.event.title} for -${msg.damage} HP!`, 'battle');
          }
        }
        break;

      case 'fleet_event_completed':
        removeFleetEvent(msg.eventId);
        showFleetToast(`🏆 ${msg.title} DEFEATED by ${msg.victorName}! (+${msg.reward} 💰)`, 'success');
        break;

      default:
        break;
    }
  }

  // ── Map Marker Rendering ────────────────────────────────────────────────
  function getLeafletMap() {
    return window.leafletMap || window.map || null;
  }

  function renderPlayerMarker(player) {
    const map = getLeafletMap();
    if (!map || !window.L || !player.lat || !player.lng) return;

    // Remove old marker if exists
    if (livePlayerMarkers[player.id]) {
      map.removeLayer(livePlayerMarkers[player.id]);
    }

    const factionColors = {
      'Black Flag Corsairs': '#ff4444',
      'Kraken Syndicate': '#00e5a3',
      'Royal Armada': '#4488ff',
      'Smuggler Cartel': '#ffd700',
      'Rogue Skiffs': '#ff8844'
    };
    const color = factionColors[player.faction] || '#00e5ff';
    const heading = Math.round(player.heading || 0);

    const icon = window.L.divIcon({
      className: 'fleet-live-player',
      html: `
        <div class="fleet-player-marker" style="transform: rotate(${heading}deg);">
          <div class="fleet-pulse" style="border-color: ${color};"></div>
          <svg viewBox="0 0 40 40" width="32" height="32">
            <path d="M 20 4 C 25 12 27 24 24 34 C 20 36 20 36 16 34 C 13 24 15 12 20 4 Z"
                  fill="#1a202c" stroke="${color}" stroke-width="2"/>
            <circle cx="20" cy="18" r="3" fill="${color}"/>
          </svg>
          <div class="fleet-nametag" style="border-color: ${color};">
            <span style="color: ${color};">${player.name.split(' ').pop()}</span>
          </div>
        </div>
      `,
      iconSize: [40, 50],
      iconAnchor: [20, 25]
    });

    const marker = window.L.marker([player.lat, player.lng], { icon, zIndexOffset: 900 }).addTo(map);

    marker.bindTooltip(`
      <div style="font-size:0.75rem; text-align:left; padding:4px 6px;">
        <strong style="color:${color};">⛵ ${player.name}</strong><br>
        <span style="color:#60a5fa;">👥 Avatar: ${player.avatar || '🏴‍☠️'}</span><br>
        <span style="font-size:0.7rem; color:#94a3b8;">${player.ship || 'Vessel'} (${player.faction || 'Neutral'})</span>
      </div>
    `, { direction: 'top', opacity: 0.95 });

    marker.on('click', function(e) {
      const el = this.getElement();
      if (el && window.triggerVisualExplosion) {
        window.triggerVisualExplosion(el, 15);
      }
    });

    marker.bindPopup(`
      <div style="text-align:center; padding:8px;">
        <div style="font-size:1.8rem; filter:drop-shadow(0 2px 8px rgba(0,0,0,0.8));">${player.avatar || '🏴‍☠️'}</div>
        <div style="font-weight:800; margin:4px 0; color:#fff;">${player.name}</div>
        <div style="font-size:0.8rem; color:${color}; font-weight:700;">${player.faction}</div>
        <div style="font-size:0.75rem; color:#94a3b8;">${player.ship}</div>
        <div style="margin:6px 0; font-size:0.72rem; background:rgba(24,119,242,0.15); border:1px solid rgba(24,119,242,0.3); border-radius:6px; padding:4px;">
          <a href="https://facebook.com" target="_blank" rel="noopener" style="color:#60a5fa; text-decoration:none; font-weight:700;">
            📘 View Facebook Captain Profile
          </a>
        </div>
        <div style="margin-top:8px; display:flex; gap:6px; justify-content:center;">
          <button onclick="window.fleetSync.sendHail('${player.id}', 'Ahoy, captain!')" 
                  style="background:${color}; border:none; color:#fff; padding:4px 12px; border-radius:12px; font-weight:700; font-size:0.75rem; cursor:pointer;">
            💬 Hail
          </button>
          <button onclick="window.fleetSync.challengeBattle('${player.id}')"
                  style="background:#ff3366; border:none; color:#fff; padding:4px 12px; border-radius:12px; font-weight:700; font-size:0.75rem; cursor:pointer;">
            ⚔️ Duel
          </button>
        </div>
      </div>
    `);

    livePlayerMarkers[player.id] = marker;
  }

  function updatePlayerMarker(playerId, lat, lng, heading) {
    const marker = livePlayerMarkers[playerId];
    if (!marker) {
      // Marker doesn't exist yet, create it
      if (livePlayers[playerId]) renderPlayerMarker(livePlayers[playerId]);
      return;
    }
    marker.setLatLng([lat, lng]);
    const el = marker.getElement();
    if (el) {
      const ship = el.querySelector('.fleet-player-marker');
      if (ship) ship.style.transform = `rotate(${Math.round(heading)}deg)`;
    }
  }

  function removePlayerMarker(playerId) {
    const map = getLeafletMap();
    if (map && livePlayerMarkers[playerId]) {
      map.removeLayer(livePlayerMarkers[playerId]);
    }
    delete livePlayerMarkers[playerId];
  }

  // ── Fleet World Events Rendering & Engagement ──────────────────────────
  function getEventTheme(kind) {
    switch (kind) {
      case 'kraken': return { icon: '🦑', color: '#ff3366', bg: 'rgba(255,51,102,0.2)' };
      case 'convoy': return { icon: '💰', color: '#ffd700', bg: 'rgba(255,215,0,0.2)' };
      case 'sky_galleon': return { icon: '🛸', color: '#00e5ff', bg: 'rgba(0,229,255,0.2)' };
      case 'ghost_ship': return { icon: '👻', color: '#66ff99', bg: 'rgba(102,255,153,0.2)' };
      default: return { icon: '⚔️', color: '#ff8844', bg: 'rgba(255,136,68,0.2)' };
    }
  }

  function renderFleetEvent(ev) {
    const map = getLeafletMap();
    if (!map || !window.L || !ev || !ev.lat || !ev.lng) return;

    removeFleetEvent(ev.id);

    const theme = getEventTheme(ev.kind);
    const hpPct = Math.max(0, Math.min(100, Math.round((ev.hp / (ev.maxHp || ev.hp)) * 100)));

    const icon = window.L.divIcon({
      className: 'fleet-world-event-icon',
      html: `
        <div class="fleet-event-marker" data-event-id="${ev.id}" style="border: 2px solid ${theme.color}; background: ${theme.bg};">
          <div class="event-glow" style="box-shadow: 0 0 15px ${theme.color};"></div>
          <span style="font-size: 1.3rem;">${theme.icon}</span>
          <div class="event-hp-bar">
            <div class="event-hp-fill" style="width: ${hpPct}%; background: ${theme.color};"></div>
          </div>
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 22]
    });

    const marker = window.L.marker([ev.lat, ev.lng], { icon, zIndexOffset: 950 }).addTo(map);

    const popupHtml = `
      <div style="font-family: inherit; font-size: 0.8rem; min-width: 170px; padding: 4px;">
        <div style="font-weight: 900; color: ${theme.color}; font-size: 0.95rem; margin-bottom: 4px;">
          ${theme.icon} ${ev.title}
        </div>
        <div style="font-size: 0.72rem; color: #a0aec0; margin-bottom: 6px;">
          HP: <strong style="color:#fff;">${ev.hp} / ${ev.maxHp || ev.hp}</strong> | Bounty: <strong style="color:#ffd700;">+${ev.reward} 💰</strong>
        </div>
        <button id="btn-engage-${ev.id}" style="
          width: 100%; padding: 6px 12px; background: linear-gradient(135deg, ${theme.color}, #1a202c);
          border: 1px solid ${theme.color}; color: #fff; border-radius: 8px; font-weight: 800; cursor: pointer;
          box-shadow: 0 2px 8px rgba(0,0,0,0.4);
        ">⚔️ Engage Armada</button>
      </div>
    `;

    marker.bindPopup(popupHtml);
    marker.on('popupopen', () => {
      const btn = document.getElementById(`btn-engage-${ev.id}`);
      if (btn) {
        btn.onclick = () => engageFleetEvent(ev.id);
      }
    });

    liveFleetEvents[ev.id] = { ...ev, marker };
  }

  function updateFleetEvent(ev) {
    if (!liveFleetEvents[ev.id]) {
      renderFleetEvent(ev);
      return;
    }
    const entry = liveFleetEvents[ev.id];
    entry.hp = ev.hp;
    entry.maxHp = ev.maxHp || entry.maxHp;
    if (entry.hp <= 0) {
      removeFleetEvent(ev.id);
      return;
    }
    const theme = getEventTheme(ev.kind);
    const hpPct = Math.max(0, Math.min(100, Math.round((entry.hp / entry.maxHp) * 100)));
    const fillEl = document.querySelector(`.fleet-event-marker[data-event-id="${ev.id}"] .event-hp-fill`);
    if (fillEl) fillEl.style.width = `${hpPct}%`;
  }

  function removeFleetEvent(eventId) {
    const map = getLeafletMap();
    if (liveFleetEvents[eventId]) {
      if (map && liveFleetEvents[eventId].marker) {
        map.removeLayer(liveFleetEvents[eventId].marker);
      }
      delete liveFleetEvents[eventId];
    }
  }

  async function engageFleetEvent(eventId, ammoDamage = 40) {
    const pg = window.pirateGame || {};
    const player = pg.player || {};
    const playerName = player.name || 'Captain Dread';
    try {
      const res = await fetch('/api/fleet/events/engage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId,
          playerId: player.name || 'p3',
          playerName,
          damage: ammoDamage
        })
      });
      const data = await res.json();
      if (data.success) {
        if (typeof window.triggerVisualExplosion === 'function') {
          window.triggerVisualExplosion({ x: window.innerWidth / 2, y: window.innerHeight / 2 }, data.damageDealt);
        }
        if (data.defeated) {
          showFleetToast(`🏆 Event Victory! Plundered +${data.doubloonsAwarded} 💰!`, 'success');
          if (player.doubloons !== undefined) player.doubloons += data.doubloonsAwarded;
        } else {
          showFleetToast(`💥 Hit ${data.event.title} for -${data.damageDealt} HP! (${data.event.hp} left)`, 'battle');
        }
      }
    } catch (e) {
      console.warn('[FleetSync] Error engaging fleet event:', e.message);
    }
  }

  // Poll active world events from server every 10s
  async function fetchActiveEvents() {
    try {
      const res = await fetch('/api/fleet/events');
      if (res.ok) {
        const json = await res.json();
        if (json.events) {
          const activeIds = new Set();
          json.events.forEach(ev => {
            activeIds.add(ev.id);
            if (!liveFleetEvents[ev.id]) {
              renderFleetEvent(ev);
            } else {
              updateFleetEvent(ev);
            }
          });
          // Remove expired
          Object.keys(liveFleetEvents).forEach(id => {
            if (!activeIds.has(id)) removeFleetEvent(id);
          });
        }
      }
    } catch (_) {}
  }
  setInterval(fetchActiveEvents, 10000);

  // Periodically clean up stale players
  setInterval(() => {
    const now = Date.now();
    for (const [id, p] of Object.entries(livePlayers)) {
      if (now - p.lastSeen > STALE_PLAYER_TIMEOUT) {
        removePlayerMarker(id);
        delete livePlayers[id];
        updateOnlineCount();
      }
    }
  }, 5000);

  // ── UI Helpers ──────────────────────────────────────────────────────────
  function updateOnlineCount() {
    const count = Object.keys(livePlayers).length;
    const chip = document.getElementById('fleet-online-chip');
    if (chip) {
      chip.textContent = `🌊 ${count + 1} Online`; // +1 for self
      chip.style.display = 'flex';
    }
    window.setPirateHudState?.({ inFleet: count > 0 });
  }

  function showFleetToast(text, type = 'info') {
    const toast = document.createElement('div');
    toast.className = 'fleet-toast';
    toast.style.cssText = `
      position: fixed; bottom: 90px; left: 50%; transform: translateX(-50%);
      z-index: 100000; padding: 10px 20px; border-radius: 24px;
      font-size: 0.82rem; font-weight: 800; color: #fff; pointer-events: none;
      animation: fleetToastIn 0.3s ease, fleetToastOut 0.4s ease 2.2s forwards;
      backdrop-filter: blur(16px); white-space: nowrap;
      ${type === 'battle' ? 'background: rgba(255,51,102,0.25); border: 1px solid rgba(255,51,102,0.5);' :
        type === 'join' ? 'background: rgba(0,229,163,0.2); border: 1px solid rgba(0,229,163,0.5);' :
        type === 'leave' ? 'background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2);' :
        'background: rgba(0,229,255,0.2); border: 1px solid rgba(0,229,255,0.4);'}
    `;
    toast.textContent = text;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  function handleHail(msg) {
    if (msg.senderId === myPlayerId) return;
    showFleetToast(`💬 ${msg.senderName}: ${msg.text}`, 'info');
  }

  function handleBattleChallenge(msg) {
    showFleetToast(`⚔️ ${msg.challengerName} challenges you to a duel! (${msg.bounty} doubloon bounty)`, 'battle');
    
    // Automatically switch view mode into 3D / AR battle arena and launch combat
    setTimeout(() => {
      if (confirm(`⚔️ BATTLE CHALLENGE ACCEPTED!\nCaptain ${msg.challengerName} (${msg.challengerShip}) has engaged your fleet!\nEngage broadside combat now?`)) {
        if (typeof window.selectARMode === 'function') {
          window.selectARMode('cyber');
        } else if (typeof window.toggleLiveARMode === 'function') {
          window.toggleLiveARMode();
        }
        if (typeof window.startPirateBattle === 'function') {
          window.startPirateBattle({
            name: msg.challengerName || 'Rival Captain',
            hp: 120,
            loot: msg.bounty || 100
          });
        }
      }
    }, 500);
  }

  // ── Inject Fleet Online Chip into Header ────────────────────────────────
  function injectOnlineChip() {
    const xpRight = document.querySelector('.xp-right');
    if (!xpRight) {
      setTimeout(injectOnlineChip, 1000);
      return;
    }

    if (document.getElementById('fleet-online-chip')) return;

    const chip = document.createElement('div');
    chip.id = 'fleet-online-chip';
    chip.style.cssText = `
      display: flex; align-items: center; gap: 5px;
      background: rgba(0,229,163,0.12); border: 1px solid rgba(0,229,163,0.3);
      border-radius: 16px; padding: 5px 12px; font-size: 0.7rem; font-weight: 800;
      color: #00e5a3; cursor: pointer; transition: all 0.2s ease;
    `;
    chip.textContent = '🌊 1 Online';
    chip.title = 'Live Fleet Players';
    chip.onclick = () => {
      if (typeof window.showFleetModal === 'function') window.showFleetModal();
    };
    xpRight.prepend(chip);
  }

  // ── Inject Fleet Marker CSS ─────────────────────────────────────────────
  function injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .fleet-live-player { background: none !important; border: none !important; }
      .fleet-player-marker { transition: transform 0.3s ease; }
      .fleet-pulse {
        position: absolute; top: -6px; left: -4px;
        width: 40px; height: 40px; border-radius: 50%;
        border: 2px solid currentColor; opacity: 0.5;
        animation: fleetPulse 2s infinite ease-out;
      }
      .fleet-world-event-icon { background: none !important; border: none !important; }
      .fleet-event-marker {
        position: relative; width: 44px; height: 44px; border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        backdrop-filter: blur(10px); cursor: pointer;
        animation: eventFloat 3s ease-in-out infinite alternate;
      }
      @keyframes eventFloat {
        from { transform: translateY(0px) scale(1); }
        to { transform: translateY(-6px) scale(1.08); }
      }
      .event-glow {
        position: absolute; width: 100%; height: 100%; border-radius: 50%;
        animation: eventPulse 1.8s infinite ease-in-out;
      }
      @keyframes eventPulse {
        0%, 100% { opacity: 0.3; transform: scale(1); }
        50% { opacity: 0.8; transform: scale(1.25); }
      }
      .event-hp-bar {
        position: absolute; bottom: -8px; left: 50%; transform: translateX(-50%);
        width: 36px; height: 5px; background: rgba(0,0,0,0.7);
        border-radius: 3px; overflow: hidden; border: 1px solid rgba(255,255,255,0.4);
      }
      .event-hp-fill { height: 100%; transition: width 0.3s ease; }
      @keyframes fleetPulse {
        0% { transform: scale(0.8); opacity: 0.6; }
        100% { transform: scale(2); opacity: 0; }
      }
      .fleet-nametag {
        position: absolute; bottom: -16px; left: 50%; transform: translateX(-50%);
        background: rgba(10,14,24,0.9); backdrop-filter: blur(8px);
        border: 1px solid currentColor; border-radius: 8px;
        padding: 1px 6px; font-size: 0.6rem; font-weight: 800;
        white-space: nowrap; pointer-events: none;
      }
      @keyframes fleetToastIn {
        from { opacity: 0; transform: translateX(-50%) translateY(20px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
      @keyframes fleetToastOut {
        to { opacity: 0; transform: translateX(-50%) translateY(-14px); }
      }
    `;
    document.head.appendChild(style);
  }

  // ── Public API ──────────────────────────────────────────────────────────
  window.fleetSync = {
    connect,
    disconnect,
    isConnected: () => isConnected,
    getOnlinePlayers: () => ({ ...livePlayers }),
    getPlayerCount: () => Object.keys(livePlayers).length + 1,

    sendHail(targetId, text) {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({
        type: 'hail',
        targetId: targetId || null,
        text: text || 'Ahoy, captain!',
        hailType: 'parley'
      }));
    },

    broadcastHail(text) {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({
        type: 'hail',
        text: text || 'All hands! Storm ahead!',
        hailType: 'parley'
      }));
    },

    getLiveEvents: () => ({ ...liveFleetEvents }),
    engageFleetEvent,
    fetchActiveEvents,

    challengeBattle(targetId, bounty = 100) {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({
        type: 'battle_challenge',
        targetId,
        bounty
      }));
      showFleetToast(`⚔️ Challenge sent!`, 'battle');
    },

    reportBattleWin(loserId, loserName, doubloonsStolen) {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({
        type: 'battle_result',
        loserId,
        loserName,
        doubloonsStolen
      }));
    }
  };

  // ── Init ────────────────────────────────────────────────────────────────
  function init() {
    injectStyles();
    injectOnlineChip();

    // Auto-connect after a brief delay to let map initialize
    setTimeout(() => {
      connect();
    }, 3000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

