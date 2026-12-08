const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');

// 1. Remove the stray </div> tag on line 2155 that broke <section id="gmaps-live-ar">
const strayDiv = `      <button class="ar-fab-main-btn" id="ar-fab-main" onclick="toggleArFab()" data-tooltip="World Actions" data-tooltip-pos="left">
        <span id="ar-fab-main-icon">✦</span>
      </button>
    </div></div>`;

const fixedDiv = `      <button class="ar-fab-main-btn" id="ar-fab-main" onclick="toggleArFab()" data-tooltip="World Actions" data-tooltip-pos="left">
        <span id="ar-fab-main-icon">✦</span>
      </button>
    </div>`;

if (html.includes(strayDiv)) {
  html = html.replace(strayDiv, fixedDiv);
  console.log('Fixed stray </div> tag on ar-fab-container.');
} else {
  console.log('Stray div not found with exact match, searching pattern...');
  const pat = /id="ar-fab-main"[\s\S]*?<\/button>\s*<\/div><\/div>/;
  if (pat.test(html)) {
    html = html.replace(pat, (m) => m.replace('</div></div>', '</div>'));
    console.log('Fixed stray div using regex.');
  }
}

// 2. Remove the duplicate CSS rule that had "#gmaps-live-ar.active #ar-sheet { display: none !important; }"
// So that #ar-sheet CAN be shown as a properly elevated bottom action card when desired!
html = html.replace('#gmaps-live-ar.active #ar-sheet {\n  display: none !important;\n}', '/* ar-sheet enabled with proper elevation */');
html = html.replace('body.ar-mode-active #ar-sheet,\n', '');
html = html.replace('body.ar-mode-active #ar-sheet', '');

// 3. Inject perfected CSS for AR bottom buttons and navigation dock
const enhancedBottomCSS = `
/* ============================================================
   PERFECT ELEVATION FOR AR BOTTOM BUTTONS & CONTROLS
   Ensures zero cut-off on any screen or device
   ============================================================ */
/* AR Bottom Action Sheet — Elevated Floating Card */
.ar-bottom-sheet {
  position: absolute;
  bottom: calc(24px + env(safe-area-inset-bottom, 0px));
  left: 50%;
  transform: translateX(-50%) translateY(140%);
  width: calc(100% - 32px);
  max-width: 480px;
  z-index: 45;
  background: rgba(12, 16, 28, 0.94);
  backdrop-filter: blur(24px);
  border: 1.5px solid rgba(0, 229, 255, 0.35);
  border-radius: 24px;
  padding: 14px 18px;
  box-shadow: 0 16px 48px rgba(0,0,0,0.75), 0 0 24px rgba(0,229,255,0.18);
  transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease;
  opacity: 0;
  pointer-events: none;
}
.ar-bottom-sheet.active {
  transform: translateX(-50%) translateY(0);
  opacity: 1;
  pointer-events: auto;
}
.ar-sheet-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  width: 100%;
}
.ar-sheet-dist-big {
  font-size: 20px;
  font-weight: 900;
  color: #fff;
  letter-spacing: -0.3px;
}
.ar-sheet-dist-sub {
  font-size: 12px;
  color: var(--accent-cyan);
  font-weight: 700;
  margin-top: 2px;
}
.ar-end-btn {
  background: rgba(255, 51, 102, 0.2);
  border: 1.5px solid rgba(255, 51, 102, 0.5);
  color: #fff;
  font-weight: 800;
  font-size: 13px;
  padding: 10px 18px;
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 6px;
}
.ar-end-btn:hover {
  background: rgba(255, 51, 102, 0.4);
  border-color: #ff3366;
  transform: scale(1.04);
  box-shadow: 0 0 16px rgba(255, 51, 102, 0.4);
}

/* Elevated FAB Container with Safe Area Clearance */
#ar-fab-container {
  position: absolute;
  bottom: calc(24px + env(safe-area-inset-bottom, 0px));
  right: 20px;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  pointer-events: none;
}
.ar-fab-main-btn {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  pointer-events: auto;
}

/* Elevated Mini-Map with Zero Clipping */
.ar-minimap-wrap {
  position: absolute;
  bottom: calc(24px + env(safe-area-inset-bottom, 0px));
  left: 20px;
  z-index: 40;
  width: 92px;
  height: 92px;
  border-radius: 50%;
  overflow: hidden;
  border: 2px solid rgba(0, 229, 255, 0.45);
  box-shadow: 0 8px 24px rgba(0,0,0,0.7), 0 0 16px rgba(0,229,255,0.2);
}

/* Uncover Options Dock Elevated Above Bottom Navigation */
#uncover-options-dock {
  position: absolute;
  bottom: calc(85px + env(safe-area-inset-bottom, 0px)) !important;
  left: 50% !important;
  transform: translateX(-50%) translateY(30px) !important;
  opacity: 0 !important;
  pointer-events: none !important;
  z-index: 10001;
  transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1) !important;
}
#uncover-options-dock.visible {
  transform: translateX(-50%) translateY(0) !important;
  opacity: 1 !important;
  pointer-events: auto !important;
}
`;

html = html.replace('</style>', enhancedBottomCSS + '\n</style>');
console.log('Injected enhanced bottom buttons CSS.');

// 4. In toggleLiveARMode, ensure uncover options dock is closed when entering AR mode
const toggleArFunc = `async function toggleLiveARMode() {`;
if (html.includes(toggleArFunc)) {
  const insertCode = `
    if (typeof closeUncoverOptionsDock === 'function') closeUncoverOptionsDock();
`;
  html = html.replace(toggleArFunc, toggleArFunc + insertCode);
  console.log('Hooked closeUncoverOptionsDock into toggleLiveARMode.');
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Saved index.html successfully!');
