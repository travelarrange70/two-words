import type { FactionId, GeoCoordinates } from '../../types/gameEntities';

export interface GuildFleet {
  id: string;
  name: string;
  faction: FactionId;
  leaderId: string;
  memberIds: string[];
  mottoTwoWords: [string, string];
}

export interface CoopBridgeParty {
  id: string;
  memberIds: string[];
  midpointGeo: GeoCoordinates;
  sharedWords: [string, string];
  bonusMultiplier: number;
}

/**
 * Manages MMO Guilds/Fleets and real-world Co-op Bridge parties.
 */
export class CommunityManager {
  private readonly guilds = new Map<string, GuildFleet>();
  private readonly parties = new Map<string, CoopBridgeParty>();

  createGuild(name: string, faction: FactionId, leaderId: string, mottoTwoWords: [string, string]): GuildFleet {
    const id = `guild_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const guild: GuildFleet = { id, name, faction, leaderId, memberIds: [leaderId], mottoTwoWords };
    this.guilds.set(id, guild);
    return guild;
  }

  joinGuild(guildId: string, playerId: string): boolean {
    const guild = this.guilds.get(guildId);
    if (!guild || guild.memberIds.includes(playerId)) return false;
    guild.memberIds.push(playerId);
    return true;
  }

  formCoopBridge(memberIds: string[], midpointGeo: GeoCoordinates, sharedWords: [string, string]): CoopBridgeParty {
    const id = `bridge_${Date.now()}`;
    const party: CoopBridgeParty = {
      id,
      memberIds: [...new Set(memberIds)],
      midpointGeo,
      sharedWords,
      bonusMultiplier: 1.5 + Math.max(0, memberIds.length - 2) * 0.25,
    };
    this.parties.set(id, party);
    return party;
  }

  listGuilds(): GuildFleet[] {
    return Array.from(this.guilds.values());
  }

  listParties(): CoopBridgeParty[] {
    return Array.from(this.parties.values());
  }
}
