export type LocationScreenKind = 'chest' | 'bar' | 'store' | 'island';

export interface LocationTarget {
  id: string;
  name: string;
  kind: LocationScreenKind;
  rewardDoubloons: number;
}

export interface LocationScreenCallbacks {
  getDoubloons: () => number;
  onDeltaDoubloons: (delta: number, reason: string) => void;
  onHealOrBuff?: (message: string) => void;
  onClose?: () => void;
}

import { escapeHtml } from './htmlUtils';

export function classifyLocationKind(id: string, name: string, category: string): LocationScreenKind {
  const hay = `${id} ${name} ${category}`.toLowerCase();
  if (hay.includes('starbucks') || hay.includes('cafe') || hay.includes('coffee') || hay.includes('bar') || hay.includes('tavern')) {
    return 'bar';
  }
  if (hay.includes('mcdonald') || hay.includes('target') || hay.includes('costco') || hay.includes('market') || hay.includes('store') || hay.includes('shop') || hay.includes('commercial') || hay.includes('office')) {
    return 'store';
  }
  if (hay.includes('harbor') || hay.includes('island') || hay.includes('outpost') || hay.includes('beacon') || category === 'map_node') {
    return 'island';
  }
  return 'chest';
}

/**
 * Full-screen interactive venue / treasure-chest mini-game overlay.
 * Opens automatically when the boat or on-foot character enters an island, store/bar, or chest.
 */
export function openLocationScreen(
  container: HTMLElement,
  target: LocationTarget,
  callbacks: LocationScreenCallbacks
): void {
  const existing = document.getElementById('tw-location-screen');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'tw-location-screen';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:60',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'background:radial-gradient(circle at top, rgba(14,34,58,0.96), rgba(4,9,18,0.98))',
    'backdrop-filter:blur(10px)',
    'font-family:Segoe UI,system-ui,sans-serif',
    'color:#f8fafc',
    'padding:20px',
  ].join(';');

  const kindMeta: Record<LocationScreenKind, { badge: string; accent: string; subtitle: string }> = {
    chest: {
      badge: '🧰 TREASURE CHEST · SLOT MATCH',
      accent: '#facc15',
      subtitle: 'Spin the 3-reel pirate chest slots to match symbols and win Doubloons!',
    },
    bar: {
      badge: '☕ LOCAL BAR & ESPRESSO LOUNGE',
      accent: '#34d399',
      subtitle: 'Order a crew drink from the menu or test your luck at the Bar Dice table.',
    },
    store: {
      badge: '🏪 MERCHANT STORE & PRIZE WHEEL',
      accent: '#38bdf8',
      subtitle: 'Browse merchant supplies or spin the Prize Wheel for rare Doubloon payouts.',
    },
    island: {
      badge: '🏝️ ISLAND HARBOR & TAVERN',
      accent: '#fb7185',
      subtitle: 'Explore the island, repair your ship, or gamble at the Harbor Tavern.',
    },
  };

  const meta = kindMeta[target.kind];

  const renderSlotBody = () => `
    <div style="background:rgba(15,23,42,0.85);border:2px solid #facc15;border-radius:16px;padding:18px;margin-bottom:16px;">
      <div id="tw-slot-reels" style="display:flex;justify-content:center;gap:14px;margin-bottom:14px;">
        <div class="tw-reel" style="width:76px;height:76px;border-radius:12px;background:#07131f;border:2px solid #fbbf24;display:flex;align-items:center;justify-content:center;font-size:2.2rem;">💎</div>
        <div class="tw-reel" style="width:76px;height:76px;border-radius:12px;background:#07131f;border:2px solid #fbbf24;display:flex;align-items:center;justify-content:center;font-size:2.2rem;">🪙</div>
        <div class="tw-reel" style="width:76px;height:76px;border-radius:12px;background:#07131f;border:2px solid #fbbf24;display:flex;align-items:center;justify-content:center;font-size:2.2rem;">👑</div>
      </div>
      <div id="tw-loc-result" style="min-height:22px;font-size:0.9rem;color:#fde047;font-weight:700;margin-bottom:12px;">Free Chest Spin ready! (3 Match = +150🪙 · 2 Match = +50🪙)</div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button id="tw-slot-free" type="button" style="padding:10px 16px;border-radius:10px;border:none;background:linear-gradient(135deg,#fde047,#f59e0b);color:#0f172a;font-weight:900;cursor:pointer;">🎰 Spin Chest (Free)</button>
        <button id="tw-slot-high" type="button" style="padding:10px 16px;border-radius:10px;border:1.5px solid #fb7185;background:rgba(251,113,133,0.18);color:#fecdd3;font-weight:800;cursor:pointer;">🔥 High-Stakes Spin (25🪙)</button>
      </div>
    </div>
  `;

  const renderBarBody = () => `
    <div style="display:grid;gap:10px;margin-bottom:16px;text-align:left;">
      <div style="font-size:0.8rem;font-weight:800;color:#94a3b8;text-transform:uppercase;">Bar & Lounge Menu</div>
      ${[
        { id: 'espresso', icon: '☕', name: 'Kraken Espresso Shot', desc: '+25% Speed Boost & Wakefulness', cost: 15 },
        { id: 'grog', icon: '🍹', name: 'Spiced Harbor Grog', desc: 'Restore Crew Stamina +20🪙 Lucky Tip', cost: 25 },
        { id: 'brew', icon: '✨', name: 'Two-Words Secret Brew', desc: 'Unlocks Inspiration (+45🪙 Bonus)', cost: 35 },
      ]
        .map(
          (item) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(52,211,153,0.35);border-radius:12px;padding:10px 14px;">
            <div>
              <div style="font-weight:800;font-size:0.95rem;">${item.icon} ${item.name}</div>
              <div style="font-size:0.78rem;color:#94a3b8;">${item.desc}</div>
            </div>
            <button type="button" class="tw-menu-buy" data-item="${item.id}" data-cost="${item.cost}" data-name="${item.name}" style="padding:7px 12px;border-radius:8px;border:none;background:#34d399;color:#06281e;font-weight:900;cursor:pointer;white-space:nowrap;">Buy ${item.cost}🪙</button>
          </div>`
        )
        .join('')}
      <div style="background:rgba(15,23,42,0.85);border:1.5px solid #fbbf24;border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div>
          <div style="font-weight:800;font-size:0.95rem;">🎲 Bar Dice Gamble</div>
          <div style="font-size:0.78rem;color:#cbd5e1;">Bet 20🪙 — Roll 7+ on 2d6 to win 45🪙!</div>
        </div>
        <button id="tw-dice-roll" type="button" style="padding:8px 14px;border-radius:8px;border:none;background:#fbbf24;color:#0f172a;font-weight:900;cursor:pointer;white-space:nowrap;">Roll Dice</button>
      </div>
      <div id="tw-loc-result" style="min-height:20px;font-size:0.88rem;color:#fde047;font-weight:700;text-align:center;"></div>
    </div>
  `;

  const renderStoreBody = () => `
    <div style="display:grid;gap:10px;margin-bottom:16px;text-align:left;">
      <div style="font-size:0.8rem;font-weight:800;color:#94a3b8;text-transform:uppercase;">Store Catalog & Prize Wheel</div>
      ${[
        { id: 'cannon', icon: '💣', name: 'Golden Cannonball Pack', desc: 'Extra firepower for sea battles', cost: 20 },
        { id: 'patch', icon: '🛠️', name: 'Express Hull Patch', desc: 'Instant ship repair & polish', cost: 30 },
        { id: 'crate', icon: '🎁', name: 'Merchant Mystery Crate', desc: 'Random 10–90🪙 rebate inside!', cost: 40 },
      ]
        .map(
          (item) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.35);border-radius:12px;padding:10px 14px;">
            <div>
              <div style="font-weight:800;font-size:0.95rem;">${item.icon} ${item.name}</div>
              <div style="font-size:0.78rem;color:#94a3b8;">${item.desc}</div>
            </div>
            <button type="button" class="tw-menu-buy" data-item="${item.id}" data-cost="${item.cost}" data-name="${item.name}" style="padding:7px 12px;border-radius:8px;border:none;background:#38bdf8;color:#082f49;font-weight:900;cursor:pointer;white-space:nowrap;">Buy ${item.cost}🪙</button>
          </div>`
        )
        .join('')}
      <div style="background:rgba(15,23,42,0.85);border:1.5px solid #c084fc;border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div>
          <div style="font-weight:800;font-size:0.95rem;">🎡 Merchant Prize Wheel</div>
          <div style="font-size:0.78rem;color:#cbd5e1;">Free daily spin — win up to +100🪙!</div>
        </div>
        <button id="tw-wheel-spin" type="button" style="padding:8px 14px;border-radius:8px;border:none;background:#c084fc;color:#1e1b4b;font-weight:900;cursor:pointer;white-space:nowrap;">Spin Wheel</button>
      </div>
      <div id="tw-loc-result" style="min-height:20px;font-size:0.88rem;color:#fde047;font-weight:700;text-align:center;"></div>
    </div>
  `;

  const renderIslandBody = () => `
    <div style="display:grid;gap:10px;margin-bottom:16px;text-align:left;">
      <div style="background:linear-gradient(135deg,rgba(15,23,42,0.92),rgba(30,41,59,0.88));border:1.5px solid rgba(56,189,248,0.45);border-radius:12px;padding:12px 14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <span style="font-weight:900;font-size:0.9rem;color:#38bdf8;">🏝️ Island Shore Exploration Grid</span>
          <span style="font-size:0.74rem;color:#94a3b8;">Tap spots to search for hidden tokens</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
          <button type="button" class="tw-island-spot" data-spot="Palm Cove" data-reward="30" style="padding:10px 6px;border-radius:10px;border:1px solid #38bdf8;background:#07131f;color:#e0f2fe;font-weight:800;font-size:0.78rem;cursor:pointer;">🌴 Palm Cove</button>
          <button type="button" class="tw-island-spot" data-spot="Tetsuo Shrine" data-reward="55" style="padding:10px 6px;border-radius:10px;border:1px solid #a855f7;background:#07131f;color:#f3e8ff;font-weight:800;font-size:0.78rem;cursor:pointer;">⚡ Esper Shrine</button>
          <button type="button" class="tw-island-spot" data-spot="Tidepool Cache" data-reward="40" style="padding:10px 6px;border-radius:10px;border:1px solid #34d399;background:#07131f;color:#d1fae5;font-weight:800;font-size:0.78rem;cursor:pointer;">🐚 Tidepool</button>
        </div>
      </div>
      <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(251,113,133,0.4);border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div>
          <div style="font-weight:800;font-size:0.95rem;">🧭 Explore Island Ruins</div>
          <div style="font-size:0.78rem;color:#94a3b8;">Search the ancient cove for buried pirate doubloons</div>
        </div>
        <button id="tw-island-explore" type="button" style="padding:8px 14px;border-radius:8px;border:none;background:#fb7185;color:#fff;font-weight:900;cursor:pointer;">Explore</button>
      </div>
      <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(52,211,153,0.4);border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div>
          <div style="font-weight:800;font-size:0.95rem;">⚡ Tetsuo's Dojo Blessing</div>
          <div style="font-size:0.78rem;color:#94a3b8;">Train on the island to boost ship &amp; dash speed (+15%)</div>
        </div>
        <button id="tw-island-train" type="button" style="padding:8px 14px;border-radius:8px;border:none;background:#34d399;color:#06281e;font-weight:900;cursor:pointer;">Train (Free)</button>
      </div>
      <div style="background:rgba(15,23,42,0.85);border:1.5px solid #fbbf24;border-radius:12px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div>
          <div style="font-weight:800;font-size:0.95rem;">🎲 Harbor Tavern Dice (20🪙)</div>
          <div style="font-size:0.78rem;color:#cbd5e1;">Roll 7+ on 2d6 to win 45🪙!</div>
        </div>
        <button id="tw-dice-roll" type="button" style="padding:8px 14px;border-radius:8px;border:none;background:#fbbf24;color:#0f172a;font-weight:900;cursor:pointer;">Roll Dice</button>
      </div>
      <div id="tw-loc-result" style="min-height:20px;font-size:0.88rem;color:#fde047;font-weight:700;text-align:center;"></div>
    </div>
  `;

  const bodyHtml =
    target.kind === 'chest'
      ? renderSlotBody()
      : target.kind === 'bar'
        ? renderBarBody()
        : target.kind === 'store'
          ? renderStoreBody()
          : renderIslandBody();

  const bannerUrl =
    target.kind === 'island'
      ? '/assets/landmarks/harbor_lighthouse.jpg'
      : '/assets/landmarks/sea_merchant_shrine.jpg';

  overlay.innerHTML = `
    <div style="width:min(540px,95vw);max-height:90vh;overflow-y:auto;background:#0b172a;border:2px solid ${meta.accent};border-radius:20px;padding:24px;text-align:center;box-shadow:0 24px 64px rgba(0,0,0,0.72);">
      <div style="margin:-24px -24px 16px -24px;height:140px;border-radius:18px 18px 0 0;overflow:hidden;border-bottom:2px solid ${meta.accent};position:relative;">
        <img src="${bannerUrl}" alt="${escapeHtml(target.name)}" style="width:100%;height:100%;object-fit:cover;display:block;" />
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <span style="font-size:0.76rem;letter-spacing:0.1em;color:${meta.accent};font-weight:900;">${meta.badge}</span>
        <span id="tw-loc-balance" style="font-size:0.85rem;font-weight:900;color:#fde047;background:rgba(250,204,21,0.14);padding:4px 10px;border-radius:999px;">🪙 ${callbacks.getDoubloons()}</span>
      </div>
      <h2 style="margin:4px 0 6px;font-size:1.5rem;">${escapeHtml(target.name)}</h2>
      <p style="margin:0 0 18px;font-size:0.88rem;color:#cbd5e1;">${meta.subtitle}</p>
      ${bodyHtml}
      <button id="tw-loc-close" type="button" style="width:100%;padding:11px 16px;border-radius:10px;border:1px solid #475569;background:rgba(30,41,59,0.85);color:#f8fafc;font-weight:800;cursor:pointer;">⚓ Leave & Return to Map</button>
    </div>
  `;

  container.appendChild(overlay);

  const balanceEl = overlay.querySelector('#tw-loc-balance') as HTMLElement;
  const resultEl = overlay.querySelector('#tw-loc-result') as HTMLElement | null;
  const refreshBalance = () => {
    balanceEl.textContent = `🪙 ${callbacks.getDoubloons()}`;
  };

  // Chest Slot Machine logic
  let freeSpinUsed = false;
  const symbols = ['💎', '🪙', '👑', '⚓', '🔥', '🦜'];
  const spinSlots = (cost: number, btn: HTMLButtonElement) => {
    if (cost === 0 && freeSpinUsed) {
      if (resultEl) resultEl.textContent = 'Free chest spin already claimed! Try High-Stakes Spin or return to sea.';
      return;
    }
    if (cost > 0 && callbacks.getDoubloons() < cost) {
      if (resultEl) resultEl.textContent = `Need ${cost}🪙 to spin!`;
      return;
    }
    if (cost === 0) freeSpinUsed = true;
    if (cost > 0) callbacks.onDeltaDoubloons(-cost, 'Slot Spin');

    btn.disabled = true;
    const reels = overlay.querySelectorAll<HTMLElement>('.tw-reel');
    let ticks = 0;
    spinTimer = window.setInterval(() => {
      reels.forEach((r) => {
        r.textContent = symbols[Math.floor(Math.random() * symbols.length)];
      });
      ticks++;
      if (ticks >= 10) {
        if (spinTimer !== null) {
          window.clearInterval(spinTimer);
          spinTimer = null;
        }
        const picks = Array.from(reels).map(() => symbols[Math.floor(Math.random() * symbols.length)]);
        reels.forEach((r, i) => {
          r.textContent = picks[i];
        });
        const unique = new Set(picks).size;
        let payout = 15;
        let msg = '✨ Small Chest Find: +15🪙!';
        if (unique === 1) {
          payout = cost > 0 ? 250 : 150;
          msg = `🎉 JACKPOT 3-MATCH! +${payout}🪙!`;
        } else if (unique === 2) {
          payout = cost > 0 ? 90 : 50;
          msg = `🪙 2-OF-A-KIND MATCH! +${payout}🪙!`;
        }
        callbacks.onDeltaDoubloons(payout, `${target.name} Slot Match`);
        if (resultEl) resultEl.textContent = msg;
        refreshBalance();
        btn.disabled = false;
      }
    }, 60);
  };

  const freeBtn = overlay.querySelector<HTMLButtonElement>('#tw-slot-free');
  const highBtn = overlay.querySelector<HTMLButtonElement>('#tw-slot-high');
  if (freeBtn) freeBtn.addEventListener('click', () => spinSlots(0, freeBtn));
  if (highBtn) highBtn.addEventListener('click', () => spinSlots(25, highBtn));

  // Menu Buy logic (Bar & Store)
  overlay.querySelectorAll<HTMLButtonElement>('.tw-menu-buy').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cost = Number(btn.dataset.cost || 0);
      const itemId = btn.dataset.item || '';
      const name = btn.dataset.name || 'Item';
      if (callbacks.getDoubloons() < cost) {
        if (resultEl) resultEl.textContent = `Not enough Doubloons for ${name}!`;
        return;
      }
      callbacks.onDeltaDoubloons(-cost, `Bought ${name}`);
      if (itemId === 'brew') {
        callbacks.onDeltaDoubloons(45, 'Two-Words Secret Brew Bonus');
        if (resultEl) resultEl.textContent = `✨ Enjoyed ${name}! Inspired +45🪙!`;
      } else if (itemId === 'crate') {
        const rebate = [10, 30, 60, 90][Math.floor(Math.random() * 4)];
        callbacks.onDeltaDoubloons(rebate, 'Mystery Crate');
        if (resultEl) resultEl.textContent = `🎁 Opened ${name} — found +${rebate}🪙 inside!`;
      } else {
        callbacks.onHealOrBuff?.(`☕ Equipped ${name}!`);
        if (resultEl) resultEl.textContent = `✅ Purchased ${name}!`;
      }
      refreshBalance();
    });
  });

  // Dice Gamble (Bar & Island)
  const diceBtn = overlay.querySelector<HTMLButtonElement>('#tw-dice-roll');
  if (diceBtn) {
    diceBtn.addEventListener('click', () => {
      if (callbacks.getDoubloons() < 20) {
        if (resultEl) resultEl.textContent = 'Need 20🪙 to roll the dice!';
        return;
      }
      callbacks.onDeltaDoubloons(-20, 'Tavern Dice Bet');
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const sum = d1 + d2;
      if (sum >= 7) {
        callbacks.onDeltaDoubloons(45, 'Tavern Dice Win');
        if (resultEl) resultEl.textContent = `🎲 Rolled ${d1} + ${d2} = ${sum}! YOU WIN +45🪙!`;
      } else {
        if (resultEl) resultEl.textContent = `🎲 Rolled ${d1} + ${d2} = ${sum} (needed 7+). Try again!`;
      }
      refreshBalance();
    });
  }

  // Store Prize Wheel
  let wheelUsed = false;
  const wheelBtn = overlay.querySelector<HTMLButtonElement>('#tw-wheel-spin');
  if (wheelBtn) {
    wheelBtn.addEventListener('click', () => {
      if (wheelUsed) {
        if (resultEl) resultEl.textContent = 'Prize wheel already spun at this store!';
        return;
      }
      wheelUsed = true;
      const prize = [20, 35, 50, 75, 100][Math.floor(Math.random() * 5)];
      callbacks.onDeltaDoubloons(prize, `${target.name} Prize Wheel`);
      if (resultEl) resultEl.textContent = `🎡 Prize Wheel landed on +${prize}🪙!`;
      refreshBalance();
    });
  }

  // Island Shore Spots & Dojo Training
  overlay.querySelectorAll<HTMLButtonElement>('.tw-island-spot').forEach((spotBtn) => {
    let claimed = false;
    spotBtn.addEventListener('click', () => {
      const spotName = spotBtn.dataset.spot || 'Island Spot';
      if (claimed) {
        if (resultEl) resultEl.textContent = `${spotName} already searched!`;
        return;
      }
      claimed = true;
      const reward = Number(spotBtn.dataset.reward || 30);
      callbacks.onDeltaDoubloons(reward, `${target.name}: ${spotName}`);
      spotBtn.style.opacity = '0.55';
      spotBtn.textContent = `✅ ${spotName} (+${reward}🪙)`;
      if (resultEl) resultEl.textContent = `🪙 Found +${reward} Doubloons at ${spotName}!`;
      refreshBalance();
    });
  });

  let trained = false;
  const trainBtn = overlay.querySelector<HTMLButtonElement>('#tw-island-train');
  if (trainBtn) {
    trainBtn.addEventListener('click', () => {
      if (trained) {
        if (resultEl) resultEl.textContent = '⚡ Esper Dojo blessing already active!';
        return;
      }
      trained = true;
      callbacks.onHealOrBuff?.('⚡ Tetsuo Esper Speed Boost!');
      if (resultEl) resultEl.textContent = '⚡ Trained at Tetsuo’s Dojo! +15% Speed Boost!';
    });
  }

  // Island Ruins Explore
  let explored = false;
  const exploreBtn = overlay.querySelector<HTMLButtonElement>('#tw-island-explore');
  if (exploreBtn) {
    exploreBtn.addEventListener('click', () => {
      if (explored) {
        if (resultEl) resultEl.textContent = 'You already searched these ruins — try the Tavern Dice!';
        return;
      }
      explored = true;
      const found = target.rewardDoubloons || 40;
      callbacks.onDeltaDoubloons(found, `Explored ${target.name}`);
      if (resultEl) resultEl.textContent = `🧭 Discovered buried treasure in the ruins: +${found}🪙!`;
      refreshBalance();
    });
  }

  let spinTimer: number | null = null;
  const close = () => {
    if (spinTimer !== null) {
      window.clearInterval(spinTimer);
      spinTimer = null;
    }
    overlay.remove();
    callbacks.onClose?.();
  };
  overlay.querySelector('#tw-loc-close')?.addEventListener('click', close);
}
