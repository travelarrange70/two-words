import type {
  TwoWordsActivity,
  TwoWordsPayload,
  TwoWordsPipelineInput,
  TwoWordsTheme,
} from '../types/twoWordsPayload.js';

export let ENABLE_TWOWORDS_PIPELINE = true;

export function setTwoWordsPipelineEnabled(enabled: boolean): void {
  ENABLE_TWOWORDS_PIPELINE = Boolean(enabled);
}

export type TwoWordsPayloadListener = (payload: TwoWordsPayload) => void;

const listeners = new Set<TwoWordsPayloadListener>();

export function onTwoWordsPayload(listener: TwoWordsPayloadListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitTwoWordsPayload(payload: TwoWordsPayload): void {
  if (!ENABLE_TWOWORDS_PIPELINE) return;
  for (const listener of listeners) {
    listener(payload);
  }
}

const CATEGORY_PALETTE: Array<{ keywords: string[]; category: string; accentColor: string }> = [
  { keywords: ['ocean', 'sea', 'water', 'dive', 'swim', 'reef', 'harbor'], category: 'maritime', accentColor: '#00bcd4' },
  { keywords: ['forest', 'tree', 'park', 'trail', 'hike', 'garden'], category: 'nature', accentColor: '#4caf50' },
  { keywords: ['coffee', 'cafe', 'food', 'market', 'eat', 'tea'], category: 'social', accentColor: '#ff9800' },
  { keywords: ['art', 'museum', 'music', 'sketch', 'photo', 'gallery'], category: 'culture', accentColor: '#ab47bc' },
];

function deriveTheme(words: [string, string], activities: TwoWordsActivity[]): TwoWordsTheme {
  const corpus = [
    words[0],
    words[1],
    ...activities.flatMap((a) => [a.activity, ...(a.related_concepts ?? [])]),
  ]
    .join(' ')
    .toLowerCase();

  for (const entry of CATEGORY_PALETTE) {
    if (entry.keywords.some((kw) => corpus.includes(kw))) {
      return {
        primaryCategory: entry.category,
        accentColor: entry.accentColor,
        moodTags: [words[0].toLowerCase(), words[1].toLowerCase(), entry.category],
      };
    }
  }

  return {
    primaryCategory: 'exploration',
    accentColor: '#ffd54f',
    moodTags: [words[0].toLowerCase(), words[1].toLowerCase()],
  };
}

export class TwoWordsPipeline {
  process(input: TwoWordsPipelineInput): TwoWordsPayload | null {
    if (!ENABLE_TWOWORDS_PIPELINE) return null;

    const w1 = input.word1.trim();
    const w2 = input.word2.trim();
    if (!w1 || !w2) {
      throw new Error('TwoWordsPipeline requires two non-empty words.');
    }

    const activities = [...input.activities].sort((a, b) => b.score - a.score).slice(0, 12);
    const avgScore =
      activities.length > 0
        ? activities.reduce((sum, item) => sum + item.score, 0) / activities.length
        : 0.5;

    const payload: TwoWordsPayload = {
      id: `tw_${Date.now()}_${w1.toLowerCase()}_${w2.toLowerCase()}`,
      words: [w1, w2],
      timestamp: Date.now(),
      ...(typeof input.lat === 'number' && typeof input.lng === 'number'
        ? { origin: { lat: input.lat, lng: input.lng } }
        : {}),
      activities,
      theme: deriveTheme([w1, w2], activities),
      pirateModifiers: {
        idleTimerMultiplier: Number((1 - Math.min(0.25, avgScore * 0.2)).toFixed(3)),
        crewEventBonus: Math.max(1, Math.round(avgScore * 10)),
        poiSpawnWeight: Number((0.8 + avgScore * 0.7).toFixed(3)),
      },
    };

    emitTwoWordsPayload(payload);
    return payload;
  }
}
