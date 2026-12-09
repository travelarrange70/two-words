export interface QuestSuggestion {
  title: string;
  venue: string;
  distanceM: number;
  score: number;
}

const DEFAULT_QUESTS: QuestSuggestion[] = [
  { title: 'Sketch the harbor horizon at sunset', venue: 'Port Serenity Pier', distanceM: 180, score: 0.92 },
  { title: 'Brew a mindful cup & log 2-word intention', venue: 'Starbucks Reserve', distanceM: 320, score: 0.87 },
  { title: 'Walk 400m along the waterfront trail', venue: 'Whispering Reef', distanceM: 410, score: 0.81 },
];

/**
 * Always-visible stylized pirate HUD card for the player's active Two Words
 * and live nearby semantic quests (per TWO_WORDS_GAMEPLAY_SPEC.md & UI_ART_CONTEXT_PACK.md).
 */
export class TwoWordsQuestHud {
  private readonly root: HTMLDivElement;
  private wordAInput!: HTMLInputElement;
  private wordBInput!: HTMLInputElement;
  private questListEl!: HTMLUListElement;
  private onWordsChanged?: (wordA: string, wordB: string) => void;

  constructor(container: HTMLElement, onWordsChanged?: (wordA: string, wordB: string) => void) {
    this.onWordsChanged = onWordsChanged;
    this.root = document.createElement('div');
    this.root.id = 'twowords-quest-hud';
    this.root.style.cssText = [
      'position:fixed',
      'left:16px',
      'bottom:16px',
      'width:300px',
      'max-width:calc(100vw - 32px)',
      'background:linear-gradient(160deg, rgba(15,76,92,0.92), rgba(12,45,58,0.95))',
      'border:2px solid #E09F3E',
      'border-radius:12px',
      'padding:12px 14px',
      'color:#FFF3E0',
      'font-family:system-ui,-apple-system,sans-serif',
      'box-shadow:0 8px 24px rgba(0,0,0,0.45)',
      'z-index:1200',
      'backdrop-filter:blur(6px)',
    ].join(';');

    this.render('ocean', 'focus');
    container.appendChild(this.root);
  }

  private render(wordA: string, wordB: string): void {
    this.root.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <span style="font-weight:700;font-size:13px;letter-spacing:0.04em;color:#F4C95D;">🧭 TWO WORDS COMPASS</span>
        <span style="font-size:11px;color:#bae6fd;">Live Quests</span>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:10px;">
        <input id="tw-word-a" type="text" value="${wordA}" aria-label="First word"
          style="flex:1;min-width:0;padding:5px 8px;border-radius:6px;border:1px solid #1D8A99;background:#0a2e38;color:#FFF3E0;font-size:12px;font-weight:600;" />
        <input id="tw-word-b" type="text" value="${wordB}" aria-label="Second word"
          style="flex:1;min-width:0;padding:5px 8px;border-radius:6px;border:1px solid #1D8A99;background:#0a2e38;color:#FFF3E0;font-size:12px;font-weight:600;" />
      </div>
      <ul id="tw-quest-list" style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;"></ul>
    `;

    this.wordAInput = this.root.querySelector('#tw-word-a') as HTMLInputElement;
    this.wordBInput = this.root.querySelector('#tw-word-b') as HTMLInputElement;
    this.questListEl = this.root.querySelector('#tw-quest-list') as HTMLUListElement;

    const emit = () => {
      const a = this.wordAInput.value.trim() || 'ocean';
      const b = this.wordBInput.value.trim() || 'focus';
      this.onWordsChanged?.(a, b);
      void this.fetchAndUpdateQuests(a, b);
    };
    this.wordAInput.addEventListener('change', emit);
    this.wordBInput.addEventListener('change', emit);

    this.setQuests(DEFAULT_QUESTS);
  }

  async fetchAndUpdateQuests(wordA: string, wordB: string, lat = 37.7749, lng = -122.4194): Promise<void> {
    try {
      const res = await fetch(
        `/api/activities/local?word_a=${encodeURIComponent(wordA)}&word_b=${encodeURIComponent(wordB)}&lat=${lat}&lng=${lng}`
      );
      if (res.ok) {
        const data = (await res.json()) as { activities?: Array<{ activity?: string; venue?: string; distance_m?: number; score?: number }> };
        if (Array.isArray(data.activities) && data.activities.length > 0) {
          this.setQuests(
            data.activities.slice(0, 3).map((item) => ({
              title: item.activity ?? `Explore ${wordA} & ${wordB}`,
              venue: item.venue ?? 'Nearby Anchor',
              distanceM: item.distance_m ?? 250,
              score: item.score ?? 0.85,
            }))
          );
          return;
        }
      }
    } catch {
      // Offline fallback below
    }
    this.setQuests([
      { title: `Seek "${wordA}" & "${wordB}" along the harbor`, venue: 'Port Serenity Pier', distanceM: 180, score: 0.91 },
      { title: `Log a "${wordA}-${wordB}" intention at a local spot`, venue: 'Starbucks Reserve', distanceM: 320, score: 0.86 },
      { title: `Explore a new "${wordB}" trail nearby`, venue: 'Whispering Reef', distanceM: 440, score: 0.79 },
    ]);
  }

  setQuests(quests: QuestSuggestion[]): void {
    this.questListEl.innerHTML = quests
      .slice(0, 3)
      .map(
        (q) => `
        <li style="background:rgba(255,243,224,0.08);border-left:3px solid #E65F5C;border-radius:6px;padding:6px 8px;">
          <div style="font-size:12px;font-weight:600;color:#FFF3E0;">${q.title}</div>
          <div style="font-size:11px;color:#F4C95D;margin-top:2px;">📍 ${q.venue} · ${Math.round(q.distanceM)}m · ${Math.round(q.score * 100)}% fit</div>
        </li>`
      )
      .join('');
  }

  dispose(): void {
    this.root.remove();
  }
}
