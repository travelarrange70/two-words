export interface ControlsLegendController {
  toggle: () => boolean;
  destroy: () => void;
}

const CONTROLS_LIST: Array<[string, string]> = [
  ['W A S D / Arrows', 'Steer ship or walk on foot'],
  ['Z / X', 'Strafe Left / Right (lateral thrust)'],
  ['Q / C / PgDn', 'Dive Underwater (to submerged city)'],
  ['U / PgUp', 'Ascend Underwater'],
  ['I', 'Toggle Dive / Surface (Submersible Mode)'],
  ['E', 'Interact / Encounter nearby target'],
  ['O / K', 'Pitch Nose Up / Down (dive angle)'],
  ['J / L', 'Roll Left / Right (bank & barrel roll)'],
  ['Space', 'Wind Dash (ship) / Jump Roll (on foot)'],
  ['F', 'Fire Cannon'],
  ['G', 'Disembark / Board pirate ship'],
  ['V', 'Cycle View (3D / Sea Chart / FPS / 2D / Street / AR)'],
  ['T', 'Shift Time of Day & Ocean Lighting'],
  ['M', 'Toggle Sea Shanty Ambient Audio'],
  ['H', 'Show / Hide this Controls Legend'],
];

/**
 * Lightweight, toggleable keyboard controls legend overlay (H key).
 */
export function mountControlsLegend(container: HTMLElement): ControlsLegendController {
  const el = document.createElement('div');
  el.id = 'tw-controls-legend';
  el.style.cssText = [
    'position:fixed',
    'top:50%',
    'left:50%',
    'transform:translate(-50%,-50%)',
    'width:340px',
    'max-width:90vw',
    'background:rgba(9,17,30,0.94)',
    'border:1.5px solid rgba(56,189,248,0.5)',
    'border-radius:14px',
    'padding:16px 18px',
    'color:#f8fafc',
    'font-family:Segoe UI,system-ui,sans-serif',
    'box-shadow:0 16px 40px rgba(0,0,0,0.6)',
    'z-index:40',
    'display:none',
    'transition:opacity 180ms ease-out',
  ].join(';');

  const rows = CONTROLS_LIST.map(
    ([key, desc]) =>
      `<div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);font-size:0.78rem;">
        <kbd style="background:rgba(30,41,59,0.9);border:1px solid rgba(148,163,184,0.35);border-radius:5px;padding:1px 6px;color:#fde68a;font-weight:700;white-space:nowrap;">${key}</kbd>
        <span style="color:#cbd5e1;text-align:right;">${desc}</span>
      </div>`
  ).join('');

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <span style="font-weight:800;font-size:0.95rem;color:#38bdf8;">⌨️ Controls</span>
      <button type="button" id="tw-controls-close" style="background:transparent;border:none;color:#94a3b8;font-size:1rem;cursor:pointer;">✕</button>
    </div>
    <div>${rows}</div>
  `;
  container.appendChild(el);

  let visible = false;
  const toggle = () => {
    visible = !visible;
    el.style.display = visible ? 'block' : 'none';
    return visible;
  };

  el.querySelector('#tw-controls-close')?.addEventListener('click', toggle);

  return {
    toggle,
    destroy() {
      el.remove();
    },
  };
}
