export type UpgradeId = 'wind_sails' | 'heavy_cannons' | 'golden_hull';

export interface SavedGeoCoordinates {
  latitude: number;
  longitude: number;
  altitudeMeters?: number;
  accuracyMeters?: number;
}

export interface LocalSaveState {
  doubloons: number;
  upgrades: UpgradeId[];
  lastActiveAt?: number;
  crewRank?: number;
  idleResonance?: number;
  wordA?: string;
  wordB?: string;
  originPosition?: SavedGeoCoordinates;
  geoLocked?: boolean;
}

const STORAGE_KEY = 'twowords_save_v1';

export function loadLocalSave(): LocalSaveState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalSaveState>;
    const rawOrigin = parsed.originPosition;
    const originPosition =
      rawOrigin &&
      typeof rawOrigin.latitude === 'number' &&
      typeof rawOrigin.longitude === 'number' &&
      Number.isFinite(rawOrigin.latitude) &&
      Number.isFinite(rawOrigin.longitude)
        ? {
            latitude: rawOrigin.latitude,
            longitude: rawOrigin.longitude,
            altitudeMeters:
              typeof rawOrigin.altitudeMeters === 'number' ? rawOrigin.altitudeMeters : 0,
            accuracyMeters:
              typeof rawOrigin.accuracyMeters === 'number' ? rawOrigin.accuracyMeters : undefined,
          }
        : undefined;
    return {
      doubloons: typeof parsed.doubloons === 'number' ? parsed.doubloons : 0,
      upgrades: Array.isArray(parsed.upgrades) ? (parsed.upgrades as UpgradeId[]) : [],
      lastActiveAt: typeof parsed.lastActiveAt === 'number' ? parsed.lastActiveAt : undefined,
      crewRank: typeof parsed.crewRank === 'number' ? Math.max(1, parsed.crewRank) : 1,
      idleResonance: typeof parsed.idleResonance === 'number' ? parsed.idleResonance : 0,
      wordA: typeof parsed.wordA === 'string' ? parsed.wordA : undefined,
      wordB: typeof parsed.wordB === 'string' ? parsed.wordB : undefined,
      originPosition,
      geoLocked: typeof parsed.geoLocked === 'boolean' ? parsed.geoLocked : undefined,
    };
  } catch {
    return null;
  }
}

export function saveLocalState(state: LocalSaveState): void {
  try {
    const existing = loadLocalSave();
    const merged: LocalSaveState = {
      ...existing,
      ...state,
      lastActiveAt: state.lastActiveAt ?? Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
