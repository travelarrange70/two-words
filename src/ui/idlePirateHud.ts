import type {
  IdleActivityEvent,
  IdlePirateSnapshot,
  OfflineVoyageSummary,
} from '../engine/idlePirateEngine';
import { escapeHtml } from './htmlUtils';

export interface IdlePirateHudController {
  pushActivity(event: IdleActivityEvent, snapshot: IdlePirateSnapshot): void;
  updateSnapshot(snapshot: IdlePirateSnapshot): void;
  showOfflineSummary(summary: OfflineVoyageSummary): void;
  destroy(): void;
}

export function mountIdlePirateHud(
  root: HTMLElement,
  initial: IdlePirateSnapshot,
  actions: {
    onDispatch: () => void;
    onPromote: () => void;
    onOpenGames?: () => void;
  }
): IdlePirateHudController {
  const container = document.createElement('div');
  container.id = 'idle-pirate-hud';
  container.style.cssText = [
    'position:fixed',
    'left:16px',
    'top:98px',
    'z-index:22',
    'width:300px',
    'max-width:calc(100vw - 28px)',
    'background:rgba(10, 18, 34, 0.86)',
    'backdrop-filter:blur(10px)',
    'border:1px solid rgba(125, 211, 252, 0.28)',
    'border-radius:12px',
    'color:#e2e8f0',
    'font-family:system-ui,-apple-system,sans-serif',
    'font-size:12px',
    'box-shadow:0 8px 24px rgba(0,0,0,0.45)',
    'overflow:hidden',
    'opacity:0',
    'transition:opacity 0.22s ease',
  ].join(';');

  let collapsed = false;
  const logs: IdleActivityEvent[] = [];

  container.innerHTML = `
    <div id="idle-hdr" style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:rgba(15,23,42,0.85);cursor:pointer;user-select:none;border-bottom:1px solid rgba(148,163,184,0.16);">
      <span style="font-weight:700;color:#fde047;">⚓ Idle Fleet &amp; Two-Words</span>
      <span id="idle-toggle" style="color:#94a3b8;font-size:11px;">▾</span>
    </div>
    <div id="idle-body" style="padding:8px 10px;display:flex;flex-direction:column;gap:8px;">
      <div id="idle-offline-banner" style="display:none;background:rgba(250,204,21,0.14);border:1px solid rgba(250,204,21,0.38);border-radius:8px;padding:6px 8px;color:#fef08a;font-size:11px;"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#cbd5e1;">
        <span id="idle-words-badge">🧭 ${escapeHtml(initial.wordA)} + ${escapeHtml(initial.wordB)}</span>
        <span id="idle-stats-badge">Rank ${initial.crewRank} · ${initial.windMultiplier.toFixed(1)}x Wind</span>
      </div>
      <div id="idle-log-list" style="display:flex;flex-direction:column;gap:4px;max-height:112px;overflow-y:auto;">
        <div style="color:#94a3b8;font-style:italic;font-size:11px;">Crew rigging sails for "${escapeHtml(initial.wordA)} + ${escapeHtml(initial.wordB)}"...</div>
      </div>
      <div style="display:flex;gap:6px;">
        <button id="idle-dispatch-btn" type="button" style="flex:1;padding:6px 8px;border-radius:8px;border:1px solid rgba(56,189,248,0.45);background:rgba(14,165,233,0.22);color:#e0f2fe;font-weight:600;font-size:11px;cursor:pointer;">🚀 Dispatch</button>
        <button id="idle-promote-btn" type="button" style="flex:1;padding:6px 8px;border-radius:8px;border:1px solid rgba(250,204,21,0.45);background:rgba(234,179,8,0.18);color:#fef08a;font-weight:600;font-size:11px;cursor:pointer;">⬆️ Crew (${initial.promoteCost}🪙)</button>
        <button id="idle-games-btn" type="button" style="padding:6px 8px;border-radius:8px;border:1px solid rgba(244,114,182,0.45);background:rgba(236,72,153,0.18);color:#fbcfe8;font-weight:600;font-size:11px;cursor:pointer;">🎰</button>
      </div>
    </div>
  `;

  root.appendChild(container);

  const showPanel = () => {
    container.style.opacity = '1';
  };
  const hidePanel = () => {
    if (!container.contains(document.activeElement)) {
      container.style.opacity = '0';
    }
  };
  container.addEventListener('mouseenter', showPanel);
  container.addEventListener('mouseleave', hidePanel);
  container.addEventListener('focusin', showPanel);
  container.addEventListener('focusout', hidePanel);
  container.addEventListener('touchstart', showPanel, { passive: true });
  document.addEventListener('touchstart', (e) => {
    if (!container.contains(e.target as Node)) container.style.opacity = '0';
  }, { passive: true });

  const hdr = container.querySelector('#idle-hdr') as HTMLElement;
  const body = container.querySelector('#idle-body') as HTMLElement;
  const toggle = container.querySelector('#idle-toggle') as HTMLElement;
  const offlineBanner = container.querySelector('#idle-offline-banner') as HTMLElement;
  const wordsBadge = container.querySelector('#idle-words-badge') as HTMLElement;
  const statsBadge = container.querySelector('#idle-stats-badge') as HTMLElement;
  const logList = container.querySelector('#idle-log-list') as HTMLElement;
  const dispatchBtn = container.querySelector('#idle-dispatch-btn') as HTMLButtonElement;
  const promoteBtn = container.querySelector('#idle-promote-btn') as HTMLButtonElement;
  const gamesBtn = container.querySelector('#idle-games-btn') as HTMLButtonElement;

  hdr.addEventListener('click', () => {
    collapsed = !collapsed;
    body.style.display = collapsed ? 'none' : 'flex';
    toggle.textContent = collapsed ? '▸' : '▾';
  });

  dispatchBtn.addEventListener('click', () => actions.onDispatch());
  promoteBtn.addEventListener('click', () => actions.onPromote());
  gamesBtn.addEventListener('click', () => actions.onOpenGames?.());

  function renderSnapshot(s: IdlePirateSnapshot): void {
    wordsBadge.textContent = `🧭 ${s.wordA} + ${s.wordB}`;
    statsBadge.textContent = `Rank ${s.crewRank} · ${s.windMultiplier.toFixed(1)}x Wind`;
    promoteBtn.textContent = `⬆️ Crew (${s.promoteCost}🪙)`;
    if (s.dispatchCooldownSec > 0) {
      dispatchBtn.textContent = `⏳ ${s.dispatchCooldownSec}s`;
      dispatchBtn.disabled = true;
      dispatchBtn.style.opacity = '0.6';
    } else {
      dispatchBtn.textContent = '🚀 Dispatch';
      dispatchBtn.disabled = false;
      dispatchBtn.style.opacity = '1';
    }
  }

  function renderLogs(): void {
    if (logs.length === 0) return;
    logList.innerHTML = logs
      .map(
        (ev) => `
        <div style="display:flex;justify-content:space-between;gap:6px;padding:4px 6px;border-radius:6px;background:rgba(30,41,59,0.65);font-size:11px;line-height:1.3;">
          <span>${ev.icon} <strong>${escapeHtml(ev.title)}</strong>: ${escapeHtml(ev.detail)}</span>
          <span style="color:#fde047;white-space:nowrap;font-weight:700;">+${ev.doubloonsEarned}🪙</span>
        </div>`
      )
      .join('');
  }

  return {
    pushActivity(event, snapshot) {
      logs.unshift(event);
      if (logs.length > 5) logs.pop();
      renderLogs();
      renderSnapshot(snapshot);
    },
    updateSnapshot(snapshot) {
      renderSnapshot(snapshot);
    },
    showOfflineSummary(summary) {
      offlineBanner.style.display = 'block';
      offlineBanner.textContent = `🌙 Away ${summary.elapsedMinutes}m on "${summary.wordPair}": +${summary.doubloonsEarned}🪙 & +${summary.resonanceEarned}✨`;
      window.setTimeout(() => {
        offlineBanner.style.display = 'none';
      }, 15000);
    },
    destroy() {
      container.remove();
    },
  };
}
