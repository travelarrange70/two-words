import type { MmoReplicationPacket } from '../mmo/mmoClient';

export interface FleetSyncPayload {
  playerId: string;
  name: string;
  lat: number;
  lng: number;
  altitude?: number;
  heading: number;
  ship: string;
  faction: string;
  platform?: string;
}

export interface FleetPeer {
  id: string;
  name: string;
  lat: number;
  lng: number;
  altitude?: number;
  heading: number;
  ship: string;
  faction: string;
  doubloons?: number;
  lastSeen?: number;
}

export interface FleetSyncResponse {
  success: boolean;
  count: number;
  peers: FleetPeer[];
  events?: unknown[];
  messages?: unknown[];
}

export interface LeaderboardEntry {
  playerId: string;
  name: string;
  doubloons: number;
  faction?: string;
}

const API_BASE = '/api';

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`API ${path} failed: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`API ${path} failed: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

export const pirateApi = {
  syncFleet(payload: FleetSyncPayload): Promise<FleetSyncResponse> {
    return postJson<FleetSyncResponse>('/fleet/sync', payload);
  },

  reportLoot(playerId: string, itemId: string, valueDoubloons: number): Promise<{ ok: boolean; doubloons?: number }> {
    return postJson('/fleet/loot', { playerId, itemId, valueDoubloons });
  },

  savePlayer(playerId: string, data: Record<string, unknown>): Promise<{ ok: boolean }> {
    return postJson('/save', { playerId, ...data });
  },

  loadPlayer(playerId: string): Promise<Record<string, unknown>> {
    return getJson(`/load?playerId=${encodeURIComponent(playerId)}`);
  },

  getLeaderboard(): Promise<{ leaderboard: LeaderboardEntry[] }> {
    return getJson('/leaderboard');
  },

  getBuildings(): Promise<{ buildings?: Array<{ id?: string | number; name?: string; lat: number; lng?: number; lon?: number; height?: number; type?: string }> }> {
    return getJson('/buildings');
  },

  getLocalActivities(wordA: string, wordB: string, lat: number, lng: number): Promise<Record<string, unknown>> {
    return getJson(
      `/activities/local?word_a=${encodeURIComponent(wordA)}&word_b=${encodeURIComponent(wordB)}&lat=${lat}&lng=${lng}`
    );
  },

  getPipelineMetrics(): Promise<Record<string, unknown>> {
    return getJson('/pipeline/metrics');
  },
};

export interface FleetChatMessage {
  playerId: string;
  name: string;
  faction?: string;
  text: string;
  timestamp: number;
}

export interface FleetEmoteEvent {
  playerId: string;
  name: string;
  emote: string;
  timestamp: number;
}

export interface FleetBeaconEvent {
  id: string;
  playerId: string;
  name: string;
  lat: number;
  lng: number;
  label: string;
  timestamp: number;
}

export interface FleetCrewInviteEvent {
  fromPlayerId: string;
  fromName: string;
  crewName: string;
  timestamp: number;
}

export interface FleetTerritoryEvent {
  nodeId: string;
  nodeName: string;
  faction: string;
  progress: number;
  playerName: string;
  timestamp: number;
}

export interface FleetWhisperEvent {
  fromPlayerId: string;
  fromName: string;
  targetName: string;
  text: string;
  timestamp: number;
}

export interface FleetDuelChallengeEvent {
  fromPlayerId: string;
  fromName: string;
  targetName: string;
  timestamp: number;
}

export interface FleetRaidEvent {
  playerId: string;
  playerName: string;
  bossName: string;
  damage: number;
  timestamp: number;
}

export interface FleetMmoEvent {
  packetType: 'state' | 'ability' | 'interact';
  playerId: string;
  zoneId: string;
  timestamp: number;
  payload: Record<string, unknown>;
}

export interface FleetSocketCallbacks {
  onStatusChange?: (connected: boolean) => void;
  onRoster?: (peers: FleetPeer[]) => void;
  onPeerJoined?: (peer: FleetPeer) => void;
  onPeerMoved?: (playerId: string, lat: number, lng: number, heading: number) => void;
  onPeerLeft?: (playerId: string) => void;
  onChat?: (msg: FleetChatMessage) => void;
  onEmote?: (evt: FleetEmoteEvent) => void;
  onBeacon?: (evt: FleetBeaconEvent) => void;
  onCrewInvite?: (evt: FleetCrewInviteEvent) => void;
  onTerritoryCapture?: (evt: FleetTerritoryEvent) => void;
  onWhisper?: (evt: FleetWhisperEvent) => void;
  onDuelChallenge?: (evt: FleetDuelChallengeEvent) => void;
  onRaidDamage?: (evt: FleetRaidEvent) => void;
  onMmoEvent?: (evt: FleetMmoEvent) => void;
  onWorldSyncUpdate?: (payload: Record<string, unknown>) => void;
}

export class FleetSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private pongTimeoutTimer: number | null = null;
  private reconnectAttempts = 0;
  private intentionalDisconnect = false;
  private wsAbort: AbortController | null = null;
  private pendingQueue: unknown[] = [];
  private activeCallbacks: FleetSocketCallbacks | null = null;
  private connected = false;
  private readonly maxQueueSize = 64;

  isConnected(): boolean {
    return this.connected && this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  connect(joinPayload: FleetSyncPayload, callbacks: FleetSocketCallbacks): void {
    this.intentionalDisconnect = false;
    this.activeCallbacks = callbacks;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHeartbeat();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore close errors on stale socket
      }
      this.ws = null;
    }
    // Detach listeners from the previous socket so a late close/error cannot
    // schedule a duplicate reconnect against the new connection.
    this.wsAbort?.abort();
    this.wsAbort = null;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/fleet`;
    const abort = new AbortController();
    this.wsAbort = abort;
    const on = <K extends keyof WebSocketEventMap>(
      type: K,
      listener: (this: WebSocket, ev: WebSocketEventMap[K]) => void
    ) => this.ws?.addEventListener(type, listener, { signal: abort.signal });
    try {
      this.ws = new WebSocket(url);
    } catch {
      this.setConnected(false);
      this.scheduleReconnect(joinPayload, callbacks);
      return;
    }

    on('open', () => {
      this.reconnectAttempts = 0;
      this.setConnected(true);
      this.sendImmediate({
        type: 'join',
        playerId: joinPayload.playerId,
        name: joinPayload.name,
        ship: joinPayload.ship,
        faction: joinPayload.faction,
        lat: joinPayload.lat,
        lng: joinPayload.lng,
        heading: joinPayload.heading,
      });
      this.flushPendingQueue();
      this.startHeartbeat();
    });

    on('close', () => {
      this.stopHeartbeat();
      this.setConnected(false);
      if (!this.intentionalDisconnect) {
        this.scheduleReconnect(joinPayload, callbacks);
      }
    });

    on('error', () => {
      this.stopHeartbeat();
      this.setConnected(false);
      this.scheduleReconnect(joinPayload, callbacks);
    });

    on('message', (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.type === 'pong' || msg.type === 'PONG') {
          if (this.pongTimeoutTimer !== null) {
            window.clearTimeout(this.pongTimeoutTimer);
            this.pongTimeoutTimer = null;
          }
          return;
        }
        if (msg.type === 'ping') {
          this.sendImmediate({ type: 'pong', ts: Date.now() });
          return;
        }
        if (msg.type === 'fleet_roster' && Array.isArray(msg.players)) {
          callbacks.onRoster?.(msg.players.filter((p: FleetPeer) => p.id !== joinPayload.playerId));
        } else if (msg.type === 'player_joined' && msg.player && msg.player.id !== joinPayload.playerId) {
          callbacks.onPeerJoined?.(msg.player as FleetPeer);
        } else if (
          msg.type === 'player_moved' &&
          msg.playerId &&
          msg.playerId !== joinPayload.playerId &&
          Number.isFinite(msg.lat) &&
          Number.isFinite(msg.lng) &&
          Math.abs(msg.lat) <= 90 &&
          Math.abs(msg.lng) <= 180
        ) {
          callbacks.onPeerMoved?.(msg.playerId, msg.lat, msg.lng, Number.isFinite(msg.heading) ? msg.heading : 0);
        } else if (msg.type === 'fleet_snapshot' && Array.isArray(msg.peers)) {
          for (const peer of msg.peers) {
            if (!peer || peer.playerId === joinPayload.playerId) continue;
            if (!Number.isFinite(peer.lat) || !Number.isFinite(peer.lng)) continue;
            callbacks.onPeerMoved?.(peer.playerId, peer.lat, peer.lng, Number.isFinite(peer.heading) ? peer.heading : 0);
          }
        } else if (msg.type === 'player_left' && msg.playerId) {
          callbacks.onPeerLeft?.(msg.playerId);
        } else if (msg.type === 'fleet_chat' && msg.text) {
          callbacks.onChat?.({
            playerId: msg.playerId ?? 'unknown',
            name: msg.name ?? 'Pirate',
            faction: msg.faction,
            text: String(msg.text),
            timestamp: msg.timestamp ?? Date.now(),
          });
        } else if (msg.type === 'fleet_emote' && msg.emote) {
          callbacks.onEmote?.({
            playerId: msg.playerId ?? 'unknown',
            name: msg.name ?? 'Pirate',
            emote: String(msg.emote),
            timestamp: msg.timestamp ?? Date.now(),
          });
        } else if (
          msg.type === 'fleet_beacon' &&
          Number.isFinite(msg.lat) &&
          Number.isFinite(msg.lng)
        ) {
          callbacks.onBeacon?.({
            id: msg.id ?? `beacon_${Date.now()}`,
            playerId: msg.playerId ?? 'unknown',
            name: msg.name ?? 'Pirate',
            lat: msg.lat,
            lng: msg.lng,
            label: msg.label ?? 'Treasure Beacon',
            timestamp: msg.timestamp ?? Date.now(),
          });
        } else if (msg.type === 'crew_invite') {
          callbacks.onCrewInvite?.({
            fromPlayerId: msg.fromPlayerId ?? 'unknown',
            fromName: msg.fromName ?? 'Captain',
            crewName: msg.crewName ?? 'Corsair Crew',
            timestamp: msg.timestamp ?? Date.now(),
          });
        } else if (msg.type === 'territory_capture' && msg.nodeId) {
          callbacks.onTerritoryCapture?.({
            nodeId: msg.nodeId,
            nodeName: msg.nodeName ?? 'Harbor',
            faction: msg.faction ?? 'corsairs',
            progress: Number(msg.progress ?? 0),
            playerName: msg.playerName ?? 'Captain',
            timestamp: msg.timestamp ?? Date.now(),
          });
        } else if (msg.type === 'fleet_whisper' && msg.text) {
          callbacks.onWhisper?.({
            fromPlayerId: msg.fromPlayerId ?? 'unknown',
            fromName: msg.fromName ?? 'Pirate',
            targetName: msg.targetName ?? '',
            text: String(msg.text),
            timestamp: msg.timestamp ?? Date.now(),
          });
        } else if (msg.type === 'duel_challenge') {
          callbacks.onDuelChallenge?.({
            fromPlayerId: msg.fromPlayerId ?? 'unknown',
            fromName: msg.fromName ?? 'Pirate',
            targetName: msg.targetName ?? '',
            timestamp: msg.timestamp ?? Date.now(),
          });
        } else if (msg.type === 'raid_damage' && typeof msg.damage === 'number') {
          callbacks.onRaidDamage?.({
            playerId: msg.playerId ?? 'unknown',
            playerName: msg.playerName ?? 'Pirate',
            bossName: msg.bossName ?? 'Abyssal Kraken',
            damage: msg.damage,
            timestamp: msg.timestamp ?? Date.now(),
          });
        } else if (msg.type === 'mmo_event' && msg.playerId !== joinPayload.playerId) {
          callbacks.onMmoEvent?.({
            packetType: msg.packetType ?? 'interact',
            playerId: msg.playerId ?? 'unknown',
            zoneId: msg.zoneId ?? 'surface_harbor',
            timestamp: msg.timestamp ?? Date.now(),
            payload: (msg.payload as Record<string, unknown>) ?? {},
          });
        } else if (msg.type === 'WORLD_SYNC_UPDATE') {
          callbacks.onWorldSyncUpdate?.(msg as Record<string, unknown>);
        }
      } catch {
        // Ignore malformed WS frames
      }
    });
  }

  sendPosition(lat: number, lng: number, heading: number): void {
    this.send({ type: 'position', lat, lng, heading });
  }

  sendMmoPacket(packet: MmoReplicationPacket): void {
    this.send({
      type: 'mmo_packet',
      packetType: packet.type,
      playerId: packet.playerId,
      zoneId: packet.zoneId,
      timestamp: packet.timestamp,
      payload: packet.payload,
    });
  }

  sendChat(text: string): void {
    this.send({ type: 'fleet_chat', text, timestamp: Date.now() });
  }

  sendEmote(emote: string): void {
    this.send({ type: 'fleet_emote', emote, timestamp: Date.now() });
  }

  sendBeacon(lat: number, lng: number, label: string): void {
    this.send({ type: 'fleet_beacon', lat, lng, label, timestamp: Date.now() });
  }

  sendCrewInvite(crewName: string): void {
    this.send({ type: 'crew_invite', crewName, timestamp: Date.now() });
  }

  sendTerritoryCapture(nodeId: string, nodeName: string, faction: string, progress: number): void {
    this.send({ type: 'territory_capture', nodeId, nodeName, faction, progress, timestamp: Date.now() });
  }

  sendWhisper(targetName: string, text: string): void {
    this.send({ type: 'fleet_whisper', targetName, text, timestamp: Date.now() });
  }

  sendDuelChallenge(targetName: string): void {
    this.send({ type: 'duel_challenge', targetName, timestamp: Date.now() });
  }

  sendRaidDamage(bossName: string, damage: number): void {
    this.send({ type: 'raid_damage', bossName, damage, timestamp: Date.now() });
  }

  disconnect(): void {
    this.intentionalDisconnect = true;
    this.stopHeartbeat();
    this.setConnected(false);
    this.pendingQueue = [];
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.wsAbort?.abort();
    this.wsAbort = null;
    this.ws?.close();
    this.ws = null;
  }

  private setConnected(next: boolean): void {
    if (this.connected !== next) {
      this.connected = next;
      this.activeCallbacks?.onStatusChange?.(next);
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      this.sendImmediate({ type: 'ping', ts: Date.now() });
      if (this.pongTimeoutTimer !== null) window.clearTimeout(this.pongTimeoutTimer);
      this.pongTimeoutTimer = window.setTimeout(() => {
        // Force socket recycle if server stops responding to heartbeats
        try {
          this.ws?.close();
        } catch {
          // ignore
        }
      }, 8000);
    }, 15000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.pongTimeoutTimer !== null) {
      window.clearTimeout(this.pongTimeoutTimer);
      this.pongTimeoutTimer = null;
    }
  }

  private scheduleReconnect(joinPayload: FleetSyncPayload, callbacks: FleetSocketCallbacks): void {
    if (this.intentionalDisconnect || this.reconnectTimer !== null) return;
    const baseDelay = Math.min(30000, 1000 * Math.pow(2, this.reconnectAttempts));
    const jitter = Math.floor(Math.random() * 400);
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect(joinPayload, callbacks);
    }, baseDelay + jitter);
  }

  private sendImmediate(data: unknown): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
      return true;
    }
    return false;
  }

  private flushPendingQueue(): void {
    while (this.pendingQueue.length > 0 && this.ws?.readyState === WebSocket.OPEN) {
      const next = this.pendingQueue.shift();
      this.sendImmediate(next);
    }
  }

  private send(data: unknown): void {
    if (!this.sendImmediate(data)) {
      if (this.pendingQueue.length >= this.maxQueueSize) {
        this.pendingQueue.shift();
      }
      this.pendingQueue.push(data);
    }
  }
}
