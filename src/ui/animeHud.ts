import type { ItemEntity, PlayerProfile } from '../../types/gameEntities';
import type { ViewMode } from '../engine/playerController';
import { ANIME_CHARACTERS } from '../data/characters';

export interface AnimeHudController {
  updateDoubloons: (doubloons: number, collected?: ItemEntity) => void;
  updateStatus: (statusText: string) => void;
  updateHp?: (hp: number, maxHp: number) => void;
  setViewMode?: (mode: ViewMode) => void;
  setDisembarkMode?: (mode: 'ship' | 'foot') => void;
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
  .tw-view-btn {
    cursor: pointer;
    background: rgba(15, 23, 42, 0.9);
    color: #cbd5e1;
    border: 1.5px solid rgba(56, 189, 248, 0.38);
    border-radius: 999px;
    padding: 5px 10px;
    font-weight: 800;
    font-size: 0.74rem;
    transition: all 0.15s ease;
  }
  .tw-view-btn:hover {
    border-color: #38bdf8;
    color: #f8fafc;
  }
  .tw-view-btn.active {
    background: linear-gradient(135deg, #0284c7, #38bdf8);
    color: #041322;
    border-color: #bae6fd;
    box-shadow: 0 0 12px rgba(56, 189, 248, 0.55);
  }
  @media (prefers-reduced-motion: reduce) {
    .tw-view-btn,
    .tw-hud-hp-fill {
      transition: none !important;
      animation: none !important;
    }
  }
`;

export function mountAnimeHud(
  container: HTMLElement,
  profile: PlayerProfile,
  onToggleViewMode?: () => void,
  onSelectViewMode?: (mode: ViewMode) => void,
  onToggleDisembark?: () => void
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
        <div class="tw-hud-avatar">${preset.portraitUrl ? `<img src="${preset.portraitUrl}" alt="${preset.name}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;" />` : preset.portraitSvg}</div>
        <div>
          <div style="font-weight:800;font-size:0.92rem;line-height:1.1;">${profile.displayName}</div>
          <div style="font-size:0.72rem;color:#94a3b8;font-weight:700;">LV.${profile.level} • ${preset.title}</div>
          <div class="tw-hud-hp-bar"><div class="tw-hud-hp-fill" style="width:${hpPct}%"></div></div>
        </div>
      </div>

      <div class="tw-hud-right">
        <div class="tw-hud-pill" id="tw-anime-doubloons">🪙 ${profile.doubloons} Doubloons</div>
        <div class="tw-hud-status" id="tw-anime-status">Engine Ready</div>
        <div style="display:flex;gap:5px;align-items:center;pointer-events:auto;">
          <button id="tw-disembark-btn" type="button" title="Get off boat / Board ship (G)" style="cursor:pointer;background:linear-gradient(135deg,#10b981,#059669);color:#042f2e;border:1.5px solid #6ee7b7;border-radius:999px;padding:5px 11px;font-weight:900;font-size:0.74rem;">🚶 Disembark (G)</button>
          <button id="tw-views-toggle-btn" type="button" title="Show/hide view modes" style="cursor:pointer;background:rgba(15,23,42,0.92);color:#38bdf8;border:1.5px solid rgba(56,189,248,0.5);border-radius:999px;padding:5px 10px;font-weight:800;font-size:0.74rem;">🗺️ Views ▴</button>
          <button id="tw-anime-view-btn" type="button" title="Cycle view mode (V)" style="cursor:pointer;background:rgba(15,23,42,0.92);color:#38bdf8;border:1.5px solid rgba(56,189,248,0.5);border-radius:999px;padding:5px 9px;font-weight:800;font-size:0.74rem;">V</button>
        </div>
        <div id="tw-views-drawer" style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;justify-content:flex-end;pointer-events:auto;max-width:340px;background:rgba(9,17,30,0.9);padding:6px 8px;border-radius:12px;border:1px solid rgba(56,189,248,0.35);">
          <button type="button" class="tw-view-btn active" data-view-mode="chase">⛵ 3D Chase</button>
          <button type="button" class="tw-view-btn" data-view-mode="map">🗺️ Sea Chart</button>
          <button type="button" class="tw-view-btn" data-view-mode="fps">🧍 First Person</button>
          <button type="button" class="tw-view-btn" data-view-mode="2dmap">🧭 2D Map</button>
          <button type="button" class="tw-view-btn" data-view-mode="streetview">📍 Street View</button>
          <button type="button" class="tw-view-btn" data-view-mode="camera">📷 AR View</button>
          <a id="tw-classic-mode-link" href="/legacy-map.html" style="text-decoration:none;background:rgba(30,41,59,0.92);color:#fde047;border:1.5px solid rgba(250,204,21,0.5);border-radius:999px;padding:5px 10px;font-weight:800;font-size:0.74rem;">🕰️ Classic 2D/AR</a>
        </div>
      </div>
    </div>
  `;

  container.appendChild(hud);

  const doubloonsEl = hud.querySelector<HTMLElement>('#tw-anime-doubloons');
  const statusEl = hud.querySelector<HTMLElement>('#tw-anime-status');
  const hpFillEl = hud.querySelector<HTMLElement>('.tw-hud-hp-fill');
  const viewBtn = hud.querySelector<HTMLButtonElement>('#tw-anime-view-btn');
  const viewsToggleBtn = hud.querySelector<HTMLButtonElement>('#tw-views-toggle-btn');
  const viewsDrawer = hud.querySelector<HTMLElement>('#tw-views-drawer');
  const disembarkBtn = hud.querySelector<HTMLButtonElement>('#tw-disembark-btn');

  if (viewsToggleBtn && viewsDrawer) {
    viewsToggleBtn.addEventListener('click', () => {
      const open = viewsDrawer.style.display === 'flex';
      viewsDrawer.style.display = open ? 'none' : 'flex';
      viewsToggleBtn.textContent = open ? '🗺️ Views ▾' : '🗺️ Views ▴';
    });
  }
  const viewModeBtns = Array.from(hud.querySelectorAll<HTMLButtonElement>('.tw-view-btn'));

  const syncActiveViewBtn = (mode: ViewMode) => {
    viewModeBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.viewMode === mode);
    });
  };

  if (viewBtn && onToggleViewMode) {
    viewBtn.addEventListener('click', onToggleViewMode);
  }
  if (disembarkBtn && onToggleDisembark) {
    disembarkBtn.addEventListener('click', onToggleDisembark);
  }
  viewModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.viewMode as ViewMode | undefined;
      if (mode && onSelectViewMode) {
        onSelectViewMode(mode);
        syncActiveViewBtn(mode);
      }
    });
  });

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
    updateHp: (hp: number, maxHp: number) => {
      if (hpFillEl) {
        const pct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)));
        hpFillEl.style.width = `${pct}%`;
      }
    },
    setViewMode: (mode) => {
      syncActiveViewBtn(mode);
    },
    setDisembarkMode: (mode) => {
      if (disembarkBtn) {
        disembarkBtn.textContent = mode === 'foot' ? '⛵ Board Ship (G)' : '🚶 Disembark (G)';
        disembarkBtn.style.background =
          mode === 'foot'
            ? 'linear-gradient(135deg,#f59e0b,#d97706)'
            : 'linear-gradient(135deg,#10b981,#059669)';
        disembarkBtn.style.color = mode === 'foot' ? '#0f172a' : '#042f2e';
      }
    },
    destroy: () => hud.remove()
  };
}
