import type { FactionId } from '../../types/gameEntities';

export interface StoryChapter {
  id: string;
  act: number;
  title: string;
  subtitle: string;
  depthZone: 'surface' | 'twilight' | 'submerged_city' | 'abyss';
  targetDepthY: number;
  summary: string;
  objective: string;
  realWorldMission: string;
  keyCharacters: string[];
  requiredRelicIds: string[];
  rewardDoubloons: number;
}

export interface CharacterArc {
  characterId: string;
  origin: string;
  motivation: string;
  flaw: string;
  relationshipToDrownedCity: string;
  signatureLine: string;
  faction: FactionId;
  storyBeatByAct: Record<number, string>;
}

export interface WorldRelicLore {
  id: string;
  name: string;
  zone: 'surface' | 'submerged_city' | 'abyss';
  chapterId: string;
  valueDoubloons: number;
  inscription: string;
}

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'act1_surface_drift',
    act: 1,
    title: 'The Surface Drift',
    subtitle: 'Words on the Waterline',
    depthZone: 'surface',
    targetDepthY: 0,
    summary:
      'After the Great Submersion, the old cities sank beneath a luminous, cel-shaded sea. Drifters survive by speaking Two Words that tune their compass to buried echoes of the world below.',
    objective: 'Set your Two Words, sail the harbor ring, and recover the Harbor Chronometer.',
    realWorldMission: 'Step outside, pick Two Words that match your mood, and walk toward your nearest real-world café or landmark.',
    keyCharacters: ['kaelen', 'seraphina', 'akira_kaneda'],
    requiredRelicIds: ['relic_harbor_chronometer'],
    rewardDoubloons: 120,
  },
  {
    id: 'act2_glass_tide',
    act: 2,
    title: 'Beneath the Glass Tide',
    subtitle: 'First Descent',
    depthZone: 'twilight',
    targetDepthY: -6,
    summary:
      'Rumors spread through the Corsair Harbor that the waves are only a thin window. Dive below the surface with 16-DoF thrusters to discover intact neon towers humming under the current.',
    objective: 'Dive below y = -6m, bank between the flooded spires, and claim the Sunken Neon Sign.',
    realWorldMission: 'Follow the compass down a real-world street block you have never explored before.',
    keyCharacters: ['kuro', 'akira_kei'],
    requiredRelicIds: ['relic_sunken_neon_sign', 'relic_brass_diving_bell'],
    rewardDoubloons: 220,
  },
  {
    id: 'act3_drowned_streets',
    act: 3,
    title: 'Streets of the Drowned City',
    subtitle: 'Traffic of Ghosts',
    depthZone: 'submerged_city',
    targetDepthY: -11.5,
    summary:
      'Along the seabed boulevards at y = -11.5m, phantom commuters still drift through intersections. Three factions race to claim the city vault keys before the Abyssal Kraken wakes.',
    objective: 'Drive down the submerged streets, explore the sunken buildings, and gather the Vault Keys.',
    realWorldMission: 'Visit a real-world local spot or community hub anchored to the submerged street grid.',
    keyCharacters: ['vexia', 'akira_tetsuo', 'akira_kei'],
    requiredRelicIds: ['relic_subway_master_key', 'relic_esper_tuning_fork', 'relic_armada_sea_seal'],
    rewardDoubloons: 350,
  },
  {
    id: 'act4_convergence',
    act: 4,
    title: 'The Two-Word Convergence',
    subtitle: 'Heart of the Tide',
    depthZone: 'abyss',
    targetDepthY: -13.5,
    summary:
      'Every ship, relic, and rival captain converges at the deepest plaza. Only a resonant pair of Two Words—shared across a Co-op Bridge—can decide whether the drowned city stays hidden or rises again.',
    objective: 'Recover the Two-Word Codex at the seabed floor and unlock the Co-op Bridge finale.',
    realWorldMission: 'Meet a nearby player at your geographic midpoint to complete a real-world Co-op Bridge.',
    keyCharacters: ['kaelen', 'seraphina', 'vexia', 'kuro'],
    requiredRelicIds: ['relic_twoword_codex'],
    rewardDoubloons: 500,
  },
];

export const CHARACTER_ARCS: CharacterArc[] = [
  {
    characterId: 'kaelen',
    origin: 'Former courier of the old Oakland ferry piers before the flood.',
    motivation: 'Find the sunken pier manifest proving his crew escaped the first storm.',
    flaw: 'Reckless speed—often dives too deep without checking oxygen or hull pressure.',
    relationshipToDrownedCity: 'Remembers the upper rooftops and leads raids to salvage rooftop beacons.',
    signatureLine: '"The sea didn’t bury our city—it just gave us a better highway."',
    faction: 'black_flag_corsairs',
    storyBeatByAct: {
      1: 'Challenges you to a surface dash around the harbor buoys.',
      2: 'Welds dive fins onto his frigate after spotting neon lights under the waves.',
      3: 'Guards the flooded crossroads against Syndicate ambushers.',
      4: 'Proposes raising the drowned skyline for the free crews.',
    },
  },
  {
    characterId: 'seraphina',
    origin: 'Archivist-Admiral trained in the Royal Armada orbital charts.',
    motivation: 'Preserve the submerged city’s blueprints before scavengers strip them bare.',
    flaw: 'Treats every explorer like a suspect until they prove their word.',
    relationshipToDrownedCity: 'Maps every submerged street block to enforce safe dive corridors.',
    signatureLine: '"Order keeps us afloat. Respect the depth, and the city will answer."',
    faction: 'royal_armada',
    storyBeatByAct: {
      1: 'Issues your surface clearance and warns against unmapped currents.',
      2: 'Confesses the Armada has been secretly tracking the sunken power grid.',
      3: 'Offers you the Armada Sea Seal to open the flooded civic archive.',
      4: 'Agrees to trust a Co-op Bridge over naval blockade.',
    },
  },
  {
    characterId: 'vexia',
    origin: 'Deep-current mystic born aboard a drifting salvage rig.',
    motivation: 'Commune with the Abyssal Kraken sleeping beneath the downtown plaza.',
    flaw: 'Believes sacrifice is the only currency the deep respects.',
    relationshipToDrownedCity: 'Uses telekinetic currents to move freely through sunken interiors.',
    signatureLine: '"Listen closely at twelve meters down. Concrete remembers footsteps."',
    faction: 'kraken_syndicate',
    storyBeatByAct: {
      1: 'Watches your wake from the mist and leaves a cryptic two-word note.',
      2: 'Tests your 16-DoF control through a sunken skyscraper canyon.',
      3: 'Reveals the Syndicate’s tuning fork resonates with the Kraken’s heartbeat.',
      4: 'Stands between keeping the abyss silent and waking the ancient tide.',
    },
  },
  {
    characterId: 'kuro',
    origin: 'Lone mapmaker who left the major factions after the last harbor war.',
    motivation: 'Complete the first true 3D chart linking surface islands to seabed streets.',
    flaw: 'Avoids relying on allies even when trapped in deep ruins.',
    relationshipToDrownedCity: 'Carved shortcut markers along alley walls for agile skiff pilots.',
    signatureLine: '"Charts drawn on flat paper lie. Depth is the only honest direction."',
    faction: 'neutral',
    storyBeatByAct: {
      1: 'Sells you rumor coordinates for the Harbor Chronometer.',
      2: 'Guides your first straight dive down to the submerged neon avenue.',
      3: 'Uncovers a hidden metro tunnel connecting two flooded districts.',
      4: 'Shares his completed depth atlas with every ship in the fleet.',
    },
  },
  {
    characterId: 'akira_kaneda',
    origin: 'Leader of the Neo-Tokyo Capsule riders who retrofitted their bikes for water.',
    motivation: 'Keep the flooded highway lit and reclaim the old garage vault.',
    flaw: 'Prideful—never backs down from a dare in deep water.',
    relationshipToDrownedCity: 'Treats the sunken boulevard like a midnight drag strip.',
    signatureLine: '"Red trail on the asphalt, red trail on the seabed—same difference."',
    faction: 'black_flag_corsairs',
    storyBeatByAct: {
      1: 'Leaves a Crimson Capsule Crate near the harbor gate.',
      2: 'Races alongside you through the submerged overpass.',
      3: 'Holds the north intersection while you unlock the metro vault.',
      4: 'Fires flare cannons to signal the final convergence.',
    },
  },
  {
    characterId: 'akira_tetsuo',
    origin: 'Former rider awakened by the deep-sea anomaly beneath the stadium.',
    motivation: 'Understand why the city’s power lines still pulse with his own signal.',
    flaw: 'Volatile—his psychic shockwaves disturb nearby hulls and currents.',
    relationshipToDrownedCity: 'Anchored to the submerged Olympic ruin at the edge of the map.',
    signatureLine: '"The water isn’t heavy down here. The memories are."',
    faction: 'kraken_syndicate',
    storyBeatByAct: {
      1: 'Causes distant cyan flickers visible through the waves.',
      2: 'Echoes warnings across the compass when you pass below -6m.',
      3: 'Protects the Esper Tuning Fork inside the sunken plaza.',
      4: 'Stabilizes the deep current once your Two Words align.',
    },
  },
  {
    characterId: 'akira_kei',
    origin: 'Underground scout carrying encrypted maps of the old resistance.',
    motivation: 'Deliver food, air cells, and truth to crews trapped below the tide.',
    flaw: 'Overextends herself trying to rescue every stranded captain.',
    relationshipToDrownedCity: 'Knows every intact doorway, skylight, and dry air pocket.',
    signatureLine: '"Follow the amber beacons. We built them for explorers who look down."',
    faction: 'neutral',
    storyBeatByAct: {
      1: 'Deploys a recon beacon guiding you to the first dive trench.',
      2: 'Shares safe entry lines into the flooded building district.',
      3: 'Decodes the Subway Master Key from resistance logs.',
      4: 'Connects the surface and seabed fleets via Co-op Bridge.',
    },
  },
];

export const WORLD_RELIC_LORE: WorldRelicLore[] = [
  {
    id: 'relic_harbor_chronometer',
    name: 'Harbor Chronometer',
    zone: 'surface',
    chapterId: 'act1_surface_drift',
    valueDoubloons: 90,
    inscription: 'Stopped at the exact minute the first wave topped the pier clocktower.',
  },
  {
    id: 'relic_sunken_neon_sign',
    name: 'Sunken Neon Sign',
    zone: 'submerged_city',
    chapterId: 'act2_glass_tide',
    valueDoubloons: 110,
    inscription: 'Still hums softly in cyan and gold eight meters beneath the surface.',
  },
  {
    id: 'relic_brass_diving_bell',
    name: 'Brass Diving Bell Core',
    zone: 'submerged_city',
    chapterId: 'act2_glass_tide',
    valueDoubloons: 100,
    inscription: 'Stamped with an unknown shipwright mark and a pair of scratched words.',
  },
  {
    id: 'relic_subway_master_key',
    name: 'Subway Master Key',
    zone: 'submerged_city',
    chapterId: 'act3_drowned_streets',
    valueDoubloons: 140,
    inscription: 'Opens the flooded transit concourse running beneath the avenue.',
  },
  {
    id: 'relic_esper_tuning_fork',
    name: 'Esper Tuning Fork',
    zone: 'submerged_city',
    chapterId: 'act3_drowned_streets',
    valueDoubloons: 150,
    inscription: 'Vibrates whenever a ship approaches within twenty meters.',
  },
  {
    id: 'relic_armada_sea_seal',
    name: 'Armada Sea Seal',
    zone: 'submerged_city',
    chapterId: 'act3_drowned_streets',
    valueDoubloons: 135,
    inscription: 'Grants passage into the submerged civic archive and beacon network.',
  },
  {
    id: 'relic_twoword_codex',
    name: 'The Two-Word Codex',
    zone: 'abyss',
    chapterId: 'act4_convergence',
    valueDoubloons: 250,
    inscription: 'Two blanks left open on the final page—waiting for your crew’s words.',
  },
];

export function getCharacterArc(characterId: string): CharacterArc | undefined {
  return CHARACTER_ARCS.find((arc) => arc.characterId === characterId);
}

export function getChapterByDepth(depthY: number): StoryChapter {
  if (depthY <= -12.5) return STORY_CHAPTERS[3];
  if (depthY <= -9) return STORY_CHAPTERS[2];
  if (depthY <= -4) return STORY_CHAPTERS[1];
  return STORY_CHAPTERS[0];
}
