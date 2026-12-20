import { gameEventBus } from '../core/eventBus';

export interface MmoReplicationPacket {
  type: 'state' | 'ability' | 'interact';
  playerId: string;
  zoneId: string;
  timestamp: number;
  payload: Record<string, unknown>;
}

export type PacketSender = (packet: MmoReplicationPacket) => void;

/**
 * Bridges local EventBus gameplay events to multiplayer WebSocket/REST replication.
 */
export class MmoReplicationClient {
  private readonly playerId: string;
  private zoneId = 'surface_harbor';
  private sender: PacketSender | null = null;
  private unsubscribers: Array<() => void> = [];

  constructor(playerId: string) {
    this.playerId = playerId;
  }

  setZone(zoneId: string): void {
    this.zoneId = zoneId;
  }

  connect(sender: PacketSender): void {
    this.disconnect();
    this.sender = sender;

    this.unsubscribers.push(
      gameEventBus.on('state:changed', (payload) => {
        this.emitPacket('state', payload);
      }),
      gameEventBus.on('ability:activated', (payload) => {
        this.emitPacket('ability', payload);
      }),
      gameEventBus.on('world:interact', (payload) => {
        this.emitPacket('interact', payload);
      })
    );
  }

  disconnect(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
    this.sender = null;
  }

  private emitPacket(type: MmoReplicationPacket['type'], payload: Record<string, unknown>): void {
    if (!this.sender) return;
    this.sender({
      type,
      playerId: this.playerId,
      zoneId: this.zoneId,
      timestamp: Date.now(),
      payload,
    });
  }
}
