import type { ItemEntity, PlayerProfile } from '../../types/gameEntities';
import { ANIME_CHARACTERS } from '../data/characters';

export interface AnimeHudController {
  updateDoubloons: (doubloons: number, collected?: ItemEntity) => void;
  updateStatus: (statusText: string) => void;
  destroy: () => void;
}

const HUD_STYLES = `
  #tw-anime-hud {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 20;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
  }
  .tw-hud-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    padding: 14px 18px;
    gap: 12px;
  }
  .tw-hud-card {
    display: flex;
    align-items: center;
    gap: 12px;
    background: rgba(9, 17, 30, 0.82);
    border: 1.5px solid rgba(56, 189, 248, 0.4);
    border-radius: 12px;
    padding: 8px 14px 8px 8px;
    backdrop-filter: blur(10px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    color: #f8fafc;
  }
  .tw-hud-avatar {
    width: 46px;
    height: 46px;
    border-radius: 10px;
    overflow: hidden;
    border: 2px solid var(--accent, #fbbf24);
    flex-shrink: 0;
  }
  .tw-hud-avatar svg {
    width: 100%;
    height: 100%;
    display: block;
  }
  .tw-hud-hp-bar {
    width: 140px;
    height: 7px;
    border-radius: 999px;
    background: rgba(30, 41, 59, 0.95);
    overflow: hidden;
    margin-top: 4px;
  }
  .tw-hud-hp-fill {
    height: 100%;
    background: linear-gradient(90deg, #10b981, #34d399);
  }
  .tw-hud-right {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
  }
  .tw-hud-pill {
    background: rgba(9, 17, 30, 0.84);
    border: 1.5px solid rgba(251, 191, 36, 0.45);
    border-radius: 999px;
    padding: 6px 14px;
    color: #fde68a;
    font-weight: 800;
    font-size: 0.88rem;
    letter-spacing: 0.04em;
    backdrop-filter: blur(10px);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4);
  }
  .tw-hud-status {
    background: rgba(9, 17, 30, 0.78);
    border: 1px solid rgba(148, 163, 184, 0.3);
    border-radius: 8px;
    padding: 4px 10px;
    color: #cbd5e1;
    font-size: 0.74rem;
    font-weight: 600;
  }
`;

export function mountAnimeHud(
  container: HTMLElement,
  profile: PlayerProfile,
  onToggleViewMode?: () => void
): AnimeHudController {
  if (!document.getElementById('tw-anime-hud-styles')) {
    const style = document.createElement('style');
    style.id = 'tw-anime-hud-styles';
    style.textContent = HUD_STYLES;
    document.head.appendChild(style);
  }

  const preset =
    ANIME_CHARACTERS.find((c) => c.shipClass === profile.avatarModelType) || ANIME_CHARACTERS[0];
  const hpPct = Math.max(0, Math.min(100, Math.round((profile.stats.hp / profile.stats.maxHp) * 100)));

  const hud = document.createElement('div');
  hud.id = 'tw-anime-hud';
  hud.innerHTML = `
    <div class="tw-hud-top">
      <div class="tw-hud-card" style="--accent:${profile.teamColorHex}">
        <div class="tw-hud-avatar">${preset.portraitSvg}</div>
        <div>
          <div style="font-weight:800;font-size:0.92rem;line-height:1.1;">${profile.displayName}</div>
          <div style="font-size:0.72rem;color:#94a3b8;font-weight:700;">LV.${profile.level} • ${preset.title}</div>
          <div class="tw-hud-hp-bar"><div class="tw-hud-hp-fill" style="width:${hpPct}%"></div></div>
        </div>
      </div>

      <div class="tw-hud-right">
        <div class="tw-hud-pill" id="tw-anime-doubloons">🪙 ${profile.doubloons} Doubloons</div>
        <div class="tw-hud-status" id="tw-anime-status">Engine Ready</div>
        <button id="tw-anime-view-btn" type="button" style="pointer-events:auto;cursor:pointer;background:rgba(15,23,42,0.92);color:#38bdf8;border:1.5px solid rgba(56,189,248,0.5);border-radius:999px;padding:6px 12px;font-weight:800;font-size:0.78rem;">🧭 3D / 2D View (V)</button>
      </div>
    </div>
    <div style="position:fixed;bottom:14px;left:18px;background:rgba(9,17,30,0.84);border:1.5px solid rgba(56,189,248,0.35);border-radius:999px;padding:6px 14px;color:#cbd5e1;font-size:0.76rem;font-weight:700;backdrop-filter:blur(8px);box-shadow:0 8px 20px rgba(0,0,0,0.4);">
      WASD Sail • Space Dash • F Cannon • E Encounter • V View
    </div>
  `;

  container.appendChild(hud);

  const doubloonsEl = hud.querySelector<HTMLElement>('#tw-anime-doubloons');
  const statusEl = hud.querySelector<HTMLElement>('#tw-anime-status');
  const viewBtn = hud.querySelector<HTMLButtonElement>('#tw-anime-view-btn');
  if (viewBtn && onToggleViewMode) {
    viewBtn.addEventListener('click', onToggleViewMode);
  }

  return {
    updateDoubloons: (doubloons, collected) => {
      if (doubloonsEl) {
        doubloonsEl.textContent = collected
          ? `🪙 ${doubloons} (+${collected.valueDoubloons} ${collected.name})`
          : `🪙 ${doubloons} Doubloons`;
      }
    },
    updateStatus: (statusText) => {
      if (statusEl) statusEl.textContent = statusText;
    },
    destroy: () => hud.remove()
  };
}
