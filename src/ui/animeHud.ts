import type { ItemEntity, PlayerProfile } from '../../types/gameEntities';
import type { ViewMode } from '../engine/playerController';
import { ANIME_CHARACTERS } from '../data/characters';
import { escapeHtml } from './htmlUtils';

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
    z-index: 30;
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
  .tw-orb-row {
    display: flex;
    align-items: center;
    gap: 10px;
    pointer-events: auto;
  }
  .tw-glow-orb {
    position: relative;
    cursor: pointer;
    width: 50px;
    height: 50px;
    border-radius: 50%;
    border: 2px solid rgba(186, 230, 253, 0.85);
    background: radial-gradient(circle at 32% 28%, #e0f2fe 0%, #38bdf8 38%, #0284c7 75%, #082f49 100%);
    color: #ffffff;
    font-size: 1.25rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 18px rgba(56, 189, 248, 0.72), 0 0 38px rgba(56, 189, 248, 0.35), inset 0 2px 6px rgba(255, 255, 255, 0.65);
    transition: transform 0.16s ease, box-shadow 0.2s ease, background 0.2s ease;
    animation: tw-orb-pulse 2.8s ease-in-out infinite;
  }
  .tw-glow-orb:hover {
    transform: scale(1.08);
    box-shadow: 0 0 24px rgba(56, 189, 248, 0.92), 0 0 48px rgba(56, 189, 248, 0.48), inset 0 2px 8px rgba(255, 255, 255, 0.8);
  }
  .tw-glow-orb:active {
    transform: scale(0.94);
  }
  .tw-glow-orb::after {
    content: '';
    position: absolute;
    inset: -6px;
    border-radius: 50%;
    border: 1.5px solid rgba(186, 230, 253, 0.6);
    pointer-events: none;
    animation: tw-orb-ring 2.8s ease-in-out infinite;
  }
  .tw-glow-orb--ship::after {
    animation: none;
    opacity: 0.55;
  }
  .tw-glow-orb--ship {
    width: 42px;
    height: 42px;
    font-size: 1.05rem;
    border-color: rgba(167, 243, 208, 0.9);
    background: radial-gradient(circle at 32% 28%, #d1fae5 0%, #34d399 40%, #059669 78%, #064e3b 100%);
    box-shadow: 0 0 14px rgba(16, 185, 129, 0.65), inset 0 2px 5px rgba(255, 255, 255, 0.6);
    animation: none;
  }
  .tw-glow-orb--foot {
    border-color: rgba(253, 230, 138, 0.95);
    background: radial-gradient(circle at 32% 28%, #fef3c7 0%, #fbbf24 40%, #d97706 78%, #451a03 100%);
    box-shadow: 0 0 14px rgba(245, 158, 11, 0.72), inset 0 2px 5px rgba(255, 255, 255, 0.6);
  }
  .tw-orb-label {
    font-size: 0.66rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: #e0f2fe;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.85);
    text-align: center;
    line-height: 1.1;
  }
  @keyframes tw-orb-pulse {
    0%, 100% { transform: scale(1); opacity: 0.94; }
    50% { transform: scale(1.045); opacity: 1; }
  }
  @keyframes tw-orb-ring {
    0%, 100% { transform: scale(0.94); opacity: 0.4; }
    50% { transform: scale(1.08); opacity: 0.95; }
  }
  @media (prefers-reduced-motion: reduce) {
    .tw-glow-orb,
    .tw-hud-hp-fill {
      transition: none !important;
      animation: none !important;
    }
    .tw-glow-orb::after {
      opacity: 0.6 !important;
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
      <div class="tw-hud-card" style="--accent:${escapeHtml(profile.teamColorHex)}">
        <div class="tw-hud-avatar">${preset.portraitUrl ? `<img src="${preset.portraitUrl}" alt="${escapeHtml(preset.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;" />` : preset.portraitSvg}</div>
        <div>
          <div style="font-weight:800;font-size:0.86rem;line-height:1.1;">${escapeHtml(profile.displayName)} <span style="font-size:0.68rem;color:#94a3b8;">LV.${profile.level}</span></div>
          <div class="tw-hud-hp-bar"><div class="tw-hud-hp-fill" style="width:${hpPct}%"></div></div>
        </div>
      </div>

      <div class="tw-hud-right">
        <div class="tw-hud-pill" id="tw-anime-doubloons">🪙 ${profile.doubloons}</div>
        <div class="tw-hud-status" id="tw-anime-status" style="display:none;"></div>
        <div class="tw-orb-row">
          <button id="tw-disembark-btn" class="tw-glow-orb tw-glow-orb--ship" type="button" title="Ship / On Foot (G)">🚶</button>
          <button id="tw-view-orb" class="tw-glow-orb" type="button" title="Cycle View Mode (V)">⛵</button>
        </div>
      </div>
    </div>
  `;

  container.appendChild(hud);

  const doubloonsEl = hud.querySelector<HTMLElement>('#tw-anime-doubloons');
  const statusEl = hud.querySelector<HTMLElement>('#tw-anime-status');
  const hpFillEl = hud.querySelector<HTMLElement>('.tw-hud-hp-fill');
  const viewOrb = hud.querySelector<HTMLButtonElement>('#tw-view-orb');
  const viewOrbLabel = hud.querySelector<HTMLElement>('#tw-view-orb-label');
  const disembarkBtn = hud.querySelector<HTMLButtonElement>('#tw-disembark-btn');
  const disembarkLabel = hud.querySelector<HTMLElement>('#tw-disembark-label');

  const VIEW_META: Record<ViewMode, { icon: string; label: string; bg: string; glow: string }> = {
    chase: {
      icon: '⛵',
      label: '3D View',
      bg: 'radial-gradient(circle at 32% 28%, #e0f2fe 0%, #38bdf8 38%, #0284c7 75%, #082f49 100%)',
      glow: '0 0 18px rgba(56,189,248,0.75), 0 0 36px rgba(56,189,248,0.35), inset 0 2px 6px rgba(255,255,255,0.65)',
    },
    map: {
      icon: '🗺️',
      label: 'Sea Chart',
      bg: 'radial-gradient(circle at 32% 28%, #fef3c7 0%, #fbbf24 38%, #b45309 78%, #451a03 100%)',
      glow: '0 0 18px rgba(251,191,36,0.75), 0 0 36px rgba(251,191,36,0.35), inset 0 2px 6px rgba(255,255,255,0.65)',
    },
    fps: {
      icon: '🧍',
      label: 'First Person',
      bg: 'radial-gradient(circle at 32% 28%, #f5d0fe 0%, #c084fc 38%, #7e22ce 78%, #2e1065 100%)',
      glow: '0 0 18px rgba(192,132,252,0.78), 0 0 36px rgba(192,132,252,0.38), inset 0 2px 6px rgba(255,255,255,0.65)',
    },
    '2dmap': {
      icon: '🧭',
      label: '2D Map',
      bg: 'radial-gradient(circle at 32% 28%, #d1fae5 0%, #34d399 38%, #047857 78%, #022c22 100%)',
      glow: '0 0 18px rgba(52,211,153,0.75), 0 0 36px rgba(52,211,153,0.35), inset 0 2px 6px rgba(255,255,255,0.65)',
    },
    streetview: {
      icon: '📍',
      label: 'Street View',
      bg: 'radial-gradient(circle at 32% 28%, #ffe4e6 0%, #fb7185 38%, #be123c 78%, #4c0519 100%)',
      glow: '0 0 18px rgba(251,113,133,0.78), 0 0 36px rgba(251,113,133,0.38), inset 0 2px 6px rgba(255,255,255,0.65)',
    },
    camera: {
      icon: '📷',
      label: 'AR View',
      bg: 'radial-gradient(circle at 32% 28%, #cffafe 0%, #22d3ee 38%, #0e7490 78%, #083344 100%)',
      glow: '0 0 18px rgba(34,211,238,0.8), 0 0 36px rgba(34,211,238,0.4), inset 0 2px 6px rgba(255,255,255,0.7)',
    },
  };

  const VIEW_ORDER: ViewMode[] = ['chase', 'map', 'fps', '2dmap', 'streetview', 'camera'];
  let currentMode: ViewMode = 'chase';

  const syncActiveViewBtn = (mode: ViewMode) => {
    currentMode = mode;
    const meta = VIEW_META[mode] ?? VIEW_META.chase;
    if (viewOrb) {
      viewOrb.textContent = meta.icon;
      viewOrb.style.background = meta.bg;
      viewOrb.style.boxShadow = meta.glow;
      viewOrb.title = `${meta.label} — click to cycle view (V)`;
    }
    if (viewOrbLabel) viewOrbLabel.textContent = meta.label;
  };

  if (viewOrb) {
    viewOrb.addEventListener('click', () => {
      if (onToggleViewMode) {
        onToggleViewMode();
        return;
      }
      const next = VIEW_ORDER[(VIEW_ORDER.indexOf(currentMode) + 1) % VIEW_ORDER.length];
      if (onSelectViewMode) onSelectViewMode(next);
      syncActiveViewBtn(next);
    });
  }
  if (disembarkBtn && onToggleDisembark) {
    disembarkBtn.addEventListener('click', onToggleDisembark);
  }

  return {
    updateDoubloons: (doubloons, collected) => {
      if (doubloonsEl) {
        doubloonsEl.textContent = collected
          ? `🪙 ${doubloons} (+${collected.valueDoubloons})`
          : `🪙 ${doubloons}`;
      }
    },
    updateStatus: (statusText) => {
      if (statusEl) {
        statusEl.textContent = statusText;
        statusEl.style.display = statusText ? 'block' : 'none';
      }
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
        disembarkBtn.textContent = mode === 'foot' ? '⛵' : '🚶';
        disembarkBtn.classList.toggle('tw-glow-orb--foot', mode === 'foot');
        disembarkBtn.title = mode === 'foot' ? 'Board Ship (G)' : 'Disembark on Foot (G)';
      }
      if (disembarkLabel) {
        disembarkLabel.textContent = mode === 'foot' ? 'On Foot' : 'Ship';
      }
    },
    destroy: () => hud.remove()
  };
}
