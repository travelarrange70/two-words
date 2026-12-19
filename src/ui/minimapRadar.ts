import type { World3DCoordinates } from '../../types/gameEntities';
import type { ControlMode } from '../engine/playerController';

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'peer' | 'node' | 'store' | 'chest';
  label?: string;
}

export interface MinimapRadarController {
  update: (playerWorld: World3DCoordinates, heading: number, blips: RadarBlip[], mode?: ControlMode) => void;
  destroy: () => void;
}

/**
 * Always-visible 152x152px tactical radar minimap with compass ticks,
 * boat/foot mode badge, and distinct markers for islands, stores, chests, and peers.
 */
export function mountMinimapRadar(container: HTMLElement): MinimapRadarController {
  const wrapper = document.createElement('div');
  wrapper.id = 'tw-minimap-wrapper';
  wrapper.style.cssText = [
    'position:fixed',
    'bottom:16px',
    'right:18px',
    'display:flex',
    'flex-direction:column',
    'align-items:center',
    'gap:6px',
    'pointer-events:none',
    'z-index:18',
  ].join(';');

  const canvas = document.createElement('canvas');
  canvas.width = 152;
  canvas.height = 152;
  canvas.id = 'tw-minimap-radar';
  canvas.style.cssText = [
    'width:152px',
    'height:152px',
    'border-radius:50%',
    'background:radial-gradient(circle at center, rgba(15,30,52,0.9), rgba(6,13,24,0.94))',
    'border:2px solid rgba(56,189,248,0.55)',
    'box-shadow:0 8px 24px rgba(0,0,0,0.5)',
  ].join(';');

  const legend = document.createElement('div');
  legend.id = 'tw-minimap-legend';
  legend.style.cssText = [
    'background:rgba(9,17,30,0.88)',
    'border:1px solid rgba(56,189,248,0.35)',
    'border-radius:999px',
    'padding:3px 9px',
    'color:#cbd5e1',
    'font:700 10px system-ui,sans-serif',
    'white-space:nowrap',
  ].join(';');
  legend.textContent = '⛵ BOAT · 🏝️ Island · 🏪 Store · 🧰 Chest';

  wrapper.append(canvas, legend);
  container.appendChild(wrapper);

  const ctx = canvas.getContext('2d');
  const rangeMeters = 100;

  return {
    update(playerWorld, heading, blips, mode = 'ship') {
      if (!ctx) return;
      const size = 152;
      const cx = size / 2;
      const cy = size / 2;
      const radius = 68;
      ctx.clearRect(0, 0, size, size);

      legend.textContent = `${mode === 'foot' ? '🚶 FOOT' : '⛵ BOAT'} · 🏝️ Island · 🏪 Store · 🧰 Chest`;

      // Concentric range rings & crosshairs
      ctx.strokeStyle = 'rgba(56,189,248,0.2)';
      ctx.lineWidth = 1;
      for (const frac of [0.35, 0.7]) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * frac, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - radius, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.stroke();

      // Compass N/E/S/W labels
      ctx.fillStyle = 'rgba(148,163,184,0.85)';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', cx, 10);
      ctx.fillText('S', cx, size - 10);
      ctx.fillText('W', 10, cy);
      ctx.fillText('E', size - 10, cy);

      // Blips
      for (const b of blips) {
        const dx = b.x - playerWorld.x;
        const dz = b.z - playerWorld.z;
        const dist = Math.hypot(dx, dz);
        if (dist > rangeMeters) continue;
        const px = cx + (dx / rangeMeters) * radius;
        const py = cy + (dz / rangeMeters) * radius;

        if (b.kind === 'node') {
          // Island / Harbor: coral diamond
          ctx.fillStyle = '#fb7185';
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-4, -4, 8, 8);
          ctx.restore();
        } else if (b.kind === 'store') {
          // Store / Bar / Starbucks: emerald square
          ctx.fillStyle = '#34d399';
          ctx.fillRect(px - 4, py - 4, 8, 8);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.strokeRect(px - 4, py - 4, 8, 8);
        } else if (b.kind === 'chest') {
          // Treasure Chest / Loot: gold dot
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(px, py, 3.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Peer: cyan dot
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Player heading arrow (center)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-heading);
      ctx.fillStyle = mode === 'foot' ? '#fde047' : '#34d399';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5.5, 6);
      ctx.lineTo(-5.5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    },
    destroy() {
      wrapper.remove();
    },
  };
}
