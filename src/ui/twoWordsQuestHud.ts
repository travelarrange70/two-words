export interface QuestSuggestion {
  title: string;
  venue: string;
  distanceM: number;
  score: number;
  isBridge?: boolean;
}

import { escapeHtml } from './htmlUtils';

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
  private mutationBarEl!: HTMLDivElement;
  private comboBadgeEl!: HTMLSpanElement;
  private depthBannerEl!: HTMLDivElement;
  private lastDepthZoneKey = '';
  private comboCount = 0;
  private comboExpiresAt = 0;
  private onWordsChanged?: (wordA: string, wordB: string) => void;
  private onQuestCompleted?: (quest: QuestSuggestion) => void;

  constructor(
    container: HTMLElement,
    onWordsChanged?: (wordA: string, wordB: string) => void,
    onQuestCompleted?: (quest: QuestSuggestion) => void
  ) {
    this.onWordsChanged = onWordsChanged;
    this.onQuestCompleted = onQuestCompleted;
    this.root = document.createElement('div');
    this.root.id = 'twowords-quest-hud';
    this.root.setAttribute('role', 'region');
    this.root.setAttribute('aria-label', 'Two Words Compass');
    this.root.style.cssText = [
      'position:fixed',
      'right:18px',
      'bottom:204px',
      'width:300px',
      'max-width:calc(100vw - 32px)',
      'background:linear-gradient(160deg, rgba(15,76,92,0.92), rgba(12,45,58,0.95))',
      'border:2px solid #E09F3E',
      'border-radius:12px',
      'padding:12px 14px',
      'color:#FFF3E0',
      'font-family:system-ui,-apple-system,sans-serif',
      'box-shadow:0 8px 24px rgba(0,0,0,0.45)',
      'z-index:24',
      'backdrop-filter:blur(6px)',
      'opacity:0',
      'transition:opacity 0.22s ease',
    ].join(';');

    this.render('ocean', 'focus');
    container.appendChild(this.root);

    const showPanel = () => {
      this.root.style.opacity = '1';
    };
    const hidePanel = () => {
      if (!this.root.contains(document.activeElement)) {
        this.root.style.opacity = '0';
      }
    };
    this.root.addEventListener('mouseenter', showPanel);
    this.root.addEventListener('mouseleave', hidePanel);
    this.root.addEventListener('focusin', showPanel);
    this.root.addEventListener('focusout', hidePanel);
    this.root.addEventListener('touchstart', showPanel, { passive: true });
    document.addEventListener('touchstart', (e) => {
      if (!this.root.contains(e.target as Node)) this.root.style.opacity = '0';
    }, { passive: true });
  }

  private render(wordA: string, wordB: string): void {
    this.root.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <span style="font-weight:700;font-size:13px;letter-spacing:0.04em;color:#F4C95D;">🧭 TWO WORDS COMPASS</span>
        <span id="tw-combo-badge" aria-live="polite" style="font-size:11px;font-weight:700;color:#bae6fd;padding:2px 6px;border-radius:999px;">Live Quests</span>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:10px;">
        <input id="tw-word-a" type="text" value="${escapeHtml(wordA)}" aria-label="First word"
          style="flex:1;min-width:0;padding:5px 8px;border-radius:6px;border:1px solid #1D8A99;background:#0a2e38;color:#FFF3E0;font-size:12px;font-weight:600;" />
        <input id="tw-word-b" type="text" value="${escapeHtml(wordB)}" aria-label="Second word"
          style="flex:1;min-width:0;padding:5px 8px;border-radius:6px;border:1px solid #1D8A99;background:#0a2e38;color:#FFF3E0;font-size:12px;font-weight:600;" />
      </div>
      <div id="tw-depth-banner" aria-live="polite" style="font-size:11px;font-weight:600;color:#e0f2fe;background:rgba(8,47,73,0.65);border:1px solid rgba(56,189,248,0.4);border-radius:6px;padding:4px 8px;margin-bottom:8px;">⛵ Surface Horizon · Act I</div>
      <ul id="tw-quest-list" style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;"></ul>
      <div id="tw-mutation-bar" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:8px;"></div>
    `;

    this.wordAInput = this.root.querySelector('#tw-word-a') as HTMLInputElement;
    this.wordBInput = this.root.querySelector('#tw-word-b') as HTMLInputElement;
    this.questListEl = this.root.querySelector('#tw-quest-list') as HTMLUListElement;
    this.mutationBarEl = this.root.querySelector('#tw-mutation-bar') as HTMLDivElement;
    this.comboBadgeEl = this.root.querySelector('#tw-combo-badge') as HTMLSpanElement;
    this.depthBannerEl = this.root.querySelector('#tw-depth-banner') as HTMLDivElement;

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

  async fetchAndUpdateQuests(wordA: string, wordB: string, lat = 37.804456, lng = -122.271356): Promise<void> {
    try {
      const res = await fetch(
        `/api/activities/local?word_a=${encodeURIComponent(wordA)}&word_b=${encodeURIComponent(wordB)}&lat=${lat}&lng=${lng}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          activities?: Array<{
            activity?: string;
            title?: string;
            venue?: string;
            poi_name?: string;
            category?: string;
            distance_m?: number;
            score?: number;
          }>;
          matches?: Array<{ bridge_activity?: string; midpoint_venue?: string; distance_m?: number; match_score?: number }>;
        };
        const bridgeItems: QuestSuggestion[] = Array.isArray(data.matches)
          ? data.matches.slice(0, 1).map((m) => ({
              title: m.bridge_activity ?? `Co-op Bridge: ${wordA} & ${wordB}`,
              venue: m.midpoint_venue ?? 'Midpoint Harbor',
              distanceM: m.distance_m ?? 210,
              score: m.match_score ?? 0.92,
              isBridge: true,
            }))
          : [];
        if (Array.isArray(data.activities) && data.activities.length > 0) {
          this.setQuests([
            ...bridgeItems,
            ...data.activities.slice(0, 3).map((item) => ({
              title: item.activity ?? item.title ?? `Explore ${wordA} & ${wordB}`,
              venue: item.venue ?? item.poi_name ?? item.category ?? 'Nearby Anchor',
              distanceM: item.distance_m ?? 250,
              score: item.score ?? 0.85,
            })),
          ]);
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
    const visible = quests.slice(0, 3);
    this.questListEl.innerHTML = visible
      .map(
        (q, idx) => `
        <li style="background:rgba(255,243,224,0.08);border-left:3px solid ${q.isBridge ? '#4ECDC4' : '#E65F5C'};border-radius:6px;padding:6px 8px;display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:600;color:#FFF3E0;">${q.isBridge ? '<span style="color:#4ECDC4;">🤝 Co-op Bridge · </span>' : ''}${escapeHtml(q.title)}</div>
            <div style="font-size:11px;color:#F4C95D;margin-top:2px;">📍 ${escapeHtml(q.venue)} · ${Math.round(q.distanceM)}m · ${Math.round(q.score * 100)}% fit</div>
          </div>
          <button type="button" data-quest-idx="${idx}" style="flex-shrink:0;padding:4px 8px;border-radius:6px;border:1px solid #F4C95D;background:#E09F3E;color:#0a2e38;font-size:11px;font-weight:700;cursor:pointer;">Claim</button>
        </li>`
      )
      .join('');

    this.questListEl.querySelectorAll<HTMLButtonElement>('[data-quest-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.questIdx);
        const quest = visible[idx];
        if (!quest) return;
        const now = Date.now();
        this.comboCount = now < this.comboExpiresAt ? Math.min(5, this.comboCount + 1) : 1;
        this.comboExpiresAt = now + 45_000;
        this.updateComboBadge();
        this.onQuestCompleted?.(quest);
        this.showMutations(this.wordAInput.value.trim() || 'ocean', this.wordBInput.value.trim() || 'focus');
      });
    });
  }

  private updateComboBadge(): void {
    if (!this.comboBadgeEl) return;
    if (this.comboCount <= 0 || Date.now() >= this.comboExpiresAt) {
      this.comboCount = 0;
      this.comboBadgeEl.textContent = 'Live Quests';
      this.comboBadgeEl.style.background = 'transparent';
      this.comboBadgeEl.style.color = '#bae6fd';
      return;
    }
    const label = this.comboCount >= 5 ? '⚡ MAX 5x' : `⚡ ${this.comboCount}x COMBO`;
    this.comboBadgeEl.textContent = label;
    this.comboBadgeEl.style.background = 'rgba(230, 95, 92, 0.28)';
    this.comboBadgeEl.style.color = '#fde047';
  }

  private showMutations(wordA: string, wordB: string): void {
    const pairs: Array<[string, string]> = [
      [wordA, 'horizon'],
      ['lantern', wordB],
      ['compass', 'craft'],
    ];
    this.mutationBarEl.innerHTML = `<span style="font-size:10px;color:#bae6fd;width:100%;">Next Two-Word Mutations:</span>` +
      pairs
        .map(
          ([a, b]) =>
            `<button type="button" data-mut-a="${escapeHtml(a)}" data-mut-b="${escapeHtml(b)}" style="padding:3px 7px;border-radius:999px;border:1px solid #1D8A99;background:rgba(29,138,153,0.28);color:#FFF3E0;font-size:11px;cursor:pointer;">${escapeHtml(a)} + ${escapeHtml(b)}</button>`
        )
        .join('');

    this.mutationBarEl.querySelectorAll<HTMLButtonElement>('[data-mut-a]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.mutA || wordA;
        const b = btn.dataset.mutB || wordB;
        this.wordAInput.value = a;
        this.wordBInput.value = b;
        this.onWordsChanged?.(a, b);
        void this.fetchAndUpdateQuests(a, b);
      });
    });
  }

  setDepthZone(depthY: number): void {
    if (!this.depthBannerEl) return;
    let key: string;
    let text: string;
    let border: string;
    if (depthY < -8) {
      key = 'abyss';
      text = `🌊 Submerged City (${depthY.toFixed(1)}m) · Press I to ascend`;
      border = 'rgba(34,211,238,0.75)';
    } else if (depthY < -0.5) {
      key = 'dive';
      text = `🤿 Twilight Descent (${depthY.toFixed(1)}m) · U Ascend / Q Dive`;
      border = 'rgba(56,189,248,0.6)';
    } else {
      key = 'surface';
      text = '⛵ Surface Horizon · Press I to dive';
      border = 'rgba(56,189,248,0.4)';
    }
    if (key === this.lastDepthZoneKey && key === 'surface') return;
    this.lastDepthZoneKey = key;
    this.depthBannerEl.textContent = text;
    this.depthBannerEl.style.borderColor = border;
  }

  dispose(): void {
    this.root.remove();
  }
}
