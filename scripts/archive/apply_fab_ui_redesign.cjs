const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
console.log('Original index.html length:', html.length);

// -------------------------------------------------------------
// 1. ADD CSS FOR FAB, RADIAL MENU, COMPACT GLANCE HUD & TOOLTIPS
// -------------------------------------------------------------
const cssInjection = `
/* ============================================================
   TOOLTIPS SYSTEM (Modern, subtle, non-intrusive)
   ============================================================ */
[data-tooltip] {
  position: relative;
}
[data-tooltip]::after {
  content: attr(data-tooltip);
  position: absolute;
  bottom: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%) translateY(4px);
  background: rgba(10, 14, 26, 0.96);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(0, 229, 255, 0.35);
  color: #fff;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  padding: 5px 11px;
  border-radius: 10px;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: 0 8px 24px rgba(0,0,0,0.7), 0 0 12px rgba(0,229,255,0.15);
  z-index: 100000;
}
[data-tooltip]:hover::after {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
[data-tooltip-pos="left"]::after {
  bottom: 50%;
  right: calc(100% + 12px);
  left: auto;
  transform: translateY(50%) translateX(6px);
}
[data-tooltip-pos="left"]:hover::after {
  opacity: 1;
  transform: translateY(50%) translateX(0);
}
[data-tooltip-pos="bottom"]::after {
  bottom: auto;
  top: calc(100% + 10px);
  transform: translateX(-50%) translateY(-4px);
}
[data-tooltip-pos="bottom"]:hover::after {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* ============================================================
   CLEAN AR TOP HUD (Glanceable Telemetry Bar)
   ============================================================ */
.ar-top-bar {
  position: absolute; top: 0; left: 0; right: 0; z-index: 35;
  padding: 16px 16px 0;
  display: flex; justify-content: space-between; align-items: center;
  pointer-events: none;
}
.ar-close-btn {
  width: 44px; height: 44px; border-radius: 50%;
  background: rgba(12, 16, 26, 0.88); backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.2); color: #fff;
  font-size: 19px; cursor: pointer; display: flex; align-items: center; justify-content: center;
  box-shadow: 0 6px 20px rgba(0,0,0,0.6); pointer-events: auto;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}
.ar-close-btn:hover {
  background: rgba(255, 60, 60, 0.3); border-color: rgba(255, 80, 80, 0.6);
  transform: scale(1.08); box-shadow: 0 0 20px rgba(255, 60, 60, 0.4);
}

.ar-glance-hud {
  display: flex; align-items: center; gap: 8px;
  background: rgba(10, 14, 24, 0.90); backdrop-filter: blur(20px);
  border: 1.5px solid rgba(0, 229, 255, 0.25); border-radius: 26px;
  padding: 7px 16px; box-shadow: 0 6px 24px rgba(0,0,0,0.6), 0 0 16px rgba(0,229,255,0.12);
  pointer-events: auto; cursor: pointer; transition: all 0.25s ease;
}
.ar-glance-hud:hover {
  border-color: rgba(0, 229, 255, 0.6); transform: translateY(-1px);
  box-shadow: 0 8px 28px rgba(0,0,0,0.7), 0 0 22px rgba(0,229,255,0.25);
}
.ar-glance-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: #00e5ff; box-shadow: 0 0 8px #00e5ff;
}
.ar-glance-heading {
  font-size: 0.82rem; font-weight: 800; color: #fff; letter-spacing: 0.02em;
}
.ar-glance-sep {
  color: rgba(255,255,255,0.25); font-size: 0.75rem;
}
.ar-glance-mode {
  font-size: 0.74rem; font-weight: 700; color: #00e5ff; display: flex; align-items: center; gap: 4px;
}
.ar-glance-dist {
  font-size: 0.74rem; font-weight: 800; color: #00ff99;
  background: rgba(0, 255, 153, 0.12); padding: 2px 8px; border-radius: 12px;
  border: 1px solid rgba(0, 255, 153, 0.3);
}

/* ============================================================
   RADIAL FLOATING ACTION BUTTON (FAB) FOR AR VIEW
   ============================================================ */
#ar-fab-container {
  position: absolute; bottom: 26px; right: 20px; z-index: 100;
  display: flex; flex-direction: column; align-items: flex-end;
  pointer-events: none;
}
.ar-fab-main-btn {
  width: 58px; height: 58px; border-radius: 50%;
  background: linear-gradient(135deg, #00e5ff 0%, #a855f7 100%);
  border: 2px solid rgba(255, 255, 255, 0.35); color: #030a14;
  font-size: 24px; font-weight: 900; cursor: pointer; pointer-events: auto;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 8px 30px rgba(0, 229, 255, 0.45), 0 0 0 4px rgba(0, 229, 255, 0.12);
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s ease;
  user-select: none;
}
.ar-fab-main-btn:hover {
  transform: scale(1.1) rotate(5deg);
  box-shadow: 0 10px 36px rgba(0, 229, 255, 0.65), 0 0 0 6px rgba(0, 229, 255, 0.2);
}
.ar-fab-main-btn.open {
  transform: rotate(45deg);
  background: linear-gradient(135deg, #ff3366 0%, #ff8800 100%);
  box-shadow: 0 8px 30px rgba(255, 51, 102, 0.5), 0 0 0 5px rgba(255, 51, 102, 0.2);
  color: #fff;
}

/* Radial Menu Arc Items */
#ar-fab-radial {
  position: absolute; bottom: 0; right: 0;
  width: 58px; height: 58px; pointer-events: none;
}
.ar-fab-item {
  position: absolute; bottom: 6px; right: 6px;
  width: 46px; height: 46px; border-radius: 50%;
  background: rgba(14, 18, 30, 0.94); backdrop-filter: blur(20px);
  border: 1.5px solid rgba(0, 229, 255, 0.3); color: #fff;
  font-size: 19px; cursor: pointer; pointer-events: none; opacity: 0;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 6px 20px rgba(0,0,0,0.65);
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.25s ease, background 0.2s, border-color 0.2s;
}
.ar-fab-item:hover {
  background: rgba(0, 229, 255, 0.22); border-color: #00e5ff;
  transform: scale(1.15) !important;
  box-shadow: 0 8px 24px rgba(0, 229, 255, 0.45);
}
.ar-fab-item.active-state {
  border-color: #00ff99; background: rgba(0, 255, 153, 0.18);
  box-shadow: 0 0 16px rgba(0, 255, 153, 0.4);
}

/* When FAB is Open: Fan Out along arc */
#ar-fab-container.open .ar-fab-item {
  pointer-events: auto; opacity: 1;
}
#ar-fab-container.open .ar-fab-item:nth-child(1) { transform: translate(0, -70px); }
#ar-fab-container.open .ar-fab-item:nth-child(2) { transform: translate(-50px, -50px); }
#ar-fab-container.open .ar-fab-item:nth-child(3) { transform: translate(-70px, 0); }
#ar-fab-container.open .ar-fab-item:nth-child(4) { transform: translate(-105px, -30px); }
#ar-fab-container.open .ar-fab-item:nth-child(5) { transform: translate(-30px, -105px); }

/* Floating Docks for Sub-menus */
.ar-fab-dock {
  display: none; position: absolute; bottom: 74px; right: 0;
  background: rgba(10, 14, 26, 0.96); backdrop-filter: blur(24px);
  border: 1.5px solid rgba(0, 229, 255, 0.3); border-radius: 20px;
  padding: 10px; box-shadow: 0 16px 48px rgba(0,0,0,0.8), 0 0 24px rgba(0,229,255,0.15);
  pointer-events: auto; flex-direction: column; gap: 6px; min-width: 190px;
  animation: fabDockIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes fabDockIn {
  from { opacity: 0; transform: translateY(12px) scale(0.95); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.ar-fab-dock.show { display: flex; }
.ar-fab-dock-header {
  font-size: 0.65rem; font-weight: 800; color: rgba(0, 229, 255, 0.8);
  letter-spacing: 1px; text-transform: uppercase; padding: 4px 8px;
  display: flex; justify-content: space-between; align-items: center;
}
.ar-fab-dock-close {
  background: transparent; border: none; color: rgba(255,255,255,0.5);
  cursor: pointer; font-size: 12px; padding: 2px 4px; border-radius: 6px;
}
.ar-fab-dock-close:hover { color: #fff; }
.ar-fab-dock-btn {
  display: flex; align-items: center; gap: 10px; width: 100%;
  background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px; padding: 8px 12px; color: #fff; font-size: 0.78rem; font-weight: 700;
  cursor: pointer; transition: all 0.2s ease; text-align: left;
}
.ar-fab-dock-btn:hover {
  background: rgba(0, 229, 255, 0.15); border-color: rgba(0, 229, 255, 0.4);
  transform: translateX(-2px);
}
.ar-fab-dock-btn.active {
  background: rgba(0, 229, 255, 0.22); border-color: #00e5ff;
  color: #00e5ff; box-shadow: 0 0 12px rgba(0, 229, 255, 0.25);
}

/* Masquerade Status Indicator */
.mask-badge-pulse {
  position: absolute; top: 2px; right: 2px;
  width: 10px; height: 10px; border-radius: 50%;
  background: #ff007f; box-shadow: 0 0 8px #ff007f;
}

/* Mini-Map refinement */
.ar-minimap-wrap {
  position: absolute; bottom: 24px; left: 16px; z-index: 30;
  width: 96px; height: 96px; border-radius: 50%; overflow: hidden;
  border: 2px solid rgba(0, 229, 255, 0.4); box-shadow: 0 8px 24px rgba(0,0,0,0.7);
  transition: opacity 0.3s ease, transform 0.3s ease;
}
.ar-minimap-wrap.hidden {
  opacity: 0; pointer-events: none; transform: scale(0.8);
}
`;

// Insert new CSS before </style>
if (html.includes('/* ============================================================') && html.includes('</style>')) {
  html = html.replace('</style>', cssInjection + '\n</style>');
  console.log('Injected new CSS rules.');
}

// -------------------------------------------------------------
// 2. REPLACE AR TOP HUD & ADD RADIAL FAB CONTAINER IN HTML
// -------------------------------------------------------------
// Target the top bar in #gmaps-live-ar
const oldTopBarStart = `<div class="ar-top-bar">`;
const oldTopBarEnd = `</div>\n    </div>`; // around line 1841

const newARMarkup = `<!-- AR Top HUD Bar (Streamlined Glanceable) -->
    <div class="ar-top-bar">
      <button class="ar-close-btn" onclick="toggleLiveARMode()" data-tooltip="Back to Map" data-tooltip-pos="bottom">←</button>
      
      <div class="ar-glance-hud" id="ar-glance-hud" onclick="toggleNavCardDetails()" data-tooltip="Tap for Directions" data-tooltip-pos="bottom">
        <div class="ar-glance-dot"></div>
        <span class="ar-glance-heading" id="ar-heading-label">45° NE</span>
        <span class="ar-glance-sep">·</span>
        <span class="ar-glance-mode" id="ar-glance-mode-label">🏙️ Cyber 3D</span>
        <span class="ar-glance-dist" id="ar-glance-dist-label">320m</span>
      </div>

      <div style="pointer-events:auto; display:flex; gap:8px;">
        <button class="ar-close-btn" id="btn-camera-torch" onclick="toggleTorch()" data-tooltip="Flashlight" data-tooltip-pos="bottom" style="display:none; width:44px; height:44px; font-size:16px;">
          <span id="camera-torch-icon">🔦</span>
        </button>
        <button class="ar-close-btn" id="btn-camera-flip" onclick="flipCamera()" data-tooltip="Flip Camera" data-tooltip-pos="bottom" style="display:none; width:44px; height:44px; font-size:16px;">🔄</button>
      </div>
    </div>

    <!-- RADIAL ACTION FAB (Consolidated Single Touchpoint) -->
    <div id="ar-fab-container">
      <!-- Sub-Dock: View Mode Picker -->
      <div class="ar-fab-dock" id="fab-dock-mode">
        <div class="ar-fab-dock-header">
          <span>Switch 3D View</span>
          <button class="ar-fab-dock-close" onclick="closeFabDocks()">✕</button>
        </div>
        <button class="ar-fab-dock-btn" id="fab-mode-realmap" onclick="selectARMode('realmap');closeFabDocks();">☀️ Daylight 3D</button>
        <button class="ar-fab-dock-btn active" id="fab-mode-cyber" onclick="selectARMode('cyber');closeFabDocks();">🏙️ Cyber City</button>
        <button class="ar-fab-dock-btn" id="fab-mode-camera" onclick="selectARMode('camera');closeFabDocks();">📷 Camera AR</button>
        <button class="ar-fab-dock-btn" id="fab-mode-streetview" onclick="selectARMode('streetview');closeFabDocks();">📍 Street View</button>
        <button class="ar-fab-dock-btn" id="fab-mode-satellite" onclick="selectARMode('satellite');closeFabDocks();">🛰️ Satellite 3D</button>
      </div>

      <!-- Sub-Dock: Sky & Weather Atmosphere -->
      <div class="ar-fab-dock" id="fab-dock-sky">
        <div class="ar-fab-dock-header">
          <span>Atmosphere & Sky</span>
          <button class="ar-fab-dock-close" onclick="closeFabDocks()">✕</button>
        </div>
        <button class="ar-fab-dock-btn active" id="fab-sky-auto" onclick="setWeatherSkyMode('auto');closeFabDocks();">⚡ Live Atmosphere</button>
        <button class="ar-fab-dock-btn" id="fab-sky-noon" onclick="setWeatherSkyMode('noon');closeFabDocks();">☀️ High Noon</button>
        <button class="ar-fab-dock-btn" id="fab-sky-sunset" onclick="setWeatherSkyMode('sunset');closeFabDocks();">🌇 Golden Sunset</button>
        <button class="ar-fab-dock-btn" id="fab-sky-twilight" onclick="setWeatherSkyMode('twilight');closeFabDocks();">🌆 Twilight</button>
        <button class="ar-fab-dock-btn" id="fab-sky-night" onclick="setWeatherSkyMode('night');closeFabDocks();">🌙 Night &amp; Stars</button>
        <button class="ar-fab-dock-btn" id="fab-sky-rain" onclick="setWeatherSkyMode('rain');closeFabDocks();">🌧️ Neon Rain</button>
      </div>

      <!-- Radial Menu Items -->
      <div id="ar-fab-radial">
        <!-- Item 1: View Modes -->
        <button class="ar-fab-item" id="fab-item-mode" onclick="toggleFabDock('mode')" data-tooltip="Switch 3D View" data-tooltip-pos="left">
          <span id="fab-mode-current-icon">🌐</span>
        </button>
        <!-- Item 2: Atmosphere / Sky -->
        <button class="ar-fab-item" id="fab-item-sky" onclick="toggleFabDock('sky')" data-tooltip="Atmosphere &amp; Sky" data-tooltip-pos="left">
          <span>🌦️</span>
        </button>
        <!-- Item 3: Cyber Masquerade -->
        <button class="ar-fab-item active-state" id="fab-item-mask" onclick="toggleCyberMasqueradeFab()" data-tooltip="Cyber Masquerade (AR Mask)" data-tooltip-pos="left">
          <span>🎭</span>
          <div class="mask-badge-pulse" id="fab-mask-indicator"></div>
        </button>
        <!-- Item 4: Virtual Walk / Joystick -->
        <button class="ar-fab-item" id="fab-item-walk" onclick="toggleFabWalkControls()" data-tooltip="Walk Simulation &amp; Joystick" data-tooltip-pos="left">
          <span>🕹️</span>
        </button>
        <!-- Item 5: Toggle Mini-Map -->
        <button class="ar-fab-item" id="fab-item-minimap" onclick="toggleFabMiniMap()" data-tooltip="Toggle Radar Mini-Map" data-tooltip-pos="left">
          <span>🗺️</span>
        </button>
      </div>

      <!-- The Core Floating Action Button -->
      <button class="ar-fab-main-btn" id="ar-fab-main" onclick="toggleArFab()" data-tooltip="World Actions" data-tooltip-pos="left">
        <span id="ar-fab-main-icon">✦</span>
      </button>
    </div>`;

// Replace the old top bar and inject the new markup
const topBarIdx = html.indexOf('<div class="ar-top-bar">');
const topBarEndIdx = html.indexOf('</div>\n    </div>\n\n    <!-- AR Mode Chip Strip', topBarIdx);

if (topBarIdx !== -1 && topBarEndIdx !== -1) {
  const replaceChunk = html.substring(topBarIdx, topBarEndIdx + 11);
  html = html.replace(replaceChunk, newARMarkup);
  console.log('Replaced AR top HUD with streamlined glanceable HUD and added Radial FAB.');
} else {
  console.log('Could not find exact markers for top bar, using alternative replacement');
  // Fallback find
  const startTag = '<div class="ar-top-bar">';
  const sIdx = html.indexOf(startTag);
  const nextSection = '<!-- AR Mode Chip Strip';
  const eIdx = html.indexOf(nextSection, sIdx);
  if (sIdx !== -1 && eIdx !== -1) {
    html = html.substring(0, sIdx) + newARMarkup + '\n\n    ' + html.substring(eIdx);
    console.log('Successfully replaced top bar with fallback bounds!');
  }
}

// -------------------------------------------------------------
// 3. ADD JAVASCRIPT FOR FAB & RADIAL MENU INTERACTION
// -------------------------------------------------------------
const jsInjection = `
  // ============================================================
  // RADIAL FAB & SIMPLIFIED AR HUD SYSTEM
  // ============================================================
  let isArFabOpen = false;
  let activeFabDock = null;
  let isMiniMapVisible = true;

  function toggleArFab() {
    isArFabOpen = !isArFabOpen;
    const container = document.getElementById('ar-fab-container');
    const mainBtn = document.getElementById('ar-fab-main');
    const icon = document.getElementById('ar-fab-main-icon');

    if (container) container.classList.toggle('open', isArFabOpen);
    if (mainBtn) mainBtn.classList.toggle('open', isArFabOpen);
    if (icon) icon.textContent = isArFabOpen ? '✕' : '✦';

    if (!isArFabOpen) {
      closeFabDocks();
    }
  }

  function toggleFabDock(dockName) {
    if (activeFabDock === dockName) {
      closeFabDocks();
      return;
    }
    closeFabDocks();
    activeFabDock = dockName;
    const dock = document.getElementById('fab-dock-' + dockName);
    if (dock) dock.classList.add('show');
  }

  function closeFabDocks() {
    activeFabDock = null;
    document.querySelectorAll('.ar-fab-dock').forEach(d => d.classList.remove('show'));
  }

  function toggleCyberMasqueradeFab() {
    toggleCyberMasquerade();
    const btn = document.getElementById('fab-item-mask');
    const dot = document.getElementById('fab-mask-indicator');
    if (btn) btn.classList.toggle('active-state', isCyberMasqueradeActive);
    if (dot) dot.style.display = isCyberMasqueradeActive ? 'block' : 'none';
  }

  function toggleFabWalkControls() {
    const joyWrap = document.getElementById('ar-joystick-wrap');
    if (joyWrap) {
      const isHidden = joyWrap.style.display === 'none' || joyWrap.style.getPropertyValue('display') === 'none';
      joyWrap.style.setProperty('display', isHidden ? 'flex' : 'none', 'important');
      const walkItem = document.getElementById('fab-item-walk');
      if (walkItem) walkItem.classList.toggle('active-state', isHidden);
    }
    // Also toggle auto-walk if joystick was opened
    toggleAutoWalk();
  }

  function toggleFabMiniMap() {
    isMiniMapVisible = !isMiniMapVisible;
    const miniMap = document.querySelector('.ar-minimap-wrap');
    if (miniMap) {
      miniMap.classList.toggle('hidden', !isMiniMapVisible);
    }
    const mapItem = document.getElementById('fab-item-minimap');
    if (mapItem) mapItem.classList.toggle('active-state', isMiniMapVisible);
  }

  function toggleNavCardDetails() {
    const navCard = document.getElementById('ar-nav-guidance-card');
    if (navCard) {
      const isVisible = navCard.style.display !== 'none';
      navCard.style.display = isVisible ? 'none' : 'flex';
    }
  }

  // Hook into selectARMode to update FAB glance HUD
  const originalSelectARMode = window.selectARMode || (typeof selectARMode !== 'undefined' ? selectARMode : null);
`;

// Insert JS before the closing </body> or end of script
const scriptEndIdx = html.lastIndexOf('</script>');
if (scriptEndIdx !== -1) {
  html = html.substring(0, scriptEndIdx) + jsInjection + '\n' + html.substring(scriptEndIdx);
  console.log('Injected FAB JavaScript functions.');
}

// -------------------------------------------------------------
// 4. UPDATE selectARMode TO KEEP GLANCE HUD SYNCED
// -------------------------------------------------------------
const selectARModeMarker = `function selectARMode(mode) {`;
const selectARModeIdx = html.indexOf(selectARModeMarker);
if (selectARModeIdx !== -1) {
  const syncCode = `
    // Sync streamlined FAB & Glance HUD
    const glanceMode = document.getElementById('ar-glance-mode-label');
    const fabCurrentIcon = document.getElementById('fab-mode-current-icon');
    const modeIcons = { realmap: '☀️ Daylight', cyber: '🏙️ Cyber', camera: '📷 Camera', streetview: '📍 Street', satellite: '🛰️ Satellite' };
    const pureIcons = { realmap: '☀️', cyber: '🏙️', camera: '📷', streetview: '📍', satellite: '🛰️' };
    if (glanceMode && modeIcons[mode]) glanceMode.textContent = modeIcons[mode];
    if (fabCurrentIcon && pureIcons[mode]) fabCurrentIcon.textContent = pureIcons[mode];
    document.querySelectorAll('.ar-fab-dock-btn').forEach(btn => {
      btn.classList.toggle('active', btn.id === 'fab-mode-' + mode);
    });
`;
  html = html.replace(selectARModeMarker, selectARModeMarker + syncCode);
  console.log('Hooked sync logic into selectARMode.');
}

// Write the modified file
fs.writeFileSync(indexPath, html, 'utf8');
console.log('Successfully updated index.html! New length:', html.length);
