import { SEABED_Y } from './depthConstants';

/**
 * Vertical Clue-to-Vault data + persistent collection log (MMORPG_RESEARCH_MASTERPLAN.md
 * Phase 4, items 27 & 30 — web client).
 *
 * SUBMERGED_BUILDINGS is generated from Assets/Scripts/Generated/SubmergedBuildingTable.g.cs
 * (the same table `scripts/gen-submerged-buildings.cjs` produces from /api/buildings and
 * `scripts/check-submerged-parity.cjs` verifies). Keep it in sync with that generator; the
 * parity gate is the authority for ids/coords/heights.
 *
 * QUESTS are derived from the table (every 7th entry) so no building id is hardcoded here.
 * All vaults sit on the -120m seabed (submergedWorld.SEABED_Y).
 */

export const DEEP_VAULT_DEPTH_M = SEABED_Y;

export interface SubmergedBuildingRow {
  id: number;
  name: string;
  type: string;
  lat: number;
  lon: number;
  height: number;
  levels: number;
}

export const SUBMERGED_BUILDINGS: readonly SubmergedBuildingRow[] = [
  { id: 22971147, name: "Oakland Marriott City Center", type: "hotel", lat: 37.8021143, lon: -122.2731461, height: 83, levels: 21 },
  { id: 22971155, name: "The Leamington", type: "yes", lat: 37.8069495, lon: -122.2676058, height: 49, levels: 11 },
  { id: 25169843, name: "Oakland Hotel", type: "yes", lat: 37.802359, lon: -122.2672454, height: 41, levels: 7 },
  { id: 25169852, name: "Atlas Apartments", type: "apartments", lat: 37.8032734, lon: -122.26959, height: 122, levels: 40 },
  { id: 25347592, name: "Alice House Apartments", type: "apartments", lat: 37.8028908, lon: -122.2665593, height: 21, levels: 6 },
  { id: 27809056, name: "Ronald V. Dellums Federal Building", type: "public", lat: 37.8048181, lon: -122.2746533, height: 113, levels: 18 },
  { id: 31149191, name: "Fox Oakland Theater", type: "theatre", lat: 37.8080746, lon: -122.2705448, height: 10.5, levels: 3 },
  { id: 31149229, name: "Cathedral Building", type: "yes", lat: 37.8062119, lon: -122.270235, height: 42, levels: 12 },
  { id: 32829462, name: "Howden Building", type: "yes", lat: 37.8054114, lon: -122.2670743, height: 10.5, levels: 3 },
  { id: 34610433, name: "Building #34610433", type: "yes", lat: 37.8059219, lon: -122.2714376, height: 10.5, levels: 3 },
  { id: 34610438, name: "Westlake Building", type: "yes", lat: 37.8061287, lon: -122.2715355, height: 43, levels: 11 },
  { id: 34610443, name: "Building #34610443", type: "yes", lat: 37.8060715, lon: -122.2712906, height: 10.5, levels: 3 },
  { id: 34610471, name: "Rotunda Building", type: "yes", lat: 37.8057896, lon: -122.2710764, height: 39, levels: 8 },
  { id: 34958134, name: "Oakland Convention Center", type: "yes", lat: 37.8024427, lon: -122.2741177, height: 17.5, levels: 5 },
  { id: 36976591, name: "Floral Depot", type: "retail", lat: 37.808231, lon: -122.2695546, height: 3.5, levels: 1 },
  { id: 36976597, name: "Lyon Building", type: "yes", lat: 37.8080517, lon: -122.2692335, height: 7, levels: 2 },
  { id: 36976599, name: "Broadway", type: "yes", lat: 37.8081839, lon: -122.2692129, height: 10.5, levels: 3 },
  { id: 36976604, name: "Manivest Building", type: "yes", lat: 37.8078214, lon: -122.2685604, height: 14, levels: 4 },
  { id: 36977526, name: "1333 Broadway Building", type: "yes", lat: 37.8041437, lon: -122.2719327, height: 39, levels: 10 },
  { id: 36977527, name: "475 14th Street Building", type: "yes", lat: 37.8045336, lon: -122.2723662, height: 48, levels: 12 },
  { id: 36977558, name: "505 14th Street Building", type: "yes", lat: 37.8047303, lon: -122.272894, height: 48, levels: 12 },
  { id: 36977600, name: "1300 Clay Street Building", type: "yes", lat: 37.8048703, lon: -122.2735238, height: 44, levels: 11 },
  { id: 36977642, name: "1111 Broadway Building", type: "office", lat: 37.8028526, lon: -122.2729109, height: 110, levels: 24 },
  { id: 36977687, name: "Building #36977687", type: "yes", lat: 37.8034481, lon: -122.2737865, height: 10.5, levels: 3 },
  { id: 36977811, name: "Lionel J. Wilson Building", type: "yes", lat: 37.8049911, lon: -122.2711226, height: 36, levels: 8 },
  { id: 36977855, name: "Oakland City Hall", type: "public", lat: 37.8053055, lon: -122.272568, height: 98, levels: 18 },
  { id: 36978056, name: "Dalziel Building", type: "yes", lat: 37.8060921, lon: -122.2724692, height: 21, levels: 6 },
  { id: 36978078, name: "15th Street", type: "yes", lat: 37.805808, lon: -122.2737548, height: 10.5, levels: 3 },
  { id: 36978080, name: "14th Street", type: "yes", lat: 37.8056756, lon: -122.2739821, height: 14, levels: 4 },
  { id: 36978098, name: "Carlos Wikerson Adcock Joyner Apartments", type: "yes", lat: 37.8064768, lon: -122.2716449, height: 21, levels: 6 },
  { id: 36978116, name: "Girls Inc", type: "yes", lat: 37.8064134, lon: -122.2709902, height: 14, levels: 4 },
  { id: 36978167, name: "Building #36978167", type: "yes", lat: 37.8051029, lon: -122.2694844, height: 7, levels: 2 },
  { id: 36978174, name: "Franklin Street", type: "yes", lat: 37.8048507, lon: -122.2689032, height: 7, levels: 2 },
  { id: 36978185, name: "Envision Academy of Arts & Technology", type: "yes", lat: 37.8047057, lon: -122.2683938, height: 17.5, levels: 5 },
  { id: 36978190, name: "Webster Street", type: "yes", lat: 37.8049918, lon: -122.2682316, height: 10.5, levels: 3 },
  { id: 36978195, name: "Webster Street", type: "yes", lat: 37.8051729, lon: -122.2681084, height: 10.5, levels: 3 },
  { id: 36978197, name: "Webster Street", type: "yes", lat: 37.8054559, lon: -122.2679574, height: 10.5, levels: 3 },
  { id: 36978202, name: "AC Transit", type: "yes", lat: 37.8054267, lon: -122.268532, height: 35, levels: 10 },
  { id: 36978211, name: "Broadway", type: "yes", lat: 37.8059783, lon: -122.2696804, height: 10.5, levels: 3 },
  { id: 36978222, name: "Resurrection Oakland", type: "yes", lat: 37.8064914, lon: -122.268681, height: 10.5, levels: 3 },
  { id: 36978224, name: "1700 Broadway", type: "office", lat: 37.8066981, lon: -122.2694006, height: 44, levels: 11 },
  { id: 36978226, name: "Youth Radio", type: "office", lat: 37.8069124, lon: -122.2699391, height: 10.5, levels: 3 },
  { id: 36978231, name: "Oakstop", type: "yes", lat: 37.8070776, lon: -122.2698652, height: 7, levels: 2 },
  { id: 36978232, name: "Broadway", type: "yes", lat: 37.8072055, lon: -122.2698221, height: 10.5, levels: 3 },
  { id: 36978252, name: "Telegraph Avenue", type: "yes", lat: 37.8070401, lon: -122.270538, height: 7, levels: 2 },
  { id: 36978254, name: "Telegraph Avenue", type: "yes", lat: 37.8071855, lon: -122.2705068, height: 3.5, levels: 1 },
  { id: 36978260, name: "Telegraph Avenue", type: "yes", lat: 37.8072831, lon: -122.2704826, height: 3.5, levels: 1 },
  { id: 36978261, name: "Broadway", type: "yes", lat: 37.8068863, lon: -122.2690911, height: 14, levels: 4 },
  { id: 36978264, name: "East Bay Paratransit", type: "yes", lat: 37.8072009, lon: -122.2690559, height: 10.5, levels: 3 },
  { id: 36978273, name: "Broadway", type: "yes", lat: 37.8074927, lon: -122.2688432, height: 17.5, levels: 5 },
  { id: 36978310, name: "Oakland Ice Center", type: "yes", lat: 37.8074203, lon: -122.2714359, height: 10.5, levels: 3 },
  { id: 36978311, name: "Piedmont Piano Company", type: "yes", lat: 37.8076605, lon: -122.2720523, height: 10.5, levels: 3 },
  { id: 36978324, name: "17th Street", type: "yes", lat: 37.8071539, lon: -122.2708267, height: 14, levels: 4 },
  { id: 36978395, name: "East Bay Asian Local Development Corporation", type: "yes", lat: 37.8082954, lon: -122.2728866, height: 10.5, levels: 3 },
  { id: 36978501, name: "Building #36978501", type: "yes", lat: 37.8041774, lon: -122.2700605, height: 14, levels: 4 },
  { id: 36978519, name: "1330 Broadway Building", type: "yes", lat: 37.8038953, lon: -122.2708089, height: 91, levels: 21 },
  { id: 36978526, name: "Financial Center Building", type: "yes", lat: 37.8037132, lon: -122.270345, height: 65, levels: 15 },
  { id: 36978527, name: "Everis Building", type: "yes", lat: 37.8038884, lon: -122.2695146, height: 28, levels: 7 },
  { id: 36978535, name: "Broadway", type: "yes", lat: 37.8029501, lon: -122.2715471, height: 28, levels: 8 },
  { id: 36978551, name: "Broadway", type: "yes", lat: 37.8032765, lon: -122.2713491, height: 7, levels: 2 },
  { id: 36978562, name: "University of California Administration Building", type: "yes", lat: 37.8022953, lon: -122.2714711, height: 46, levels: 12 },
  { id: 36979127, name: "East Bay Municipal Utility District", type: "yes", lat: 37.8012483, lon: -122.2708799, height: 36, levels: 10 },
  { id: 36979208, name: "1901 Franklin St. Garage", type: "yes", lat: 37.8077506, lon: -122.2679955, height: 17.5, levels: 5 },
  { id: 89535132, name: "The Nieves Law Firm", type: "yes", lat: 37.8069735, lon: -122.2723694, height: 10.5, levels: 3 },
  { id: 89535257, name: "Nicholl Block", type: "yes", lat: 37.8014656, lon: -122.2741545, height: 10.5, levels: 3 },
  { id: 89535260, name: "The Henry House", type: "yes", lat: 37.8013332, lon: -122.2738303, height: 10.5, levels: 3 },
  { id: 89535262, name: "The Washington Inn", type: "hotel", lat: 37.8017715, lon: -122.2740292, height: 14, levels: 4 },
  { id: 91164876, name: "Building #91164876", type: "yes", lat: 37.8064262, lon: -122.2701572, height: 10.5, levels: 3 },
  { id: 91164878, name: "Telegraph Avenue", type: "commercial", lat: 37.806558, lon: -122.2706549, height: 21, levels: 6 },
  { id: 91164893, name: "Telegraph Avenue", type: "yes", lat: 37.8073493, lon: -122.2704662, height: 10.5, levels: 3 },
  { id: 91164895, name: "Gryphon Building", type: "yes", lat: 37.8065822, lon: -122.2700903, height: 10.5, levels: 3 },
  { id: 91164913, name: "San Pablo Avenue", type: "yes", lat: 37.8065414, lon: -122.2722389, height: 10.5, levels: 3 },
  { id: 91164918, name: "519 Uptown", type: "yes", lat: 37.8067064, lon: -122.2709794, height: 17.5, levels: 5 },
  { id: 91164922, name: "Wakefield Building", type: "yes", lat: 37.8066072, lon: -122.2690054, height: 27, levels: 7 },
  { id: 91164925, name: "17th Street", type: "yes", lat: 37.8066122, lon: -122.2692655, height: 10.5, levels: 3 },
  { id: 91164929, name: "Telegraph Avenue", type: "yes", lat: 37.8065035, lon: -122.2701226, height: 10.5, levels: 3 },
  { id: 91164931, name: "Broadway", type: "yes", lat: 37.8063683, lon: -122.2701828, height: 7, levels: 2 },
  { id: 91164934, name: "Telegraph Avenue", type: "yes", lat: 37.8074737, lon: -122.2704357, height: 10.5, levels: 3 },
  { id: 91164954, name: "Telegraph Avenue", type: "yes", lat: 37.8067607, lon: -122.270605, height: 10.5, levels: 3 },
  { id: 91164956, name: "The Rotunda Garage", type: "yes", lat: 37.8067656, lon: -122.271508, height: 17.5, levels: 5 },
];

export const SUBMERGED_BUILDING_COUNT = SUBMERGED_BUILDINGS.length;

/** The four named islands (matches entityManager.ts island table). */
export interface SeaIsland {
  id: string;
  name: string;
  accent: string;
  nodeType: string;
}

export const SEA_ISLANDS: readonly SeaIsland[] = [
  { id: 'node_harbor_1', name: 'Oakland Corsair Harbor', accent: '#ef4444', nodeType: 'harbor' },
  { id: 'node_island_tetsuo', name: "Tetsuo's Neon Dojo Isle", accent: '#38bdf8', nodeType: 'lighthouse' },
  { id: 'node_island_cove', name: 'Crimson Cove Island', accent: '#f59e0b', nodeType: 'harbor' },
  { id: 'node_island_shrine', name: 'Shinkai Shrine Atoll', accent: '#a855f7', nodeType: 'lighthouse' },
];

export interface VerticalQuest {
  clueId: string;
  clueText: string;
  buildingId: number;
  buildingName: string;
  depth: number;
  rewardDoubloons: number;
  rewardResonance: number;
}

/** Deterministic clue -> vault lookup sampled from the generated building table. */
const QUEST_STRIDE = 7;

const QUEST_CLUES: string[] = [
  'A surface chart bleeds through the fog and points at a hotel roof that should not exist underwater.',
  'The parrot dropped a brass key beside a Leamington-sized tower; the vault is directly below its flagpole.',
  'A drowned street sign names an apartment block whose windows glow from the seabed.',
  'The dockmaster’s ledger lists a federal building as “unloaded cargo — recover at -120m”.',
  'A theater marquee is visible through the water; the orchestra pit leads to a sealed vault.',
  'The cathedral’s bells ring underwater once an hour; the steward’s chest rests beneath the crossing.',
  'A narrow office tower casts a shadow on the abyss; the vault is in its submerged lobby.',
  'City Hall’s flood bells mark the deep archive; the sealed door is at the base of the steps.',
  'A convention-center blueprint shows a sealed sublevel that does not appear on any surface map.',
  'The utility district’s pump house hums at -120m; the vault sits beside the intake grate.',
  'A hospital wing’s loading bay opens downward; the captain’s ledger names a medical vault.',
  'The rotunda garage’s lift shaft runs straight to the seabed; the deed is locked inside.',
];

export const VERTICAL_QUESTS: readonly VerticalQuest[] = SUBMERGED_BUILDINGS.filter(
  (_, index) => index % QUEST_STRIDE === 0
).map((building, index) => ({
  clueId: `clue_vault_${String(index + 1).padStart(2, '0')}`,
  clueText: QUEST_CLUES[index % QUEST_CLUES.length],
  buildingId: building.id,
  buildingName: building.name,
  depth: DEEP_VAULT_DEPTH_M,
  rewardDoubloons: 35 + Math.round(building.height / 4),
  rewardResonance: 3 + Math.min(4, Math.floor(building.levels / 6)),
}));

export const VERTICAL_QUEST_BY_CLUE: ReadonlyMap<string, VerticalQuest> = new Map(
  VERTICAL_QUESTS.map((quest) => [quest.clueId, quest])
);

export interface QuestBeacon {
  clueId: string;
  buildingId: number;
  buildingName: string;
  lat: number;
  lon: number;
  depth: number;
  label: string;
}

/**
 * Depth-tagged beacon payloads for the active quests. The 3D scene consumes these via the
 * existing `GameEngine.spawnBeacon(lat, lng, label, id)` API (which also feeds the radar
 * blips and the 2D slippy-map pins), so callers only need to pass each beacon to that hook.
 */
export function buildQuestBeacons(clueIds: readonly string[]): QuestBeacon[] {
  return clueIds
    .map((clueId) => VERTICAL_QUEST_BY_CLUE.get(clueId))
    .filter((quest): quest is VerticalQuest => Boolean(quest))
    .map((quest) => {
      const building = SUBMERGED_BUILDINGS.find((b) => b.id === quest.buildingId);
      return {
        clueId: quest.clueId,
        buildingId: quest.buildingId,
        buildingName: quest.buildingName,
        lat: building?.lat ?? 0,
        lon: building?.lon ?? 0,
        depth: quest.depth,
        label: `⚓ ${quest.buildingName} · -120m vault · ${quest.clueId}`,
      };
    });
}

// ---------------------------------------------------------------------------
// Persistent collection log (80 buildings / 4 islands)
// ---------------------------------------------------------------------------

export interface CollectionState {
  version: 2;
  /** Buildings the crew has surveyed/charted. */
  charted: Record<number, true>;
  /** Buildings whose vault has been recovered. */
  salvaged: Record<number, true>;
  islandsCharted: Record<string, true>;
  islandsSalvaged: Record<string, true>;
  updatedAt: number;
}

export const COLLECTION_STORAGE_KEY = 'twowords_collection_v1';
export const COLLECTION_BUILDING_TOTAL = SUBMERGED_BUILDINGS.length;
export const COLLECTION_ISLAND_TOTAL = SEA_ISLANDS.length;

export function emptyCollection(): CollectionState {
  return {
    version: 2,
    charted: {},
    salvaged: {},
    islandsCharted: {},
    islandsSalvaged: {},
    updatedAt: Date.now(),
  };
}

function booleanMap(source: unknown): Record<string, true> {
  const out: Record<string, true> = {};
  if (!source || typeof source !== 'object') return out;
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    if (value === true) out[key] = true;
  }
  return out;
}

export function loadCollection(): CollectionState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return emptyCollection();
    const raw = window.localStorage.getItem(COLLECTION_STORAGE_KEY);
    if (!raw) return emptyCollection();
    const parsed = JSON.parse(raw) as Partial<CollectionState> | null;
    // Tolerate the earlier single-flag shape (buildings: Record<id, 'charted'|'salvaged'>).
    const legacyBuildings = (parsed as { buildings?: Record<string, unknown> } | null)?.buildings;
    const charted = booleanMap(parsed?.charted);
    const salvaged = booleanMap(parsed?.salvaged);
    if (legacyBuildings) {
      for (const [key, value] of Object.entries(legacyBuildings)) {
        const id = Number(key);
        if (!Number.isFinite(id)) continue;
        if (value === 'salvaged') {
          salvaged[id] = true;
          charted[id] = true;
        } else {
          charted[id] = true;
        }
      }
    }
    return {
      version: 2,
      charted,
      salvaged,
      islandsCharted: booleanMap(parsed?.islandsCharted),
      islandsSalvaged: booleanMap(parsed?.islandsSalvaged),
      updatedAt: typeof parsed?.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return emptyCollection();
  }
}

export function saveCollection(state: CollectionState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode / quota errors must never break the idle loop.
  }
}

export function chartBuilding(state: CollectionState, buildingId: number): CollectionState {
  if (state.charted[buildingId]) return state;
  return { ...state, charted: { ...state.charted, [buildingId]: true }, updatedAt: Date.now() };
}

export function salvageBuilding(state: CollectionState, buildingId: number): CollectionState {
  const next = chartBuilding(state, buildingId);
  if (next.salvaged[buildingId]) return next;
  return { ...next, salvaged: { ...next.salvaged, [buildingId]: true }, updatedAt: Date.now() };
}

export function chartIsland(state: CollectionState, islandId: string): CollectionState {
  if (state.islandsCharted[islandId]) return state;
  return { ...state, islandsCharted: { ...state.islandsCharted, [islandId]: true }, updatedAt: Date.now() };
}

export function salvageIsland(state: CollectionState, islandId: string): CollectionState {
  const next = chartIsland(state, islandId);
  if (next.islandsSalvaged[islandId]) return next;
  return { ...next, islandsSalvaged: { ...next.islandsSalvaged, [islandId]: true }, updatedAt: Date.now() };
}

export interface CollectionProgress {
  buildingTotal: number;
  charted: number;
  salvaged: number;
  islandTotal: number;
  islandsCharted: number;
  islandsSalvaged: number;
  percent: number;
}

export function getCollectionProgress(state: CollectionState): CollectionProgress {
  const charted = Object.keys(state.charted).length;
  const salvaged = Object.keys(state.salvaged).length;
  const islandsCharted = Object.keys(state.islandsCharted).length;
  const islandsSalvaged = Object.keys(state.islandsSalvaged).length;
  return {
    buildingTotal: COLLECTION_BUILDING_TOTAL,
    charted,
    salvaged,
    islandTotal: COLLECTION_ISLAND_TOTAL,
    islandsCharted,
    islandsSalvaged,
    percent: Math.round((charted / COLLECTION_BUILDING_TOTAL) * 100),
  };
}

export interface VerticalQuestState extends VerticalQuest {
  claimed: boolean;
}

export function getVerticalQuestState(state: CollectionState): VerticalQuestState[] {
  return VERTICAL_QUESTS.map((quest) => ({
    ...quest,
    claimed: Boolean(state.salvaged[quest.buildingId]),
  }));
}

export function isBuildingCharted(state: CollectionState, buildingId: number): boolean {
  return Boolean(state.charted[buildingId]);
}

export function isBuildingSalvaged(state: CollectionState, buildingId: number): boolean {
  return Boolean(state.salvaged[buildingId]);
}
