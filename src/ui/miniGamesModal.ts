import { escapeHtml } from './htmlUtils';

export interface MiniGamesController {
  open(initialTab?: 'slots' | 'chests' | 'dice'): void;
  grantFreeSpin(count?: number): void;
  destroy(): void;
}

const SLOT_SYMBOLS = ['🪙', '⚓', '🧭', '🦜', '💎', '🏴‍☠️'] as const;

export function mountMiniGamesController(
  root: HTMLElement,
  callbacks: {
    getDoubloons: () => number;
    onDeltaDoubloons: (delta: number, reason: string) => void;
    getTwoWords: () => string;
  }
): MiniGamesController {
  let freeSpins = 1;
  let activeTab: 'slots' | 'chests' | 'dice' = 'slots';
  let betAmount = 10;
  let chestPicked = false;
  let hiddenSpawnTimer: number | null = null;

  // Floating hidden-in-plain-sight bonus trigger
  const hiddenBtn = document.createElement('button');
  hiddenBtn.type = 'button';
  hiddenBtn.id = 'hidden-minigame-spot';
  hiddenBtn.title = 'Hidden Pirate Mini-Game!';
  hiddenBtn.style.cssText = [
    'position:fixed',
    'z-index:1150',
    'padding:6px 10px',
    'border-radius:999px',
    'border:1px solid rgba(250,204,21,0.65)',
    'background:rgba(15,23,42,0.88)',
    'color:#fde047',
    'font-size:12px',
    'font-weight:700',
    'cursor:pointer',
    'box-shadow:0 4px 16px rgba(250,204,21,0.28)',
    'transition:transform 0.2s ease, opacity 0.2s ease',
  ].join(';');

  function placeHiddenTrigger(): void {
    const spots = [
      { top: '76px', right: '18px', left: 'auto', bottom: 'auto', label: '🍾 Hidden Stash' },
      { top: '48%', right: '14px', left: 'auto', bottom: 'auto', label: '🎰 Lucky Bottle' },
      { bottom: '18px', right: '18px', left: 'auto', bottom2: '18px', label: '🧰 Secret Chest' },
      { top: '120px', left: '16px', right: 'auto', bottom: 'auto', label: '🎲 Alley Dice' },
    ];
    const pick = spots[Math.floor(Math.random() * spots.length)];
    hiddenBtn.style.top = pick.top ?? 'auto';
    hiddenBtn.style.right = pick.right ?? 'auto';
    hiddenBtn.style.bottom = pick.bottom ?? 'auto';
    hiddenBtn.style.left = pick.left ?? 'auto';
    hiddenBtn.textContent = pick.label;
    hiddenBtn.style.display = 'inline-flex';
  }

  hiddenBtn.addEventListener('click', () => {
    freeSpins += 1;
    chestPicked = false;
    const tabs: Array<'slots' | 'chests' | 'dice'> = ['slots', 'chests', 'dice'];
    open(tabs[Math.floor(Math.random() * tabs.length)]);
    hiddenBtn.style.display = 'none';
  });

  root.appendChild(hiddenBtn);
  placeHiddenTrigger();
  hiddenSpawnTimer = window.setInterval(() => {
    if (hiddenBtn.style.display === 'none') {
      placeHiddenTrigger();
    }
  }, 28000);

  // Modal overlay
  const overlay = document.createElement('div');
  overlay.id = 'pirate-minigames-modal';
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:2000',
    'display:none',
    'align-items:center',
    'justify-content:center',
    'background:rgba(2,6,23,0.72)',
    'backdrop-filter:blur(6px)',
    'padding:16px',
  ].join(';');

  const card = document.createElement('div');
  card.style.cssText = [
    'width:360px',
    'max-width:100%',
    'background:rgba(15,23,42,0.96)',
    'border:1px solid rgba(250,204,21,0.4)',
    'border-radius:16px',
    'color:#f8fafc',
    'font-family:system-ui,-apple-system,sans-serif',
    'padding:14px',
    'box-shadow:0 16px 40px rgba(0,0,0,0.6)',
  ].join(';');
  overlay.appendChild(card);
  root.appendChild(overlay);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.style.display = 'none';
  });

  function render(): void {
    const doubloons = callbacks.getDoubloons();
    const twoWords = callbacks.getTwoWords();
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <div style="font-weight:800;font-size:15px;color:#fde047;">🎰 Pirate Bonus Games</div>
          <div style="font-size:11px;color:#94a3b8;">🧭 ${escapeHtml(twoWords)} · 🪙 ${doubloons} · 🎟️ ${freeSpins} Free Spins</div>
        </div>
        <button id="mg-close" type="button" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">✕</button>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:12px;">
        <button data-tab="slots" type="button" style="flex:1;padding:6px;border-radius:8px;border:1px solid ${activeTab === 'slots' ? '#fde047' : 'rgba(148,163,184,0.25)'};background:${activeTab === 'slots' ? 'rgba(250,204,21,0.18)' : 'rgba(30,41,59,0.7)'};color:#f8fafc;font-size:12px;font-weight:600;cursor:pointer;">🎰 Slots</button>
        <button data-tab="chests" type="button" style="flex:1;padding:6px;border-radius:8px;border:1px solid ${activeTab === 'chests' ? '#fde047' : 'rgba(148,163,184,0.25)'};background:${activeTab === 'chests' ? 'rgba(250,204,21,0.18)' : 'rgba(30,41,59,0.7)'};color:#f8fafc;font-size:12px;font-weight:600;cursor:pointer;">🧰 Chests</button>
        <button data-tab="dice" type="button" style="flex:1;padding:6px;border-radius:8px;border:1px solid ${activeTab === 'dice' ? '#fde047' : 'rgba(148,163,184,0.25)'};background:${activeTab === 'dice' ? 'rgba(250,204,21,0.18)' : 'rgba(30,41,59,0.7)'};color:#f8fafc;font-size:12px;font-weight:600;cursor:pointer;">🎲 Dice</button>
      </div>
      <div id="mg-body"></div>
    `;

    card.querySelector('#mg-close')?.addEventListener('click', () => {
      overlay.style.display = 'none';
    });
    card.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = (btn as HTMLElement).dataset.tab as 'slots' | 'chests' | 'dice';
        render();
      });
    });

    const body = card.querySelector('#mg-body') as HTMLElement;
    if (activeTab === 'slots') renderSlots(body);
    else if (activeTab === 'chests') renderChests(body);
    else renderDice(body);
  }

  function renderSlots(body: HTMLElement): void {
    body.innerHTML = `
      <div style="display:flex;justify-content:center;gap:10px;padding:14px;background:rgba(2,6,23,0.65);border-radius:12px;border:1px solid rgba(250,204,21,0.25);margin-bottom:10px;font-size:30px;">
        <span id="reel-0">🏴‍☠️</span>
        <span id="reel-1">🧭</span>
        <span id="reel-2">💎</span>
      </div>
      <div id="slots-msg" style="text-align:center;font-size:12px;color:#cbd5e1;min-height:18px;margin-bottom:10px;">Match 2 (2x) or 3 (8x–15x)!</div>
      <div style="display:flex;gap:6px;margin-bottom:8px;">
        ${[5, 10, 25]
          .map(
            (amt) =>
              `<button data-bet="${amt}" type="button" style="flex:1;padding:5px;border-radius:6px;border:1px solid ${betAmount === amt ? '#38bdf8' : 'rgba(148,163,184,0.25)'};background:${betAmount === amt ? 'rgba(56,189,248,0.2)' : 'rgba(30,41,59,0.6)'};color:#e2e8f0;font-size:11px;cursor:pointer;">Bet ${amt}🪙</button>`
          )
          .join('')}
      </div>
      <button id="slots-spin-btn" type="button" style="width:100%;padding:9px;border-radius:10px;border:none;background:linear-gradient(135deg,#eab308,#f59e0b);color:#0f172a;font-weight:800;font-size:13px;cursor:pointer;">
        ${freeSpins > 0 ? `🎟️ FREE SPIN (${freeSpins} left)` : `🎰 SPIN (${betAmount}🪙)`}
      </button>
    `;

    body.querySelectorAll('[data-bet]').forEach((b) => {
      b.addEventListener('click', () => {
        betAmount = Number((b as HTMLElement).dataset.bet);
        render();
      });
    });

    body.querySelector('#slots-spin-btn')?.addEventListener('click', () => {
      const usingFree = freeSpins > 0;
      if (!usingFree && callbacks.getDoubloons() < betAmount) {
        (body.querySelector('#slots-msg') as HTMLElement).textContent = 'Not enough Doubloons!';
        return;
      }
      if (usingFree) {
        freeSpins -= 1;
      } else {
        callbacks.onDeltaDoubloons(-betAmount, 'Pirate Slots Bet');
      }

      const r0 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
      const r1 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
      const r2 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
      (body.querySelector('#reel-0') as HTMLElement).textContent = r0;
      (body.querySelector('#reel-1') as HTMLElement).textContent = r1;
      (body.querySelector('#reel-2') as HTMLElement).textContent = r2;

      const msgEl = body.querySelector('#slots-msg') as HTMLElement;
      let win = 0;
      if (r0 === r1 && r1 === r2) {
        win = r0 === '🏴‍☠️' || r0 === '💎' ? betAmount * 15 : betAmount * 8;
        msgEl.textContent = `🎉 JACKPOT! +${win} Doubloons!`;
        msgEl.style.color = '#fde047';
      } else if (r0 === r1 || r1 === r2 || r0 === r2) {
        win = betAmount * 2;
        msgEl.textContent = `✨ Pair! +${win} Doubloons!`;
        msgEl.style.color = '#7dd3fc';
      } else {
        msgEl.textContent = '💨 Sea breeze! Try again.';
        msgEl.style.color = '#94a3b8';
      }

      if (win > 0) callbacks.onDeltaDoubloons(win, 'Pirate Slots Win');
      const spinBtn = body.querySelector('#slots-spin-btn') as HTMLButtonElement;
      spinBtn.textContent = freeSpins > 0 ? `🎟️ FREE SPIN (${freeSpins} left)` : `🎰 SPIN (${betAmount}🪙)`;
    });
  }

  function renderChests(body: HTMLElement): void {
    body.innerHTML = `
      <div style="text-align:center;font-size:12px;color:#cbd5e1;margin-bottom:10px;">
        ${chestPicked ? 'Chest opened! Find another hidden bottle for a fresh set.' : 'Pick a hidden chest for an instant prize!'}
      </div>
      <div style="display:flex;gap:10px;justify-content:center;">
        ${[0, 1, 2]
          .map(
            (i) =>
              `<button data-chest="${i}" ${chestPicked ? 'disabled' : ''} type="button" style="flex:1;padding:16px 8px;border-radius:12px;border:1px solid rgba(250,204,21,0.4);background:rgba(30,41,59,0.8);font-size:26px;cursor:pointer;">🧰</button>`
          )
          .join('')}
      </div>
      <div id="chest-msg" style="text-align:center;font-size:12px;color:#fde047;margin-top:10px;min-height:18px;"></div>
    `;

    body.querySelectorAll('[data-chest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (chestPicked) return;
        chestPicked = true;
        const prize = [12, 20, 35, 50][Math.floor(Math.random() * 4)];
        callbacks.onDeltaDoubloons(prize, 'Hidden Chest Bonus');
        freeSpins += 1;
        const msg = body.querySelector('#chest-msg') as HTMLElement;
        msg.textContent = `🎉 Found +${prize} Doubloons & +1 Free Spin!`;
      });
    });
  }

  function renderDice(body: HTMLElement): void {
    body.innerHTML = `
      <div style="text-align:center;font-size:12px;color:#cbd5e1;margin-bottom:10px;">
        Bet ${betAmount}🪙 — Guess High (4–6) or Low (1–3) for 2x!
      </div>
      <div id="dice-result" style="text-align:center;font-size:32px;margin-bottom:10px;">🎲</div>
      <div style="display:flex;gap:8px;">
        <button id="dice-low" type="button" style="flex:1;padding:8px;border-radius:8px;border:1px solid rgba(56,189,248,0.45);background:rgba(14,165,233,0.22);color:#e0f2fe;font-weight:700;cursor:pointer;">⬇️ Low (1–3)</button>
        <button id="dice-high" type="button" style="flex:1;padding:8px;border-radius:8px;border:1px solid rgba(250,204,21,0.45);background:rgba(234,179,8,0.22);color:#fef08a;font-weight:700;cursor:pointer;">⬆️ High (4–6)</button>
      </div>
      <div id="dice-msg" style="text-align:center;font-size:12px;margin-top:8px;min-height:18px;"></div>
    `;

    const roll = (pickHigh: boolean) => {
      if (callbacks.getDoubloons() < betAmount) {
        (body.querySelector('#dice-msg') as HTMLElement).textContent = 'Not enough Doubloons!';
        return;
      }
      callbacks.onDeltaDoubloons(-betAmount, 'Dice Duel Bet');
      const val = 1 + Math.floor(Math.random() * 6);
      const won = pickHigh ? val >= 4 : val <= 3;
      (body.querySelector('#dice-result') as HTMLElement).textContent = `🎲 ${val}`;
      const msg = body.querySelector('#dice-msg') as HTMLElement;
      if (won) {
        const payout = betAmount * 2;
        callbacks.onDeltaDoubloons(payout, 'Dice Duel Win');
        msg.textContent = `🏆 Won +${payout} Doubloons!`;
        msg.style.color = '#fde047';
      } else {
        msg.textContent = '💀 Quartermaster takes it!';
        msg.style.color = '#94a3b8';
      }
    };

    body.querySelector('#dice-low')?.addEventListener('click', () => roll(false));
    body.querySelector('#dice-high')?.addEventListener('click', () => roll(true));
  }

  function open(tab: 'slots' | 'chests' | 'dice' = 'slots'): void {
    activeTab = tab;
    overlay.style.display = 'flex';
    render();
  }

  return {
    open,
    grantFreeSpin(count = 1) {
      freeSpins += count;
    },
    destroy() {
      if (hiddenSpawnTimer !== null) window.clearInterval(hiddenSpawnTimer);
      hiddenBtn.remove();
      overlay.remove();
    },
  };
}
