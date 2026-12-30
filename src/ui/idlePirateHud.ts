import type {
  IdleActivityEvent,
  IdlePirateEngine,
  IdlePirateSnapshot,
  OfflineVoyageSummary,
} from '../engine/idlePirateEngine';
import { getIdleEngineForUi } from '../engine/idlePirateEngine';
import {
  SEA_ISLANDS,
  SUBMERGED_BUILDINGS,
  VERTICAL_QUESTS,
  getCollectionProgress,
  getVerticalQuestState,
  loadCollection,
  type CollectionState,
} from '../engine/verticalClueQuests';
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
        <button id="idle-log-btn" type="button" title="Voyage Log &amp; Collection Log" style="padding:6px 8px;border-radius:8px;border:1px solid rgba(253,224,71,0.5);background:rgba(250,204,21,0.16);color:#fef08a;font-weight:700;font-size:11px;cursor:pointer;">📜</button>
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
  const logBtn = container.querySelector('#idle-log-btn') as HTMLButtonElement;

  let logModal: HTMLElement | null = null;
  let logMessage = '';
  const uiEngine = (): IdlePirateEngine | null => getIdleEngineForUi();

  function closeLogModal(): void {
    logModal?.remove();
    logModal = null;
  }

  function openLogModal(): void {
    if (logModal) {
      renderLogModal();
      return;
    }
    const overlay = document.createElement('div');
    overlay.id = 'tw-voyage-log';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:70',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'background:rgba(4,9,18,0.88)',
      'backdrop-filter:blur(6px)',
      'padding:16px',
      'font-family:system-ui,-apple-system,sans-serif',
      'color:#e2e8f0',
    ].join(';');
    const panel = document.createElement('div');
    panel.style.cssText = [
      'width:min(720px,96vw)',
      'max-height:88vh',
      'overflow-y:auto',
      'background:#0b172a',
      'border:2px solid #fde047',
      'border-radius:18px',
      'padding:18px',
      'box-shadow:0 24px 64px rgba(0,0,0,0.72)',
    ].join(';');
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    logModal = overlay;

    panel.addEventListener('click', (event) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
      if (!target || !logModal) return;
      const action = target.dataset.action;
      if (action === 'close-log') {
        closeLogModal();
        return;
      }
      if (action === 'claim-offline') {
        const claimed = uiEngine()?.claimOfflineVoyage() ?? false;
        logMessage = claimed ? '🌙 Voyage claimed — rewards added to your crew.' : 'Nothing left to claim.';
        renderLogModal();
        return;
      }
      if (action === 'claim-quest') {
        const result = uiEngine()?.claimVerticalQuest(target.dataset.clue ?? '');
        logMessage = result?.ok
          ? `🏰 ${result.quest?.buildingName} vault claimed: +${result.rewardDoubloons}🪙 / +${result.rewardResonance}✨`
          : (result?.reason ?? 'Could not claim that vault.');
        renderLogModal();
        return;
      }
      if (action === 'chart-building') {
        const changed = uiEngine()?.chartBuilding(Number(target.dataset.building)) ?? false;
        logMessage = changed ? '🗺️ Building charted.' : 'Already charted.';
        renderLogModal();
        return;
      }
      if (action === 'chart-island') {
        const changed = uiEngine()?.chartIsland(target.dataset.island ?? '') ?? false;
        logMessage = changed ? '🏝️ Island charted.' : 'Already charted.';
        renderLogModal();
      }
    });
    renderLogModal();
  }

  function renderLogModal(): void {
    if (!logModal) return;
    const panel = logModal.firstElementChild as HTMLElement;
    const eng = uiEngine();
    const collection: CollectionState = eng?.getCollection() ?? loadCollection();
    const progress = getCollectionProgress(collection);
    const quests = eng?.getVerticalQuests() ?? getVerticalQuestState(collection);
    const pending = eng?.getPendingOfflineClaim() ?? null;
    const questByBuilding = new Map(VERTICAL_QUESTS.map((quest) => [quest.buildingId, quest]));

    const buttonStyle =
      'padding:5px 9px;border-radius:8px;border:none;background:#38bdf8;color:#082f49;font-weight:900;cursor:pointer;white-space:nowrap;';

    const questRow = (quest: (typeof quests)[number]) => `
      <div style="display:flex;align-items:center;gap:8px;padding:6px;border-radius:8px;background:rgba(30,41,59,0.6);font-size:11px;">
        <span style="flex:1;min-width:0;">
          <span style="color:#fde047;font-weight:700;">${quest.clueId}</span>
          <span style="color:#cbd5e1;"> · ${escapeHtml(quest.buildingName)}</span>
          <div><span style="color:#67e8f9;font-weight:700;">⛓ -120m</span>
          <span style="color:#94a3b8;"> · +${quest.rewardDoubloons}🪙 / +${quest.rewardResonance}✨</span></div>
        </span>
        ${
          quest.claimed
            ? '<span style="color:#4ade80;font-weight:700;">✓ Salvaged</span>'
            : `<button type="button" data-action="claim-quest" data-clue="${quest.clueId}" style="${buttonStyle}">Claim</button>`
        }
      </div>`;

    const buildingRow = (
      building: (typeof SUBMERGED_BUILDINGS)[number],
      quest: (typeof VERTICAL_QUESTS)[number] | undefined
    ) => {
      const charted = Boolean(collection.charted[building.id]);
      const salvaged = Boolean(collection.salvaged[building.id]);
      const status = salvaged ? '🪙 Salvaged' : charted ? '🗺️ Charted' : '— Uncharted';
      const action = salvaged
        ? ''
        : quest
          ? `<button type="button" data-action="claim-quest" data-clue="${quest.clueId}" style="${buttonStyle}">${charted ? 'Salvage' : 'Dive & Claim'}</button>`
          : `<button type="button" data-action="chart-building" data-building="${building.id}" style="${buttonStyle}">${charted ? 'Charted' : 'Chart'}</button>`;
      return `<div style="display:flex;align-items:center;gap:8px;padding:3px 6px;border-radius:6px;background:rgba(30,41,59,0.5);font-size:11px;">
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">🏢 ${escapeHtml(building.name)} <span style="color:#64748b;">#${building.id}</span></span>
        <span style="color:${salvaged ? '#fde047' : charted ? '#7dd3fc' : '#64748b'};">${status}</span>
        ${action}
      </div>`;
    };

    const islandRow = (island: (typeof SEA_ISLANDS)[number]) => {
      const charted = Boolean(collection.islandsCharted[island.id]);
      const salvaged = Boolean(collection.islandsSalvaged[island.id]);
      return `<div style="display:flex;align-items:center;gap:8px;padding:4px 6px;border-radius:6px;background:rgba(30,41,59,0.5);font-size:11px;">
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">🏝️ ${escapeHtml(island.name)}</span>
        <span style="color:${salvaged ? '#fde047' : charted ? '#7dd3fc' : '#64748b'};">${salvaged ? '🪙 Salvaged' : charted ? '🗺️ Charted' : '— Uncharted'}</span>
        ${
          salvaged
            ? ''
            : `<button type="button" data-action="chart-island" data-island="${island.id}" style="${buttonStyle}">${charted ? 'Charted' : 'Chart'}</button>`
        }
      </div>`;
    };

    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;">
        <div>
          <div style="font-weight:900;font-size:1.05rem;color:#fde047;">📜 Voyage Log &amp; Collection Log</div>
          <div style="font-size:11px;color:#94a3b8;">80 GPS buildings · 4 named islands · charted &amp; salvaged · depth -120m vaults</div>
        </div>
        <button type="button" data-action="close-log" style="padding:6px 12px;border-radius:8px;border:1px solid #475569;background:rgba(30,41,59,0.9);color:#f8fafc;font-weight:800;cursor:pointer;">✕ Close</button>
      </div>
      ${
        logMessage
          ? `<div style="margin-bottom:10px;padding:8px 10px;border-radius:8px;background:rgba(74,222,128,0.14);border:1px solid rgba(74,222,128,0.45);color:#bbf7d0;font-size:12px;">${escapeHtml(logMessage)}</div>`
          : ''
      }
      <section style="margin-bottom:14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <span style="font-weight:900;font-size:0.9rem;color:#38bdf8;">🌙 Voyage Log — claimable offline summary</span>
          <span style="font-size:10px;font-weight:900;padding:3px 9px;border-radius:999px;background:${pending ? 'rgba(250,204,21,0.2)' : 'rgba(74,222,128,0.16)'};color:${pending ? '#fde047' : '#bbf7d0'};">${pending ? 'UNCLAIMED' : 'CLEAR'}</span>
        </div>
        ${
          pending
            ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:rgba(15,23,42,0.85);border:1.5px solid rgba(250,204,21,0.45);border-radius:10px;padding:10px 12px;font-size:12px;">
                <span>🌙 Away ${pending.elapsedMinutes}m on "${pending.wordPair}"<br />
                <span style="color:#fde047;font-weight:800;">+${pending.pendingDoubloons ?? 0}🪙</span> &amp;
                <span style="color:#67e8f9;font-weight:800;">+${pending.pendingResonance ?? 0}✨</span> awaiting claim</span>
                <button type="button" data-action="claim-offline" style="padding:8px 14px;border-radius:10px;border:none;background:linear-gradient(135deg,#fde047,#f59e0b);color:#0f172a;font-weight:900;cursor:pointer;white-space:nowrap;">Claim Voyage</button>
              </div>`
            : '<div style="font-size:12px;color:#94a3b8;background:rgba(15,23,42,0.6);border-radius:10px;padding:10px 12px;">No unclaimed offline voyage. Sail while the crew idles to build one.</div>'
        }
      </section>
      <section style="margin-bottom:14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <span style="font-weight:900;font-size:0.9rem;color:#67e8f9;">🗺️ Vertical Clue-to-Vault · depth -120m</span>
          <span style="font-size:11px;color:#94a3b8;">${quests.filter((quest) => quest.claimed).length}/${quests.length} vaults salvaged</span>
        </div>
        <div style="display:grid;gap:6px;max-height:240px;overflow-y:auto;padding-right:4px;">
          ${quests.map(questRow).join('')}
        </div>
      </section>
      <section>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <span style="font-weight:900;font-size:0.9rem;color:#fde047;">📚 Collection Log</span>
          <span style="font-size:11px;color:#94a3b8;">🗺️ ${progress.charted}/${progress.buildingTotal} charted · 🪙 ${progress.salvaged} salvaged · 🏝️ ${progress.islandsCharted}/${progress.islandTotal} islands</span>
        </div>
        <div style="height:10px;border-radius:999px;background:rgba(30,41,59,0.9);overflow:hidden;margin-bottom:8px;">
          <div style="height:100%;width:${progress.percent}%;background:linear-gradient(90deg,#38bdf8,#fde047);transition:width 0.3s ease;"></div>
        </div>
        <div style="display:grid;gap:4px;max-height:260px;overflow-y:auto;padding-right:4px;margin-bottom:10px;">
          ${SUBMERGED_BUILDINGS.map((building) => buildingRow(building, questByBuilding.get(building.id))).join('')}
        </div>
        <div style="display:grid;gap:4px;">
          ${SEA_ISLANDS.map(islandRow).join('')}
        </div>
      </section>
    `;
  }

  hdr.addEventListener('click', () => {
    collapsed = !collapsed;
    body.style.display = collapsed ? 'none' : 'flex';
    toggle.textContent = collapsed ? '▸' : '▾';
  });

  dispatchBtn.addEventListener('click', () => actions.onDispatch());
  promoteBtn.addEventListener('click', () => actions.onPromote());
  gamesBtn.addEventListener('click', () => actions.onOpenGames?.());
  logBtn.addEventListener('click', () => openLogModal());
  // Surface a held offline voyage immediately on launch, before the player can miss it.
  window.setTimeout(() => {
    if (uiEngine()?.getPendingOfflineClaim()) openLogModal();
  }, 400);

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
      if (summary.claimPending) {
        // Deferred mode: the engine holds the rewards, so present the claimable Voyage Log.
        logMessage = '';
        openLogModal();
        return;
      }
      offlineBanner.style.display = 'block';
      offlineBanner.textContent = `🌙 Away ${summary.elapsedMinutes}m on "${summary.wordPair}": +${summary.doubloonsEarned}🪙 & +${summary.resonanceEarned}✨`;
      window.setTimeout(() => {
        offlineBanner.style.display = 'none';
      }, 15000);
    },
    destroy() {
      closeLogModal();
      container.remove();
    },
  };
}
