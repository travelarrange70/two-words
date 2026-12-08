/**
 * svgAssets.js - Reusable 2D Pirate & Self-Betterment SVG Asset Registry
 * Cohesive nautical palette, top-left warm lighting, crisp 64x64 viewBox.
 */

export const PIRATE_SVG_ASSETS = {
  captainBarnaby: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="34" r="26" fill="#0F4C5C"/>
      <path d="M10 26 Q32 8 54 26 L48 30 Q32 22 16 30 Z" fill="#1B3B4B" stroke="#E09F3E" stroke-width="2"/>
      <circle cx="32" cy="18" r="3.5" fill="#F4C95D"/>
      <circle cx="32" cy="34" r="11" fill="#F6BD8C"/>
      <path d="M21 36 Q32 52 43 36 Q40 46 32 47 Q24 46 21 36 Z" fill="#FFF3E0"/>
      <circle cx="28" cy="32" r="1.8" fill="#1B3B4B"/>
      <circle cx="36" cy="32" r="1.8" fill="#1B3B4B"/>
      <path d="M22 45 L32 53 L42 45 L38 56 L26 56 Z" fill="#E65F5C"/>
    </svg>`,

  sunlitDoubloon: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
      <polygon points="22,8 42,8 56,22 56,42 42,56 22,56 8,42 8,22" fill="#E09F3E" stroke="#8C5A1E" stroke-width="2.5"/>
      <polygon points="24,13 40,13 51,24 51,40 40,51 24,51 13,40 13,24" fill="#F4C95D"/>
      <polygon points="32,16 36,28 48,32 36,36 32,48 28,36 16,32 28,28" fill="#FFF8E7"/>
      <circle cx="32" cy="32" r="3.5" fill="#E65F5C"/>
      <path d="M17 20 L23 14" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,

  portSerenity: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="36" r="24" fill="#1D8A99"/>
      <path d="M12 40 Q32 54 52 40 Q46 56 32 58 Q18 56 12 40 Z" fill="#F4D58D"/>
      <polygon points="27,42 37,42 35,20 29,20" fill="#FFF3E0" stroke="#1B3B4B" stroke-width="1.5"/>
      <rect x="28" y="28" width="8" height="4" fill="#E65F5C"/>
      <rect x="28" y="15" width="8" height="5" fill="#F4C95D" stroke="#1B3B4B" stroke-width="1.5"/>
      <polygon points="26,15 38,15 32,9" fill="#1B3B4B"/>
      <polygon points="36,17 56,12 56,22" fill="#F4C95D" opacity="0.45"/>
    </svg>`,

  stormSunSails: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="30" y="8" width="4" height="48" rx="2" fill="#6D4C3D"/>
      <rect x="14" y="14" width="36" height="3.5" rx="1.5" fill="#8C5A3C"/>
      <path d="M16 17 Q34 22 48 17 Q54 34 46 46 Q32 42 16 46 Q22 32 16 17 Z" fill="#FFF3E0" stroke="#E09F3E" stroke-width="2"/>
      <polygon points="33,24 35.5,30 41.5,32 35.5,34 33,40 30.5,34 24.5,32 30.5,30" fill="#E65F5C"/>
    </svg>`,

  brassSpyglass: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
      <g transform="rotate(-35 32 32)">
        <rect x="8" y="27" width="12" height="10" rx="2" fill="#E09F3E" stroke="#8C5A1E" stroke-width="1.5"/>
        <rect x="20" y="25" width="18" height="14" rx="2" fill="#0F4C5C" stroke="#1B3B4B" stroke-width="1.5"/>
        <rect x="38" y="24" width="14" height="16" rx="2" fill="#F4C95D" stroke="#8C5A1E" stroke-width="1.5"/>
        <ellipse cx="53" cy="32" rx="3" ry="7" fill="#48CAE4" stroke="#E09F3E" stroke-width="1.5"/>
      </g>
    </svg>`,

  whisperingReef: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="46" rx="24" ry="10" fill="#1D8A99"/>
      <ellipse cx="32" cy="44" rx="18" ry="7" fill="#F4D58D"/>
      <polygon points="28,42 36,42 34,24 30,24" fill="#6D4C3D"/>
      <polygon points="32,12 37,24 27,24" fill="#E65F5C" stroke="#FFF3E0" stroke-width="1.5"/>
      <path d="M22 42 Q20 32 16 28" stroke="#6D4C3D" stroke-width="2.5" fill="none"/>
      <path d="M16 28 Q10 26 8 30 Q12 30 16 28 Z" fill="#2A9D8F"/>
      <path d="M16 28 Q16 22 22 24 Q18 27 16 28 Z" fill="#2A9D8F"/>
    </svg>`,

  quartermasterPippa: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="34" r="24" fill="#1D8A99"/>
      <path d="M16 24 Q32 12 48 24 L46 30 Q32 22 18 30 Z" fill="#E65F5C"/>
      <circle cx="32" cy="34" r="11" fill="#F6BD8C"/>
      <circle cx="27" cy="33" r="4" fill="none" stroke="#F4C95D" stroke-width="2"/>
      <circle cx="37" cy="33" r="4" fill="none" stroke="#F4C95D" stroke-width="2"/>
      <line x1="31" y1="33" x2="33" y2="33" stroke="#F4C95D" stroke-width="2"/>
      <rect x="22" y="45" width="20" height="10" rx="2" fill="#FFF3E0" stroke="#8C5A1E" stroke-width="1.5"/>
    </svg>`,

  gingerGrogFlask: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="27" y="10" width="10" height="6" rx="1.5" fill="#8C5A3C"/>
      <rect x="25" y="16" width="14" height="6" rx="2" fill="#1D8A99"/>
      <circle cx="32" cy="38" r="16" fill="#F4C95D" stroke="#0F4C5C" stroke-width="2.5"/>
      <path d="M20 38 Q32 44 44 38 Q42 50 32 52 Q22 50 20 38 Z" fill="#E09F3E"/>
      <circle cx="26" cy="32" r="3" fill="#FFFFFF" opacity="0.7"/>
    </svg>`,

  sirensFog: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M14 42 Q10 30 22 26 Q28 16 40 22 Q52 22 50 36 Q54 46 42 48 L18 48 Q12 48 14 42 Z" fill="#0F4C5C" stroke="#48CAE4" stroke-width="2"/>
      <circle cx="26" cy="34" r="2.5" fill="#F4C95D"/>
      <circle cx="38" cy="30" r="2" fill="#F4C95D"/>
      <circle cx="34" cy="40" r="1.8" fill="#E65F5C"/>
    </svg>`
};

export function getPirateSvg(key, size = 24) {
  const raw = PIRATE_SVG_ASSETS[key];
  if (!raw) return '';
  return `<span class="pirate-svg-icon" style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;vertical-align:middle;flex-shrink:0;">${raw.replace('<svg ', `<svg width="${size}" height="${size}" `)}</span>`;
}

if (typeof window !== 'undefined') {
  window.PIRATE_SVG_ASSETS = PIRATE_SVG_ASSETS;
  window.getPirateSvg = getPirateSvg;
}
