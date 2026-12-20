import type { ItemEntity } from '../../types/gameEntities';

export interface InventorySlot {
  itemId: string;
  name: string;
  itemType: ItemEntity['itemType'];
  quantity: number;
  valueDoubloons: number;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offeredItems: InventorySlot[];
  offeredDoubloons: number;
  status: 'pending' | 'accepted' | 'cancelled';
}

/**
 * Manages player inventory stacks and player-to-player MMO trade offers.
 */
export class EconomyManager {
  private readonly inventories = new Map<string, Map<string, InventorySlot>>();
  private readonly trades = new Map<string, TradeOffer>();

  addItem(playerId: string, slot: InventorySlot): void {
    let bag = this.inventories.get(playerId);
    if (!bag) {
      bag = new Map();
      this.inventories.set(playerId, bag);
    }
    const existing = bag.get(slot.itemId);
    if (existing) {
      existing.quantity += slot.quantity;
    } else {
      bag.set(slot.itemId, { ...slot });
    }
  }

  getInventory(playerId: string): InventorySlot[] {
    return Array.from(this.inventories.get(playerId)?.values() ?? []);
  }

  createTrade(
    fromPlayerId: string,
    toPlayerId: string,
    offeredItems: InventorySlot[],
    offeredDoubloons: number
  ): TradeOffer {
    const id = `trade_${Date.now()}`;
    const offer: TradeOffer = {
      id,
      fromPlayerId,
      toPlayerId,
      offeredItems,
      offeredDoubloons,
      status: 'pending',
    };
    this.trades.set(id, offer);
    return offer;
  }

  acceptTrade(tradeId: string): boolean {
    const trade = this.trades.get(tradeId);
    if (!trade || trade.status !== 'pending') return false;
    trade.status = 'accepted';
    for (const item of trade.offeredItems) {
      this.addItem(trade.toPlayerId, item);
    }
    return true;
  }
}
