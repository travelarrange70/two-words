export type UpgradeId = 'wind_sails' | 'heavy_cannons' | 'golden_hull';

export interface LocalSaveState {
  doubloons: number;
  upgrades: UpgradeId[];
}

const STORAGE_KEY = 'twowords_save_v1';

export function loadLocalSave(): LocalSaveState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalSaveState>;
    return {
      doubloons: typeof parsed.doubloons === 'number' ? parsed.doubloons : 0,
      upgrades: Array.isArray(parsed.upgrades) ? (parsed.upgrades as UpgradeId[]) : [],
    };
  } catch {
    return null;
  }
}

export function saveLocalState(state: LocalSaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
