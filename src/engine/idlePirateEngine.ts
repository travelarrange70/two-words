import {
  VERTICAL_QUEST_BY_CLUE,
  chartBuilding,
  chartIsland,
  getCollectionProgress,
  getVerticalQuestState,
  loadCollection,
  salvageBuilding,
  saveCollection,
  type CollectionProgress,
  type CollectionState,
  type VerticalQuest,
  type VerticalQuestState,
} from './verticalClueQuests';

export interface IdleActivityEvent {
  id: string;
  timestamp: number;
  icon: string;
  title: string;
  detail: string;
  doubloonsEarned: number;
  resonanceEarned: number;
  wordPair: string;
}

export interface OfflineVoyageSummary {
  elapsedMinutes: number;
  doubloonsEarned: number;
  resonanceEarned: number;
  wordPair: string;
  /**
   * True while the rewards are held in the engine until the Voyage Log "Claim"
   * action. When true, doubloonsEarned/resonanceEarned are 0 and the real amounts
   * are in pendingDoubloons/pendingResonance (the existing economy flow applies
   * them through onActivity when the claim is accepted).
   */
  claimPending?: boolean;
  pendingDoubloons?: number;
  pendingResonance?: number;
}

export interface IdlePirateCallbacks {
  onActivity: (event: IdleActivityEvent, state: IdlePirateSnapshot) => void;
  onOfflineSummary?: (summary: OfflineVoyageSummary) => void;
}

export interface IdlePirateSnapshot {
  wordA: string;
  wordB: string;
  crewRank: number;
  resonance: number;
  windMultiplier: number;
  promoteCost: number;
  dispatchCooldownSec: number;
}

const MAX_OFFLINE_MS = 8 * 60 * 60 * 1000; // 8 hours cap
const TICK_INTERVAL_MS = 9000;
const DISPATCH_COOLDOWN_MS = 25000;

interface ActivityTemplate {
  icon: string;
  title: string;
  detail: (a: string, b: string) => string;
  baseDoubloons: number;
  baseResonance: number;
}

const ACTIVITY_TEMPLATES: ActivityTemplate[] = [
  {
    icon: '🍾',
    title: 'Bottled Two-Words',
    detail: (a, b) => `Crew fished up a sealed bottle linking "${a}" & "${b}"`,
    baseDoubloons: 4,
    baseResonance: 3,
  },
  {
    icon: '🦜',
    title: 'Parrot Recon',
    detail: (a, b) => `Lookout spotted a "${a} ${b}" landmark on the horizon`,
    baseDoubloons: 5,
    baseResonance: 2,
  },
  {
    icon: '⚓',
    title: 'Harbor Salvage',
    detail: (a, b) => `Dredged submerged relics resonating with "${a}"`,
    baseDoubloons: 6,
    baseResonance: 2,
  },
  {
    icon: '🧭',
    title: 'Compass Echo',
    detail: (a, b) => `Two-Words needle aligned "${a}" → "${b}"`,
    baseDoubloons: 3,
    baseResonance: 4,
  },
  {
    icon: '⚔️',
    title: 'Skirmish Loot',
    detail: (a, b) => `Outmaneuvered a rival skiff near "${b}" waters`,
    baseDoubloons: 7,
    baseResonance: 2,
  },
  {
    icon: '🤝',
    title: 'Co-op Signal',
    detail: (a, b) => `Intercepted a distant explorer's "${a} + ${b}" wake`,
    baseDoubloons: 5,
    baseResonance: 5,
  },
];

export class IdlePirateEngine {
  private wordA: string;
  private wordB: string;
  private crewRank: number;
  private resonance: number;
  private windMultiplier = 1.0;
  private windBoostExpiresAt = 0;
  private lastDispatchAt = 0;
  private timerId: number | null = null;
  private callbacks: IdlePirateCallbacks;
  private collection: CollectionState = loadCollection();
  /** Offline rewards held until the Voyage Log Claim action (default). */
  private pendingOfflineClaim: OfflineVoyageSummary | null = null;

  constructor(
    opts: {
      wordA?: string;
      wordB?: string;
      crewRank?: number;
      resonance?: number;
      lastActiveAt?: number;
      /**
       * Legacy mode: credit the offline voyage immediately through onOfflineSummary.
       * Default false — rewards are held for the claimable Voyage Log modal.
       */
      autoCreditOffline?: boolean;
    },
    callbacks: IdlePirateCallbacks
  ) {
    this.wordA = opts.wordA || 'crimson';
    this.wordB = opts.wordB || 'tide';
    this.crewRank = Math.max(1, opts.crewRank ?? 1);
    this.resonance = Math.max(0, opts.resonance ?? 0);
    this.callbacks = callbacks;
    uiEngine = this;

    if (opts.lastActiveAt) {
      const elapsedMs = Math.min(MAX_OFFLINE_MS, Math.max(0, Date.now() - opts.lastActiveAt));
      if (elapsedMs >= 60_000) {
        const minutes = Math.floor(elapsedMs / 60_000);
        const doubloonsEarned = Math.max(5, Math.round(minutes * (1.2 + this.crewRank * 0.45)));
        const resonanceEarned = Math.max(2, Math.round(minutes * 0.6));
        if (opts.autoCreditOffline) {
          this.resonance += resonanceEarned;
          this.callbacks.onOfflineSummary?.({
            elapsedMinutes: minutes,
            doubloonsEarned,
            resonanceEarned,
            wordPair: `${this.wordA} + ${this.wordB}`,
          });
        } else {
          this.pendingOfflineClaim = {
            elapsedMinutes: minutes,
            doubloonsEarned: 0,
            resonanceEarned: 0,
            wordPair: `${this.wordA} + ${this.wordB}`,
            claimPending: true,
            pendingDoubloons: doubloonsEarned,
            pendingResonance: resonanceEarned,
          };
        }
      }
    }
  }

  start(): void {
    if (this.timerId !== null) return;
    this.timerId = window.setInterval(() => {
      this.runTick();
    }, TICK_INTERVAL_MS);
  }

  stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (uiEngine === this) uiEngine = null;
  }

  setTwoWords(wordA: string, wordB: string): void {
    const cleanA = wordA.trim() || this.wordA;
    const cleanB = wordB.trim() || this.wordB;
    this.wordA = cleanA;
    this.wordB = cleanB;
    this.boostFromExploration(`Tuned "${cleanA} + ${cleanB}"`, 0.5, 90_000);
  }

  /**
   * Active exploration (moving, claiming quests, collecting loot) boosts idle wind multiplier.
   */
  boostFromExploration(_reason: string, delta = 0.25, durationMs = 60_000): void {
    this.windMultiplier = Math.min(3.0, Number((this.windMultiplier + delta).toFixed(2)));
    this.windBoostExpiresAt = Math.max(this.windBoostExpiresAt, Date.now() + durationMs);
  }

  dispatchExpedition(): IdleActivityEvent | null {
    const now = Date.now();
    if (now - this.lastDispatchAt < DISPATCH_COOLDOWN_MS) {
      return null;
    }
    this.lastDispatchAt = now;
    const event = this.buildEvent(true);
    this.resonance += event.resonanceEarned;
    this.callbacks.onActivity(event, this.getSnapshot());
    return event;
  }

  promoteCrew(currentDoubloons: number): { ok: boolean; cost: number; newRank: number } {
    const cost = this.getPromoteCost();
    if (currentDoubloons < cost) {
      return { ok: false, cost, newRank: this.crewRank };
    }
    this.crewRank += 1;
    return { ok: true, cost, newRank: this.crewRank };
  }

  getPromoteCost(): number {
    return 40 + (this.crewRank - 1) * 35;
  }

  getSnapshot(): IdlePirateSnapshot {
    if (Date.now() > this.windBoostExpiresAt && this.windMultiplier > 1.0) {
      this.windMultiplier = Math.max(1.0, Number((this.windMultiplier - 0.15).toFixed(2)));
    }
    const cdMs = Math.max(0, DISPATCH_COOLDOWN_MS - (Date.now() - this.lastDispatchAt));
    return {
      wordA: this.wordA,
      wordB: this.wordB,
      crewRank: this.crewRank,
      resonance: this.resonance,
      windMultiplier: this.windMultiplier,
      promoteCost: this.getPromoteCost(),
      dispatchCooldownSec: Math.ceil(cdMs / 1000),
    };
  }

  /** Offline voyage rewards still held for the Voyage Log "Claim" action. */
  getPendingOfflineClaim(): OfflineVoyageSummary | null {
    return this.pendingOfflineClaim && this.pendingOfflineClaim.claimPending
      ? { ...this.pendingOfflineClaim }
      : null;
  }

  /**
   * Apply the held offline voyage through the existing economy flow: credits resonance
   * here and emits onActivity so the caller applies doubloons and persists the save.
   */
  claimOfflineVoyage(): boolean {
    const claim = this.pendingOfflineClaim;
    if (!claim || !claim.claimPending) return false;
    this.pendingOfflineClaim = null;
    this.resonance += claim.pendingResonance ?? 0;
    this.callbacks.onActivity(
      {
        id: `offline_claim_${Date.now()}`,
        timestamp: Date.now(),
        icon: '🌙',
        title: `Offline Voyage Claimed (${claim.elapsedMinutes}m)`,
        detail: `Returned to "${claim.wordPair}" and claimed +${claim.pendingDoubloons ?? 0}🪙 / +${claim.pendingResonance ?? 0}✨ from the idle voyage.`,
        doubloonsEarned: claim.pendingDoubloons ?? 0,
        resonanceEarned: claim.pendingResonance ?? 0,
        wordPair: claim.wordPair,
      },
      this.getSnapshot()
    );
    return true;
  }

  getCollection(): CollectionState {
    return this.collection;
  }

  getCollectionProgress(): CollectionProgress {
    return getCollectionProgress(this.collection);
  }

  getVerticalQuests(): VerticalQuestState[] {
    return getVerticalQuestState(this.collection);
  }

  /** Claim a Vertical Clue-to-Vault vault: charts + salvages the building and pays out. */
  claimVerticalQuest(clueId: string): {
    ok: boolean;
    reason?: string;
    quest: VerticalQuest | null;
    rewardDoubloons: number;
    rewardResonance: number;
    buildingId: number;
  } {
    const quest = VERTICAL_QUEST_BY_CLUE.get(clueId) ?? null;
    if (!quest) return { ok: false, reason: 'Unknown clue', quest: null, rewardDoubloons: 0, rewardResonance: 0, buildingId: -1 };
    if (this.collection.salvaged[quest.buildingId]) {
      return { ok: false, reason: 'Vault already salvaged', quest, rewardDoubloons: 0, rewardResonance: 0, buildingId: quest.buildingId };
    }
    this.collection = salvageBuilding(this.collection, quest.buildingId);
    saveCollection(this.collection);
    this.resonance += quest.rewardResonance;
    this.callbacks.onActivity(
      {
        id: `vault_${quest.clueId}_${Date.now()}`,
        timestamp: Date.now(),
        icon: '🏰',
        title: `Vault Claimed: ${quest.buildingName}`,
        detail: quest.clueText,
        doubloonsEarned: quest.rewardDoubloons,
        resonanceEarned: quest.rewardResonance,
        wordPair: `${this.wordA} + ${this.wordB}`,
      },
      this.getSnapshot()
    );
    return {
      ok: true,
      quest,
      rewardDoubloons: quest.rewardDoubloons,
      rewardResonance: quest.rewardResonance,
      buildingId: quest.buildingId,
    };
  }

  /** Survey a building so it appears in the Collection Log (no reward). */
  chartBuilding(buildingId: number): boolean {
    if (!this.collection.charted[buildingId] && !this.collection.salvaged[buildingId]) {
      this.collection = chartBuilding(this.collection, buildingId);
      saveCollection(this.collection);
      return true;
    }
    return false;
  }

  chartIsland(islandId: string): boolean {
    if (!this.collection.islandsCharted[islandId] && !this.collection.islandsSalvaged[islandId]) {
      this.collection = chartIsland(this.collection, islandId);
      saveCollection(this.collection);
      return true;
    }
    return false;
  }

  private runTick(): void {
    const event = this.buildEvent(false);
    this.resonance += event.resonanceEarned;
    this.callbacks.onActivity(event, this.getSnapshot());
  }

  private buildEvent(isDispatch: boolean): IdleActivityEvent {
    const tpl = ACTIVITY_TEMPLATES[Math.floor(Math.random() * ACTIVITY_TEMPLATES.length)];
    const mult = this.getSnapshot().windMultiplier;
    const rankBonus = 1 + (this.crewRank - 1) * 0.35;
    const dispatchBonus = isDispatch ? 2.2 : 1.0;

    const doubloonsEarned = Math.max(
      1,
      Math.round(tpl.baseDoubloons * mult * rankBonus * dispatchBonus)
    );
    const resonanceEarned = Math.max(
      1,
      Math.round(tpl.baseResonance * (isDispatch ? 2 : 1))
    );

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      icon: isDispatch ? '🚀' : tpl.icon,
      title: isDispatch ? `Expedition: ${this.wordA} + ${this.wordB}` : tpl.title,
      detail: tpl.detail(this.wordA, this.wordB),
      doubloonsEarned,
      resonanceEarned,
      wordPair: `${this.wordA} + ${this.wordB}`,
    };
  }
}

/**
 * The idle engine is created by main.ts before the HUD, so the HUD needs a way to
 * reach claim/reward APIs without changing that call site. This bridge is set by the
 * most recently constructed engine and cleared when it is stopped.
 */
let uiEngine: IdlePirateEngine | null = null;

export function getIdleEngineForUi(): IdlePirateEngine | null {
  return uiEngine;
}
