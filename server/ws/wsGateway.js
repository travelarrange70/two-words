const { WebSocketServer, WebSocket } = require('ws');

const AOI_CELL_DEG = 0.003;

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

class UnifiedWsGateway {
  constructor({ config, state, persistence, presenceCache, pipeline }) {
    this.config = config;
    this.state = state;
    this.persistence = persistence;
    this.presenceCache = presenceCache;
    this.pipeline = pipeline;

    this.connectedPlayers = state.connectedPlayers;
    this.liveSockets = new Set();
    this.dirtyPositions = new Set();
    this.serverTick = 0;

    const verifyOrigin = (info, cb) => {
      const origin = info.origin;
      const allowed =
        !origin ||
        config.allowedOrigins.has(origin) ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      if (allowed) cb(true);
      else cb(false, 401, 'Origin not allowed');
    };

    this.wssMain = new WebSocketServer({
      noServer: true,
      maxPayload: 32 * 1024,
      verifyClient: verifyOrigin,
    });
    this.wssFleet = new WebSocketServer({
      noServer: true,
      maxPayload: 16 * 1024,
      verifyClient: verifyOrigin,
    });

    this._attachMainHandlers(this.wssMain);
    this._attachFleetHandlers(this.wssFleet);
    this._startTimers();

    this.pipeline.attachBroadcastSink((message, excludeId) => {
      this._deliverLocalBroadcast(message, excludeId);
    });
  }

  attachToServer(httpOrHttpsServer) {
    httpOrHttpsServer.on('upgrade', (request, socket, head) => {
      let pathname = '/';
      try {
        pathname = new URL(request.url, `http://${request.headers.host || 'localhost'}`).pathname;
      } catch (_) {}

      if (pathname === '/ws/fleet') {
        this.wssFleet.handleUpgrade(request, socket, head, (ws) => {
          this.wssFleet.emit('connection', ws, request);
        });
      } else {
        this.wssMain.handleUpgrade(request, socket, head, (ws) => {
          this.wssMain.emit('connection', ws, request);
        });
      }
    });
  }

  _startTimers() {
    this.snapshotTimer = setInterval(() => {
      if (this.dirtyPositions.size === 0) return;
      this.serverTick += 1;
      const dirtyIds = Array.from(this.dirtyPositions);
      this.dirtyPositions.clear();

      for (const [viewerId, viewer] of this.connectedPlayers) {
        if (viewer.ws.readyState !== WebSocket.OPEN) continue;
        const updates = [];
        for (const movedId of dirtyIds) {
          if (movedId === viewerId) continue;
          const moved = this.connectedPlayers.get(movedId);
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
          viewer.ws.send(
            JSON.stringify({
              type: 'fleet_snapshot',
              tick: this.serverTick,
              ts: Date.now(),
              peers: updates,
            })
          );
        }
      }
    }, this.config.wsSnapshotTickMs);

    this.heartbeatTimer = setInterval(() => {
      for (const ws of this.liveSockets) {
        if (ws.readyState !== WebSocket.OPEN) {
          this.liveSockets.delete(ws);
          continue;
        }
        if (ws.isAlive === false) {
          ws.terminate();
          this.liveSockets.delete(ws);
          continue;
        }
        ws.isAlive = false;
        ws.ping();
      }
    }, this.config.wsHeartbeatMs);
  }

  _deliverLocalBroadcast(message, excludeId = null) {
    const clean = { ...message };
    delete clean._excludeId;
    const payload = JSON.stringify(clean);

    for (const [id, player] of this.connectedPlayers) {
      if (id !== excludeId && player.ws.readyState === WebSocket.OPEN) {
        player.ws.send(payload);
      }
    }

    // Deliver legacy/main WS events to / clients too when relevant
    if (
      clean.type === 'INIT_STATE' ||
      clean.type === 'NEW_POI' ||
      clean.type === 'PLAYER_UPDATE' ||
      clean.type === 'GPS_CALIBRATE' ||
      clean.type === 'LIVE_WALK_STEP' ||
      clean.type === 'MATCH_DESTINATION' ||
      clean.type === 'ITEM_COLLECTED' ||
      clean.type === 'GO_LIVE_START' ||
      clean.type === 'GO_LIVE_STOP' ||
      clean.type === 'CHAT_MESSAGE' ||
      clean.type === 'WORLD_GENERATED' ||
      clean.type === 'NODE_ACTION_RESOLVED' ||
      clean.type === 'WORLD_SYNC_UPDATE'
    ) {
      for (const client of this.wssMain.clients) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(payload);
        }
      }
    }
  }

  broadcastFleet(message, excludeId = null) {
    void this.pipeline.broadcast(message, excludeId);
  }

  broadcastMain(payload, excludeWs = null) {
    const msg = JSON.stringify(payload);
    for (const client of this.wssMain.clients) {
      if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    }
  }

  _registerSocketHeartbeat(ws) {
    ws.isAlive = true;
    this.liveSockets.add(ws);
    ws.on('pong', () => {
      ws.isAlive = true;
    });
  }

  _attachMainHandlers(wss) {
    wss.on('connection', (ws, req) => {
      this._registerSocketHeartbeat(ws);
      const { database } = this.state;

      ws.send(
        JSON.stringify({
          type: 'INIT_STATE',
          pois: database.pois,
          players: Array.from(database.players.values()),
          calibration: database.currentCalibration,
          activeMatch: database.activeMatch,
          messages: database.chatMessages || [],
        })
      );

      ws.send(
        JSON.stringify({
          type: 'GPS_CALIBRATE',
          player: {
            latitude: database.currentCalibration.latitude,
            longitude: database.currentCalibration.longitude,
            heading: database.currentCalibration.heading,
            altitude: database.currentCalibration.altitude,
            ambition: database.currentCalibration.ambition,
          },
          destLat: database.activeMatch.latitude,
          destLon: database.activeMatch.longitude,
          matchName: database.activeMatch.name,
          matchAvatar: database.activeMatch.avatar,
        })
      );

      ws.on('message', (raw) => {
        let data;
        try {
          data = JSON.parse(raw);
        } catch {
          return;
        }
        if (!data || typeof data !== 'object') return;

        if (data.type === 'PING' || data.type === 'ping') {
          ws.isAlive = true;
          ws.send(JSON.stringify({ type: data.type === 'ping' ? 'pong' : 'PONG', ts: Date.now() }));
          return;
        }

        if (data.type === 'PLAYER_MOVE') {
          const id = data.playerId || 'Player_1';
          database.players.set(id, { ...data, lastSeen: Date.now() });
          this.broadcastMain({ type: 'PLAYER_UPDATE', player: data }, ws);
        } else if (data.type === 'GPS_CALIBRATE' || data.type === 'LIVE_WALK_STEP') {
          if (data.player) {
            database.currentCalibration.latitude =
              Number(data.player.latitude) || database.currentCalibration.latitude;
            database.currentCalibration.longitude =
              Number(data.player.longitude) || database.currentCalibration.longitude;
            if (data.player.city) database.currentCalibration.city = String(data.player.city);
            if (data.player.heading !== undefined) {
              database.currentCalibration.heading = Number(data.player.heading);
            }
          }
          this.broadcastMain(data);
        } else if (data.type === 'ITEM_COLLECTED') {
          this.broadcastMain({ type: 'ITEM_COLLECTED', ...data });
        } else if (data.type === 'GO_LIVE_START' || data.type === 'GO_LIVE_STOP') {
          this.broadcastMain(data, ws);
        } else if (data.type === 'CHAT_MESSAGE') {
          const msg = {
            id: 'm_' + Date.now(),
            sender: data.sender || 'You',
            avatar: data.avatar || '🎯',
            text: String(data.text || '').trim().slice(0, 280),
            timestamp: Date.now(),
          };
          if (!msg.text) return;
          database.chatMessages.push(msg);
          if (database.chatMessages.length > 200) database.chatMessages.shift();
          this.broadcastMain({ type: 'CHAT_MESSAGE', message: msg });
        }
      });

      ws.on('close', () => {
        this.liveSockets.delete(ws);
      });

      ws.on('error', () => {
        this.liveSockets.delete(ws);
      });
    });
  }

  _attachFleetHandlers(fleetWss) {
    fleetWss.on('connection', (ws) => {
      let playerId = null;
      this._registerSocketHeartbeat(ws);

      ws.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw);
        } catch {
          return;
        }
        if (!msg || typeof msg !== 'object') return;

        switch (msg.type) {
          case 'ping':
          case 'PING': {
            ws.isAlive = true;
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: msg.type === 'ping' ? 'pong' : 'PONG', ts: Date.now() }));
            }
            break;
          }

          case 'join': {
            playerId = msg.playerId || 'anon_' + Date.now();
            const playerData = {
              id: playerId,
              name: msg.name || 'Unknown Captain',
              ship: msg.ship || 'The Sea Sparrow',
              faction: msg.faction || 'Black Flag Corsairs',
              lat: Number(msg.lat) || 0,
              lng: Number(msg.lng) || 0,
              heading: Number(msg.heading) || 0,
              level: Number(msg.level) || 1,
              avatar: msg.avatar || '🏴‍☠️',
              doubloons: Number(msg.doubloons) || 0,
              zoneId: msg.zoneId || 'surface_harbor',
              cell: cellKey(msg.lat, msg.lng),
              joinedAt: Date.now(),
            };
            this.connectedPlayers.set(playerId, { ws, data: playerData });
            void this.presenceCache.setPlayerPresence(playerId, playerData);

            const roster = [];
            for (const [id, p] of this.connectedPlayers) {
              if (id !== playerId) roster.push(p.data);
            }
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'fleet_roster', players: roster, yourId: playerId }));
            }

            this.broadcastFleet({ type: 'player_joined', player: playerData }, playerId);
            console.log(`⚓ ${playerData.name} joined the fleet (${this.connectedPlayers.size} online)`);
            break;
          }

          case 'position': {
            if (!playerId || !this.connectedPlayers.has(playerId)) break;
            if (!Number.isFinite(msg.lat) || !Number.isFinite(msg.lng)) break;
            const entry = this.connectedPlayers.get(playerId);
            entry.data.lat = msg.lat;
            entry.data.lng = msg.lng;
            entry.data.heading = Number.isFinite(msg.heading) ? msg.heading : entry.data.heading;
            entry.data.speed = Number.isFinite(msg.speed) ? msg.speed : 0;
            entry.data.cell = cellKey(entry.data.lat, entry.data.lng);
            this.dirtyPositions.add(playerId);
            void this.presenceCache.setPlayerPresence(playerId, entry.data);
            break;
          }

          case 'mmo_packet': {
            if (!playerId) break;
            void this.pipeline.ingest('mmo.packet', {
              type: msg.packetType || msg.subType || 'interact',
              playerId,
              zoneId: String(msg.zoneId || 'surface_harbor'),
              timestamp: Number(msg.timestamp) || Date.now(),
              payload: typeof msg.payload === 'object' && msg.payload ? msg.payload : {},
            });
            break;
          }

          case 'hail': {
            if (!playerId || typeof msg.text !== 'string' || !msg.text.trim()) break;
            const sender = this.connectedPlayers.get(playerId);
            const hailMsg = {
              type: 'hail',
              senderId: playerId,
              senderName: sender?.data?.name || 'Unknown',
              targetId: msg.targetId || null,
              text: msg.text.substring(0, 200),
              hailType: msg.hailType || 'parley',
              timestamp: Date.now(),
            };

            if (msg.targetId && this.connectedPlayers.has(msg.targetId)) {
              const target = this.connectedPlayers.get(msg.targetId);
              if (target.ws.readyState === WebSocket.OPEN) target.ws.send(JSON.stringify(hailMsg));
              ws.send(JSON.stringify({ ...hailMsg, type: 'hail_sent' }));
            } else {
              this.broadcastFleet(hailMsg);
            }

            const logItem = {
              id: 'msg_' + Date.now(),
              ...hailMsg,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            };
            this.state.fleetMessageLog.push(logItem);
            if (this.state.fleetMessageLog.length > 100) this.state.fleetMessageLog.shift();
            void this.persistence.persistFleetMessage(logItem);
            break;
          }

          case 'battle_challenge': {
            if (!playerId || !msg.targetId) break;
            const challenger = this.connectedPlayers.get(playerId);
            const target = this.connectedPlayers.get(msg.targetId);
            if (target && target.ws.readyState === WebSocket.OPEN) {
              target.ws.send(
                JSON.stringify({
                  type: 'battle_challenge',
                  challengerId: playerId,
                  challengerName: challenger?.data?.name || 'Unknown',
                  challengerShip: challenger?.data?.ship || 'Unknown Vessel',
                  bounty: msg.bounty || 100,
                })
              );
            }
            break;
          }

          case 'battle_result': {
            if (!playerId) break;
            const winner = this.connectedPlayers.get(playerId);
            const clampedLoot = Math.max(0, Math.min(250, Math.round(Number(msg.doubloonsStolen) || 0)));
            this.broadcastFleet({
              type: 'battle_result',
              winnerId: playerId,
              winnerName: winner?.data?.name || 'Unknown',
              loserId: msg.loserId,
              loserName: msg.loserName || 'Unknown',
              doubloonsStolen: clampedLoot,
            });
            void this.persistence.creditPlayer(playerId, clampedLoot, 1);
            break;
          }

          case 'fleet_chat': {
            if (!playerId) break;
            const sender = this.connectedPlayers.get(playerId);
            const text = String(msg.text || '').slice(0, 280).trim();
            if (!text) break;
            this.broadcastFleet({
              type: 'fleet_chat',
              playerId,
              name: sender?.data?.name || 'Sailor',
              fromId: playerId,
              fromName: sender?.data?.name || 'Sailor',
              text,
              timestamp: Date.now(),
            });
            break;
          }

          case 'fleet_emote': {
            if (!playerId) break;
            const sender = this.connectedPlayers.get(playerId);
            this.broadcastFleet({
              type: 'fleet_emote',
              playerId,
              name: sender?.data?.name || 'Sailor',
              fromId: playerId,
              fromName: sender?.data?.name || 'Sailor',
              emote: String(msg.emote || '').slice(0, 32),
              timestamp: Date.now(),
            });
            break;
          }

          case 'fleet_beacon': {
            if (!playerId) break;
            const sender = this.connectedPlayers.get(playerId);
            const beaconLat = Number(msg.lat);
            const beaconLng = Number(msg.lng);
            if (!Number.isFinite(beaconLat) || !Number.isFinite(beaconLng)) break;
            this.broadcastFleet({
              type: 'fleet_beacon',
              playerId,
              name: sender?.data?.name || 'Sailor',
              fromId: playerId,
              fromName: sender?.data?.name || 'Sailor',
              lat: beaconLat,
              lng: beaconLng,
              label: String(msg.label || 'Beacon').slice(0, 64),
              timestamp: Date.now(),
            });
            break;
          }

          case 'crew_invite': {
            if (!playerId) break;
            const sender = this.connectedPlayers.get(playerId);
            this.broadcastFleet({
              type: 'crew_invite',
              playerId,
              name: sender?.data?.name || 'Sailor',
              fromId: playerId,
              fromName: sender?.data?.name || 'Sailor',
              fromPlayerId: playerId,
              crewName: String(msg.crewName || 'Crew').slice(0, 64),
              timestamp: Date.now(),
            });
            break;
          }

          case 'territory_capture': {
            if (!playerId) break;
            const sender = this.connectedPlayers.get(playerId);
            this.broadcastFleet({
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
              timestamp: Date.now(),
            });
            break;
          }

          case 'fleet_whisper': {
            if (!playerId) break;
            const sender = this.connectedPlayers.get(playerId);
            const targetName = String(msg.targetName || '').trim().toLowerCase();
            const text = String(msg.text || '').slice(0, 280).trim();
            if (!targetName || !text) break;
            for (const [, p] of this.connectedPlayers) {
              if ((p.data?.name || '').toLowerCase() === targetName && p.ws?.readyState === WebSocket.OPEN) {
                p.ws.send(
                  JSON.stringify({
                    type: 'fleet_whisper',
                    playerId,
                    name: sender?.data?.name || 'Sailor',
                    fromId: playerId,
                    fromName: sender?.data?.name || 'Sailor',
                    fromPlayerId: playerId,
                    targetName: p.data.name,
                    text,
                    timestamp: Date.now(),
                  })
                );
              }
            }
            break;
          }

          case 'duel_challenge': {
            if (!playerId) break;
            const sender = this.connectedPlayers.get(playerId);
            this.broadcastFleet({
              type: 'duel_challenge',
              playerId,
              name: sender?.data?.name || 'Sailor',
              fromId: playerId,
              fromName: sender?.data?.name || 'Sailor',
              fromPlayerId: playerId,
              targetName: String(msg.targetName || '').slice(0, 64),
              timestamp: Date.now(),
            });
            break;
          }

          case 'raid_damage': {
            if (!playerId) break;
            const sender = this.connectedPlayers.get(playerId);
            this.broadcastFleet({
              type: 'raid_damage',
              playerId,
              name: sender?.data?.name || 'Sailor',
              playerName: sender?.data?.name || 'Sailor',
              fromId: playerId,
              fromName: sender?.data?.name || 'Sailor',
              bossName: String(msg.bossName || 'Sea Monster').slice(0, 80),
              damage: Math.max(0, Math.min(10000, Number(msg.damage) || 0)),
              timestamp: Date.now(),
            });
            break;
          }

          default:
            break;
        }
      });

      const cleanupSocket = () => {
        this.liveSockets.delete(ws);
        if (playerId && this.connectedPlayers.get(playerId)?.ws === ws) {
          const player = this.connectedPlayers.get(playerId);
          this.connectedPlayers.delete(playerId);
          void this.presenceCache.removePlayerPresence(playerId);
          this.broadcastFleet(
            {
              type: 'player_left',
              playerId,
              playerName: player?.data?.name || 'Unknown',
            },
            playerId
          );
          console.log(
            `🚪 ${player?.data?.name || playerId} left the fleet (${this.connectedPlayers.size} online)`
          );
        }
      };

      ws.on('close', cleanupSocket);
      ws.on('error', cleanupSocket);
    });
  }

  async close() {
    clearInterval(this.heartbeatTimer);
    clearInterval(this.snapshotTimer);
    for (const ws of this.liveSockets) {
      try {
        ws.terminate();
      } catch (_) {}
    }
    this.liveSockets.clear();
    await Promise.all([
      new Promise((resolve) => this.wssMain.close(() => resolve())),
      new Promise((resolve) => this.wssFleet.close(() => resolve())),
    ]);
  }
}

module.exports = {
  UnifiedWsGateway,
  cellKey,
  isWithinAoi,
};
