import type { PlayerProfile } from '../../types/gameEntities';
import { ANIME_CHARACTERS, type AnimeCharacterPreset } from '../data/characters';
import { DEFAULT_ORIGIN } from '../engine/spatialIndex';

const ANIME_SETUP_STYLES = `
  #tw-player-setup {
    position: fixed;
    inset: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background:
      linear-gradient(135deg, rgba(4, 11, 20, 0.72) 0%, rgba(9, 24, 44, 0.62) 55%, rgba(6, 16, 30, 0.80) 100%),
      url('/assets/ui/title_keyart.jpg') center / cover no-repeat,
      #040b14;
    color: #f8fafc;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    overflow-y: auto;
  }
  .tw-anime-shell {
    width: min(920px, 96vw);
    background: rgba(11, 22, 38, 0.92);
    border: 2px solid rgba(56, 189, 248, 0.35);
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.7), inset 0 0 32px rgba(56, 189, 248, 0.06);
    border-radius: 16px;
    padding: 22px;
    backdrop-filter: blur(12px);
  }
  .tw-anime-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 18px;
    padding-bottom: 12px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.2);
  }
  .tw-anime-title {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 900;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    background: linear-gradient(90deg, #fbbf24, #38bdf8);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .tw-anime-badge {
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    padding: 5px 10px;
    border-radius: 6px;
    background: rgba(56, 189, 248, 0.15);
    border: 1px solid rgba(56, 189, 248, 0.4);
    color: #7dd3fc;
    transform: skewX(-10deg);
  }
  .tw-anime-grid {
    display: grid;
    grid-template-columns: 1.05fr 1fr;
    gap: 18px;
  }
  @media (max-width: 760px) {
    .tw-anime-grid { grid-template-columns: 1fr; }
  }
  .tw-roster {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .tw-char-card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 12px 10px;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.85);
    border: 2px solid rgba(148, 163, 184, 0.2);
    cursor: pointer;
    transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
  }
  .tw-char-card:hover {
    transform: translateY(-2px);
    border-color: rgba(251, 191, 36, 0.6);
  }
  .tw-char-card.is-selected {
    border-color: var(--accent, #fbbf24);
    box-shadow: 0 0 22px color-mix(in srgb, var(--accent, #fbbf24) 38%, transparent);
    background: linear-gradient(180deg, rgba(30, 41, 59, 0.95), rgba(15, 23, 42, 0.95));
  }
  .tw-char-portrait {
    width: 76px;
    height: 76px;
    border-radius: 12px;
    overflow: hidden;
    margin-bottom: 8px;
    border: 2px solid rgba(255, 255, 255, 0.18);
  }
  .tw-char-portrait svg {
    width: 100%;
    height: 100%;
    display: block;
  }
  .tw-char-name {
    font-weight: 800;
    font-size: 0.95rem;
    color: #f8fafc;
  }
  .tw-char-title {
    font-size: 0.74rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent, #fbbf24);
    margin-top: 2px;
  }
  .tw-detail-panel {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background: rgba(15, 23, 42, 0.78);
    border: 1px solid rgba(148, 163, 184, 0.22);
    border-radius: 12px;
    padding: 16px;
  }
  .tw-stat-row {
    display: grid;
    grid-template-columns: 44px 1fr 34px;
    align-items: center;
    gap: 8px;
    margin-bottom: 7px;
    font-size: 0.78rem;
    font-weight: 700;
  }
  .tw-stat-track {
    height: 8px;
    border-radius: 999px;
    background: rgba(30, 41, 59, 0.95);
    overflow: hidden;
  }
  .tw-stat-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.25s ease;
  }
  .tw-launch-btn {
    width: 100%;
    margin-top: 14px;
    padding: 12px 16px;
    border: none;
    border-radius: 10px;
    background: linear-gradient(90deg, #f59e0b, #fbbf24);
    color: #09111e;
    font-weight: 900;
    font-size: 1rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: 0 8px 24px rgba(245, 158, 11, 0.35);
    transition: transform 0.14s ease, filter 0.14s ease;
  }
  .tw-launch-btn:hover {
    transform: translateY(-1px);
    filter: brightness(1.06);
  }
`;

/**
 * Renders the Anime-Style Captain & Flagship Selection UI and resolves with the chosen PlayerProfile.
 */
export function mountPlayerSetup(
  container: HTMLElement,
  onStart: (profile: PlayerProfile) => void,
  options: { autoStart?: boolean } = {}
): void {
  const buildProfile = (
    selected: AnimeCharacterPreset,
    displayName: string,
    twoWords: string,
    avatarStyle: { skinColor: string; hairColor: string; outfitColor: string; hatStyle: 'tricorn' | 'bandana' | 'none' }
  ): PlayerProfile => {
    const profile: PlayerProfile = {
      id: `player_${Date.now()}`,
      displayName,
      faction: selected.faction,
      teamColorHex: selected.accentHex,
      avatarModelType: selected.shipClass,
      stats: { ...selected.stats },
      loadout: { ...selected.loadout },
      geoCoordinates: { ...DEFAULT_ORIGIN },
      worldCoordinates: { x: 0, y: 0, z: 0 },
      level: 1,
      doubloons: 150,
      state: 'active',
    };
    (profile as PlayerProfile & { twoWords?: string; avatarStyle?: Record<string, string> }).twoWords = twoWords;
    (profile as PlayerProfile & { avatarStyle?: Record<string, string> }).avatarStyle = avatarStyle;
    return profile;
  };

  if (options.autoStart) {
    const selected = ANIME_CHARACTERS[0];
    onStart(buildProfile(selected, selected.name, 'crimson tide', {
      skinColor: '#fcd34d',
      hairColor: '#1e293b',
      outfitColor: selected.accentHex,
      hatStyle: 'tricorn',
    }));
    return;
  }

  if (!document.getElementById('tw-anime-setup-styles')) {
    const style = document.createElement('style');
    style.id = 'tw-anime-setup-styles';
    style.textContent = ANIME_SETUP_STYLES;
    document.head.appendChild(style);
  }

  let selected: AnimeCharacterPreset = ANIME_CHARACTERS[0];

  const overlay = document.createElement('div');
  overlay.id = 'tw-player-setup';
  overlay.innerHTML = `
    <div class="tw-anime-shell">
      <div class="tw-anime-header">
        <div>
          <h2 class="tw-anime-title">TwoWords // Captain Select</h2>
          <div style="font-size:0.8rem;color:#94a3b8;margin-top:2px;">Choose your anime captain &amp; flagship to enter the 3D/WebXR seas</div>
        </div>
        <span class="tw-anime-badge">Anime Edition</span>
      </div>

      <div class="tw-anime-grid">
        <div class="tw-roster" id="tw-roster-grid"></div>
        <div class="tw-detail-panel" id="tw-detail-panel"></div>
      </div>
    </div>
  `;

  container.appendChild(overlay);

  const rosterEl = overlay.querySelector<HTMLElement>('#tw-roster-grid')!;
  const detailEl = overlay.querySelector<HTMLElement>('#tw-detail-panel')!;

  const renderRoster = () => {
    rosterEl.innerHTML = ANIME_CHARACTERS.map(
      (char) => `
      <button type="button" class="tw-char-card ${char.id === selected.id ? 'is-selected' : ''}" data-char-id="${char.id}" style="--accent:${char.accentHex}">
        <div class="tw-char-portrait">${char.portraitUrl ? `<img src="${char.portraitUrl}" alt="${char.name}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;" />` : char.portraitSvg}</div>
        <div class="tw-char-name">${char.name}</div>
        <div class="tw-char-title">${char.title}</div>
      </button>
    `
    ).join('');

    rosterEl.querySelectorAll<HTMLButtonElement>('[data-char-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = ANIME_CHARACTERS.find((c) => c.id === btn.dataset.charId);
        if (found) {
          selected = found;
          renderRoster();
          renderDetail();
        }
      });
    });
  };

  const statBar = (label: string, value: number, max: number, color: string) => {
    const pct = Math.min(100, Math.round((value / max) * 100));
    return `
      <div class="tw-stat-row">
        <span style="color:#94a3b8;">${label}</span>
        <div class="tw-stat-track"><div class="tw-stat-fill" style="width:${pct}%;background:${color};"></div></div>
        <span style="text-align:right;color:#f8fafc;">${value}</span>
      </div>
    `;
  };

  const renderDetail = () => {
    detailEl.innerHTML = `
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <div>
            <div style="font-size:1.15rem;font-weight:900;color:#f8fafc;">${selected.name}</div>
            <div style="font-size:0.78rem;font-weight:700;color:${selected.accentHex};">${selected.factionLabel} • ${selected.shipLabel}</div>
          </div>
          <span style="font-size:0.72rem;font-weight:800;padding:4px 8px;border-radius:6px;background:rgba(255,255,255,0.07);color:#e2e8f0;">
            ★ ${selected.signatureAbility}
          </span>
        </div>
        <p style="margin:0 0 12px;font-size:0.82rem;line-height:1.45;color:#cbd5e1;">${selected.bio}</p>

        ${statBar('HP', selected.stats.maxHp, 150, '#34d399')}
        ${statBar('ATK', selected.stats.attackPower, 40, '#f87171')}
        ${statBar('DEF', selected.stats.defenseRating, 30, '#38bdf8')}
        ${statBar('SPD', selected.stats.sailingSpeedKnots, 22, '#fbbf24')}
        ${statBar('STL', selected.stats.stealthBonus, 22, '#c084fc')}

        <label style="display:block;margin-top:12px;font-size:0.78rem;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.06em;">
          Your Two Words (Unique World Seed)
          <input id="tw-two-words" type="text" value="crimson tide" placeholder="e.g. neon sakura" style="width:100%;margin-top:5px;padding:8px 10px;border-radius:8px;border:1px solid #38bdf8;background:#09111e;color:#fde68a;box-sizing:border-box;font-weight:700;" />
        </label>

        <label style="display:block;margin-top:10px;font-size:0.78rem;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.06em;">
          Custom Captain Callsign
          <input id="tw-captain-name" type="text" value="${selected.name}" style="width:100%;margin-top:5px;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#09111e;color:#fff;box-sizing:border-box;font-weight:600;" />
        </label>
      </div>

      <button id="tw-launch-btn" class="tw-launch-btn">Set Sail // Launch Engine</button>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px;padding:8px;background:rgba(15,23,42,0.65);border:1px solid rgba(148,163,184,0.25);border-radius:8px;font-size:0.72rem;">
        <label style="display:flex;flex-direction:column;gap:3px;color:#cbd5e1;">Skin
          <input id="tw-av-skin" type="color" value="#fcd34d" style="width:100%;height:24px;border:none;background:none;cursor:pointer;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:3px;color:#cbd5e1;">Hair
          <input id="tw-av-hair" type="color" value="#1e293b" style="width:100%;height:24px;border:none;background:none;cursor:pointer;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:3px;color:#cbd5e1;">Outfit
          <input id="tw-av-outfit" type="color" value="${selected.accentHex}" style="width:100%;height:24px;border:none;background:none;cursor:pointer;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:3px;color:#cbd5e1;">Headgear
          <select id="tw-av-hat" style="width:100%;height:24px;border-radius:4px;background:#0f172a;color:#f8fafc;border:1px solid #334155;font-size:0.7rem;">
            <option value="tricorn">Tricorn</option>
            <option value="bandana">Bandana</option>
            <option value="none">Bare</option>
          </select>
        </label>
      </div>
    `;

    const launchBtn = detailEl.querySelector<HTMLButtonElement>('#tw-launch-btn');
    launchBtn?.addEventListener('click', () => {
      const nameInput = detailEl.querySelector<HTMLInputElement>('#tw-captain-name');
      const wordsInput = detailEl.querySelector<HTMLInputElement>('#tw-two-words');
      const skinInput = detailEl.querySelector<HTMLInputElement>('#tw-av-skin');
      const hairInput = detailEl.querySelector<HTMLInputElement>('#tw-av-hair');
      const outfitInput = detailEl.querySelector<HTMLInputElement>('#tw-av-outfit');
      const hatSelect = detailEl.querySelector<HTMLSelectElement>('#tw-av-hat');
      const twoWords = wordsInput?.value.trim() || 'crimson tide';
      const profile = buildProfile(selected, nameInput?.value.trim() || selected.name, twoWords, {
        skinColor: skinInput?.value || '#fcd34d',
        hairColor: hairInput?.value || '#1e293b',
        outfitColor: outfitInput?.value || selected.accentHex,
        hatStyle: (hatSelect?.value as 'tricorn' | 'bandana' | 'none') || 'tricorn',
      });
      overlay.remove();
      onStart(profile);
    });
  };

  renderRoster();
  renderDetail();
}
