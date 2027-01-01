export type TwoWordsActivitySource =
  | 'conceptnet'
  | 'embedding'
  | 'template'
  | 'hybrid'
  | 'llm';

export interface TwoWordsActivity {
  activity: string;
  score: number;
  source: TwoWordsActivitySource;
  related_concepts?: string[];
}

export interface TwoWordsTheme {
  primaryCategory: string;
  accentColor: string;
  moodTags: string[];
}

export interface TwoWordsPirateModifiers {
  idleTimerMultiplier: number;
  crewEventBonus: number;
  poiSpawnWeight: number;
}

export interface TwoWordsPayload {
  id: string;
  words: [string, string];
  timestamp: number;
  origin?: { lat: number; lng: number };
  activities: TwoWordsActivity[];
  theme: TwoWordsTheme;
  pirateModifiers: TwoWordsPirateModifiers;
}

export interface TwoWordsPipelineInput {
  word1: string;
  word2: string;
  lat?: number;
  lng?: number;
  activities: TwoWordsActivity[];
}
