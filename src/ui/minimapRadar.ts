import type { World3DCoordinates } from '../../types/gameEntities';

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'peer' | 'node' | 'item';
}

export interface MinimapRadarController {
  update: (playerWorld: World3DCoordinates, heading: number, blips: RadarBlip[]) => void;
  destroy: () => void;
}

/**
 * Lightweight 120x120px canvas minimap radar for nearby peers, beacons/harbors, and loot.
 */
export function mountMinimapRadar(container: HTMLElement): MinimapRadarController {
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 120;
  canvas.id = 'tw-minimap-radar';
  canvas.style.cssText = [
    'position:fixed',
    'top:96px',
    'right:18px',
    'width:120px',
    'height:120px',
    'border-radius:50%',
    'background:rgba(9,17,30,0.82)',
    'border:1.5px solid rgba(56,189,248,0.45)',
    'box-shadow:0 8px 20px rgba(0,0,0,0.45)',
    'pointer-events:none',
    'z-index:20',
  ].join(';');
  container.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  const rangeMeters = 100;

  return {
    update(playerWorld, heading, blips) {
      if (!ctx) return;
      const cx = 60;
      const cy = 60;
      const radius = 56;
      ctx.clearRect(0, 0, 120, 120);

      // Range ring
      ctx.strokeStyle = 'rgba(56,189,248,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.5, 0, Math.PI * 2);
      ctx.stroke();

      // Blips
      for (const b of blips) {
        const dx = b.x - playerWorld.x;
        const dz = b.z - playerWorld.z;
        const dist = Math.hypot(dx, dz);
        if (dist > rangeMeters) continue;
        const px = cx + (dx / rangeMeters) * radius;
        const py = cy + (dz / rangeMeters) * radius;
        ctx.fillStyle = b.kind === 'peer' ? '#38bdf8' : b.kind === 'node' ? '#f43f5e' : '#facc15';
        ctx.beginPath();
        ctx.arc(px, py, b.kind === 'item' ? 2.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player heading arrow
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-heading);
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
    destroy() {
      canvas.remove();
    },
  };
}
