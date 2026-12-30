import { escapeHtml } from './htmlUtils';

export interface EncounterTarget {
  id: string;
  name: string;
  rewardDoubloons: number;
}

export function openEncounterModal(
  container: HTMLElement,
  target: EncounterTarget,
  onResult: (caught: boolean, rewardDoubloons: number) => void
): void {
  const existing = document.getElementById('tw-encounter-modal');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'tw-encounter-modal';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(6,10,20,0.78);backdrop-filter:blur(8px);font-family:Segoe UI,system-ui,sans-serif;color:#f8fafc;';

  overlay.innerHTML = `
    <div style="width:min(360px,90vw);background:#0f172a;border:2px solid #38bdf8;border-radius:18px;padding:22px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
      <div style="font-size:0.8rem;letter-spacing:0.12em;color:#fbbf24;font-weight:900;text-transform:uppercase;">★ Wild Encounter ★</div>
      <h2 style="margin:6px 0 14px;font-size:1.35rem;text-shadow:2px 2px 0 #121826;">${escapeHtml(target.name)}</h2>
      <div style="position:relative;width:140px;height:140px;margin:0 auto 18px;display:flex;align-items:center;justify-content:center;">
        <div id="tw-enc-ring" style="position:absolute;inset:0;border-radius:50%;border:4px solid #fbbf24;box-shadow:0 0 18px rgba(251,191,36,0.6);transition:transform 0.05s linear;"></div>
        <div style="width:68px;height:68px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fde047,#f97316);border:3px solid #121826;display:flex;align-items:center;justify-content:center;font-size:1.8rem;">✨</div>
      </div>
      <div id="tw-enc-msg" style="font-size:0.9rem;color:#cbd5e1;margin-bottom:14px;">Tap <b>Throw</b> when the gold ring shrinks!</div>
      <div style="display:flex;gap:10px;justify-content:center;">
        <button id="tw-enc-throw" style="flex:1;padding:10px 14px;border-radius:10px;border:none;background:linear-gradient(135deg,#fbbf24,#f97316);color:#0f172a;font-weight:800;cursor:pointer;">Throw!</button>
        <button id="tw-enc-flee" style="padding:10px 14px;border-radius:10px;border:1px solid #475569;background:transparent;color:#cbd5e1;font-weight:700;cursor:pointer;">Flee</button>
      </div>
    </div>
  `;

  container.appendChild(overlay);

  const ringEl = overlay.querySelector('#tw-enc-ring') as HTMLElement;
  const msgEl = overlay.querySelector('#tw-enc-msg') as HTMLElement;
  const throwBtn = overlay.querySelector('#tw-enc-throw') as HTMLButtonElement;
  const fleeBtn = overlay.querySelector('#tw-enc-flee') as HTMLButtonElement;

  let scale = 1.0;
  let rafId = 0;
  let done = false;

  const tick = () => {
    if (done) return;
    scale -= 0.015;
    if (scale < 0.25) scale = 1.0;
    ringEl.style.transform = `scale(${scale.toFixed(3)})`;
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  const cleanup = () => {
    done = true;
    cancelAnimationFrame(rafId);
    overlay.remove();
  };

  throwBtn.addEventListener('click', () => {
    if (done) return;
    const caught = scale <= 0.68;
    msgEl.innerHTML = caught
      ? `<span style="color:#34d399;font-weight:900;">BODIES COLLECTED! ${escapeHtml(target.name)} (+${target.rewardDoubloons} Doubloons)</span>`
      : `<span style="color:#f43f5e;font-weight:800;">Oh no! It broke free — aim for the smaller ring!</span>`;
    done = true;
    cancelAnimationFrame(rafId);
    setTimeout(() => {
      cleanup();
      onResult(caught, caught ? target.rewardDoubloons : 0);
    }, 650);
  });

  fleeBtn.addEventListener('click', () => {
    cleanup();
    onResult(false, 0);
  });
}
