/**
 * TwoWords UI Cleanup — apply_ui_cleanup.cjs
 *
 * Strategy:
 *  MAP VIEW   → 3 floating buttons (recenter, AR, ⋯ more) + 4-tab bottom nav
 *  AR/3D VIEW → bare screen: back ←, top mode badge (tappable to switch),
 *               sky controls hidden until ⚙️ tapped, joystick hidden until walking
 */

const fs = require('fs');
const path = require('path');
const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
console.log('Original size:', html.length);

// ─────────────────────────────────────────────────────────────────────────────
// HELPER
// ─────────────────────────────────────────────────────────────────────────────
function replace(needle, replacement) {
  const idx = html.indexOf(needle);
  if (idx === -1) { console.warn('⚠️  Not found:', needle.substring(0, 60)); return; }
  html = html.substring(0, idx) + replacement + html.substring(idx + needle.length);
  console.log('✅ Replaced:', needle.substring(0, 60));
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. MAP ACTIONS — reduce from 12 buttons to 3 + a "more" popover
// ─────────────────────────────────────────────────────────────────────────────
const OLD_MAP_ACTIONS = `    <div id="map-actions">
      <button class="map-act" id="btn-radar-remask" title="Re-enable Tactical Radar Mask" onclick="reapplyRadarMask()">📡</button>
      <button class="map-act" id="btn-open-quests" title="Daily Quests &amp; Challenges" onclick="openQuestsModal()">📜</button>
      <button class="map-act" id="btn-open-achievements" title="Achievements &amp; Badges" onclick="openAchievementsModal()">🏆</button>
      <button class="map-act" id="btn-toggle-trail" title="Toggle Walk Trail" onclick="toggleWalkTrail()">👣</button>
      <button class="map-act" id="btn-recenter" title="Re-center Map" onclick="recenterMap()">🎯</button>
      <button class="map-act" id="btn-open-matches" title="View Nearby Matches" onclick="openMatchesModal()">👥</button>
      <button class="map-act" id="btn-open-chat" title="Chat with Match" onclick="openChatModal()">💬</button>
      <button class="map-act" id="btn-open-golive" title="Go Live Broadcast" onclick="openGoLiveModal()">🔴</button>
      <button class="map-act" id="btn-open-key" title="Google Maps API Key" onclick="openGoogleMapsKeyModal()">🔑</button>
      <button class="map-act" id="btn-ar" title="Google Maps Live 3D AR Mode" onclick="toggleLiveARMode()">📷</button>
      <button class="map-act" id="btn-open-mobile" title="Connect Android Phone (QR Code)" onclick="openMobileQRModal()" style="font-size:1.1rem;">📱</button>
      <button class="map-act" id="btn-kb-help" title="Keyboard Shortcuts" onclick="showKeyboardHelp()" style="font-size:0.9rem;font-weight:900;">?</button>
    </div>`;

const NEW_MAP_ACTIONS = `    <!-- More Actions Popover (hidden by default) -->
    <div id="more-actions-popover" style="
      display:none; position:absolute; bottom:72px; right:16px; z-index:10001;
      background:rgba(10,14,23,0.96); backdrop-filter:blur(20px);
      border:1.5px solid rgba(0,229,255,0.18); border-radius:20px;
      padding:8px; width:220px; box-shadow:0 16px 48px rgba(0,0,0,0.8);
    ">
      <div style="padding:6px 10px 10px; font-size:0.65rem; font-weight:800; color:rgba(0,229,255,0.7); letter-spacing:1px; text-transform:uppercase;">More Options</div>
      <button class="more-act-row" id="btn-open-quests" onclick="closMorePopover();openQuestsModal()">📜 <span>Quests &amp; Challenges</span></button>
      <button class="more-act-row" id="btn-open-achievements" onclick="closMorePopover();openAchievementsModal()">🏆 <span>Achievements</span></button>
      <button class="more-act-row" id="btn-open-matches" onclick="closMorePopover();openMatchesModal()">👥 <span>Nearby Matches</span></button>
      <button class="more-act-row" id="btn-open-chat" onclick="closMorePopover();openChatModal()">💬 <span>Chat</span></button>
      <button class="more-act-row" id="btn-toggle-trail" onclick="closMorePopover();toggleWalkTrail()">👣 <span>Toggle Walk Trail</span></button>
      <button class="more-act-row" id="btn-open-golive" onclick="closMorePopover();openGoLiveModal()">🔴 <span>Go Live</span></button>
      <button class="more-act-row" id="btn-radar-remask" onclick="closMorePopover();reapplyRadarMask()">📡 <span>Radar Mask</span></button>
      <button class="more-act-row" id="btn-open-key" onclick="closMorePopover();openGoogleMapsKeyModal()">🔑 <span>Google Maps API Key</span></button>
      <button class="more-act-row" id="btn-open-mobile" onclick="closMorePopover();openMobileQRModal()">📱 <span>Connect Phone</span></button>
      <button class="more-act-row" id="btn-kb-help" onclick="closMorePopover();showKeyboardHelp()">⌨️ <span>Keyboard Shortcuts</span></button>
    </div>

    <div id="map-actions">
      <button class="map-act" id="btn-ar" title="AR / 3D View" onclick="toggleLiveARMode()">📷</button>
      <button class="map-act" id="btn-recenter" title="Re-center Map" onclick="recenterMap()">🎯</button>
      <button class="map-act map-act-more" id="btn-more-actions" title="More options" onclick="toggleMorePopover()">⋯</button>
    </div>`;

replace(OLD_MAP_ACTIONS, NEW_MAP_ACTIONS);

// ─────────────────────────────────────────────────────────────────────────────
// 2. BOTTOM NAV — reduce from 6 tabs to 4, merge Universe+Social into "You"
// ─────────────────────────────────────────────────────────────────────────────
const OLD_BOTTOM_NAV = `  <nav id="bottom-nav">
    <div class="nb active" id="nb-map" onclick="document.querySelectorAll('.nb').forEach(e=>e.classList.remove('active')); this.classList.add('active');"><span class="nb-icon">🗺️</span><span>Map</span></div>
    <div class="nb" id="nb-discover" onclick="openAmbitionModal()"><span class="nb-icon">🔭</span><span>Discover</span></div>
    <div class="nb" id="nb-quests" onclick="openQuestsModal()"><span class="nb-icon">📜</span><span>Quests</span></div>
    <div class="nb" id="nb-achievements" onclick="openAchievementsModal()"><span class="nb-icon">🏆</span><span>Badges</span></div>
    <div class="nb" id="nb-universe" onclick="openUniversePanel()"><span class="nb-icon">🔭</span><span>Universe</span></div>
    <div class="nb" id="nb-social" onclick="openSocialHub()"><span class="nb-icon">💬</span><span>Social</span></div>
  </nav>`;

const NEW_BOTTOM_NAV = `  <nav id="bottom-nav">
    <div class="nb active" id="nb-map" onclick="nbActivate(this);"><span class="nb-icon">🗺️</span><span>Map</span></div>
    <div class="nb" id="nb-discover" onclick="nbActivate(this);openAmbitionModal()"><span class="nb-icon">🔭</span><span>Explore</span></div>
    <div class="nb" id="nb-quests" onclick="nbActivate(this);openQuestsModal()"><span class="nb-icon">📜</span><span>Quests</span></div>
    <div class="nb" id="nb-social" onclick="nbActivate(this);openSocialHub()"><span class="nb-icon">👥</span><span>Social</span></div>
    <div class="nb" id="nb-profile" onclick="nbActivate(this);openProfileMenu()"><span class="nb-icon">👤</span><span>You</span></div>
  </nav>`;

replace(OLD_BOTTOM_NAV, NEW_BOTTOM_NAV);

// ─────────────────────────────────────────────────────────────────────────────
// 3. AR MODE STRIP — hide by default; user taps the top mode badge to show
// ─────────────────────────────────────────────────────────────────────────────
const OLD_AR_MODE_STRIP = `    <!-- AR Mode Chip Strip (quick mode switcher) -->
    <div class="ar-mode-strip" id="ar-mode-strip">
      <button class="ar-mode-chip active" id="mode-chip-realmap" onclick="selectARMode('realmap')">☀️ Daylight 3D</button>
      <button class="ar-mode-chip" id="mode-chip-cyber" onclick="selectARMode('cyber')">🏙️ Cyber City</button>
      <button class="ar-mode-chip" id="mode-chip-streetview" onclick="selectARMode('streetview')">📍 Street View</button>
      <button class="ar-mode-chip" id="mode-chip-satellite" onclick="selectARMode('satellite')">🛰️ Satellite 3D</button>
      <button class="ar-mode-chip" id="mode-chip-camera" onclick="selectARMode('camera')">📷 Camera AR</button>
    </div>`;

const NEW_AR_MODE_STRIP = `    <!-- AR Mode Chip Strip — slides down from top badge tap -->
    <div class="ar-mode-strip ar-mode-strip-hidden" id="ar-mode-strip">
      <div style="padding:6px 12px 10px; font-size:0.62rem; font-weight:800; color:rgba(0,229,255,0.7); letter-spacing:1px; text-transform:uppercase; text-align:center;">Switch View</div>
      <button class="ar-mode-chip active" id="mode-chip-realmap" onclick="selectARMode('realmap');closeARModeStrip()">☀️ Daylight 3D</button>
      <button class="ar-mode-chip" id="mode-chip-cyber" onclick="selectARMode('cyber');closeARModeStrip()">🏙️ Cyber City</button>
      <button class="ar-mode-chip" id="mode-chip-streetview" onclick="selectARMode('streetview');closeARModeStrip()">📍 Street View</button>
      <button class="ar-mode-chip" id="mode-chip-satellite" onclick="selectARMode('satellite');closeARModeStrip()">🛰️ Satellite 3D</button>
      <button class="ar-mode-chip" id="mode-chip-camera" onclick="selectARMode('camera');closeARModeStrip()">📷 Camera AR</button>
    </div>`;

replace(OLD_AR_MODE_STRIP, NEW_AR_MODE_STRIP);

// ─────────────────────────────────────────────────────────────────────────────
// 4. AR WEATHER STRIP — move to a slide-up panel, not always visible
// ─────────────────────────────────────────────────────────────────────────────
const OLD_AR_WEATHER_STRIP = `    <!-- Sky Atmosphere & Cyber Mask Selector Strip -->
    <div class="ar-weather-strip" id="ar-weather-strip">
      <button class="mask-toggle-chip active" id="btn-toggle-mask" onclick="toggleCyberMasquerade()" title="Toggle Alternate Reality Masks">
        <span>🎭</span> <span id="mask-mode-txt">Cyber Masquerade: ON</span>
      </button>
      <button class="weather-chip active" id="weather-chip-auto" onclick="setWeatherSkyMode('auto')" title="Match live real-world time of day">
        <span>⚡</span> <span>Live Sky</span>
      </button>
      <button class="weather-chip" id="weather-chip-noon" onclick="setWeatherSkyMode('noon')" title="Brilliant Daylight Noon">
        <span>☀️</span> <span>Clear Noon</span>
      </button>
      <button class="weather-chip" id="weather-chip-sunset" onclick="setWeatherSkyMode('sunset')" title="Golden Hour Sunset">
        <span>🌇</span> <span>Sunset</span>
      </button>
      <button class="weather-chip" id="weather-chip-twilight" onclick="setWeatherSkyMode('twilight')" title="Neon Cyber Twilight">
        <span>🌆</span> <span>Twilight</span>
      </button>
      <button class="weather-chip" id="weather-chip-night" onclick="setWeatherSkyMode('night')" title="Deep Midnight Constellations">
        <span>🌙</span> <span>Midnight</span>
      </button>
      <button class="weather-chip" id="weather-chip-rain" onclick="setWeatherSkyMode('rain')" title="Cyberpunk Neon Rainstorm">
        <span>🌧️</span> <span>Cyber Rain</span>
      </button>
    </div>`;

const NEW_AR_WEATHER_STRIP = `    <!-- Sky Settings Bottom Sheet (hidden, triggered by ⚙️ button) -->
    <div id="ar-sky-sheet" style="
      display:none; position:absolute; bottom:0; left:0; right:0; z-index:40;
      background:rgba(8,10,18,0.97); backdrop-filter:blur(24px);
      border-top:1.5px solid rgba(0,229,255,0.18); border-radius:24px 24px 0 0;
      padding:16px 16px 28px; transition:transform 0.3s ease;
    ">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
        <div style="font-size:0.7rem; font-weight:800; color:rgba(0,229,255,0.8); letter-spacing:1px; text-transform:uppercase;">Sky &amp; World Settings</div>
        <button onclick="closeARSkySheet()" style="background:rgba(255,255,255,0.08);border:none;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:14px;">✕</button>
      </div>
      <!-- Cyber Masquerade toggle row -->
      <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 14px; background:rgba(0,229,255,0.06); border:1px solid rgba(0,229,255,0.15); border-radius:14px; margin-bottom:10px; cursor:pointer;" onclick="toggleCyberMasquerade()">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:1.2rem;">🎭</span>
          <div>
            <div style="font-size:0.85rem; font-weight:700; color:#fff;">Cyber Masquerade</div>
            <div style="font-size:0.68rem; color:#a0aec0;">Alternate reality overlay on buildings</div>
          </div>
        </div>
        <div id="mask-toggle-pill" style="width:40px;height:22px;border-radius:11px;background:rgba(0,229,255,0.8);position:relative;transition:background 0.2s;">
          <div style="width:18px;height:18px;border-radius:50%;background:#fff;position:absolute;top:2px;right:2px;transition:right 0.2s;"></div>
        </div>
      </div>
      <div id="mask-mode-txt" style="display:none;">Cyber Masquerade: ON</div>
      <!-- Sky Mode chips -->
      <div style="font-size:0.62rem; font-weight:800; color:rgba(255,255,255,0.4); letter-spacing:1px; text-transform:uppercase; margin-bottom:8px; padding-left:2px;">Sky Mode</div>
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:7px;">
        <button class="sky-chip active" id="weather-chip-auto" onclick="setWeatherSkyMode('auto')">⚡<br><span>Live</span></button>
        <button class="sky-chip" id="weather-chip-noon" onclick="setWeatherSkyMode('noon')">☀️<br><span>Noon</span></button>
        <button class="sky-chip" id="weather-chip-sunset" onclick="setWeatherSkyMode('sunset')">🌇<br><span>Sunset</span></button>
        <button class="sky-chip" id="weather-chip-twilight" onclick="setWeatherSkyMode('twilight')">🌆<br><span>Twilight</span></button>
        <button class="sky-chip" id="weather-chip-night" onclick="setWeatherSkyMode('night')">🌙<br><span>Night</span></button>
        <button class="sky-chip" id="weather-chip-rain" onclick="setWeatherSkyMode('rain')">🌧️<br><span>Rain</span></button>
      </div>
    </div>
    <!-- Hidden AR weather strip (kept for JS compat) -->
    <div class="ar-weather-strip" id="ar-weather-strip" style="display:none!important;">
      <button class="mask-toggle-chip active" id="btn-toggle-mask" onclick="toggleCyberMasquerade()"></button>
    </div>`;

replace(OLD_AR_WEATHER_STRIP, NEW_AR_WEATHER_STRIP);

// ─────────────────────────────────────────────────────────────────────────────
// 5. AR JOYSTICK — hide by default (JS shows it when walk mode activates)
// ─────────────────────────────────────────────────────────────────────────────
const OLD_JOYSTICK = `    <!-- Mobile Joystick Controls -->
    <div id="ar-joystick-wrap">
      <div class="joy-ring" id="joy-ring">
        <div class="joy-thumb" id="joy-thumb"></div>
      </div>
      <button class="joy-walk-btn" id="joy-walk-btn" onclick="toggleAutoWalk()" title="Walk to Match">🚶</button>
    </div>
    <span id="walk-speed-label" onclick="toggleWalkSpeed()" style="cursor:pointer;" title="Click to Change Walk Speed">NORMAL SPEED</span>`;

const NEW_JOYSTICK = `    <!-- Mobile Joystick Controls (hidden until walk mode active) -->
    <div id="ar-joystick-wrap" style="display:none!important;">
      <div class="joy-ring" id="joy-ring">
        <div class="joy-thumb" id="joy-thumb"></div>
      </div>
      <button class="joy-walk-btn" id="joy-walk-btn" onclick="toggleAutoWalk()" title="Walk to Match">🚶</button>
    </div>
    <span id="walk-speed-label" onclick="toggleWalkSpeed()" style="cursor:pointer;display:none;" title="Click to Change Walk Speed">NORMAL SPEED</span>`;

replace(OLD_JOYSTICK, NEW_JOYSTICK);

// ─────────────────────────────────────────────────────────────────────────────
// 6. AR TOP BAR — make mode badge tappable to open mode switcher;
//    add ⚙️ sky button; remove stray key icon from top-right
// ─────────────────────────────────────────────────────────────────────────────
const OLD_AR_TOP_BAR_CONTROLS = `        <button class="ar-cam-btn" id="btn-camera-flip" onclick="flipCamera()" title="Flip camera" style="display:none;">🔄</button>
        <button class="ar-cam-btn" id="btn-camera-torch" onclick="toggleTorch()" title="Toggle torch" style="display:none;"><span id="camera-torch-icon">🔦</span></button>
        <button class="ar-cam-btn" onclick="openGoogleMapsKeyModal()" title="Google Maps API Key">🔑</button>
        <button class="ar-cam-btn" onclick="toggleModeDropdown()" title="Switch view mode">🗺️</button>`;

const NEW_AR_TOP_BAR_CONTROLS = `        <button class="ar-cam-btn" id="btn-camera-flip" onclick="flipCamera()" title="Flip camera" style="display:none;">🔄</button>
        <button class="ar-cam-btn" id="btn-camera-torch" onclick="toggleTorch()" title="Toggle torch" style="display:none;"><span id="camera-torch-icon">🔦</span></button>
        <button class="ar-cam-btn" id="btn-ar-sky-settings" onclick="toggleARSkySheet()" title="Sky &amp; World Settings">⚙️</button>`;

replace(OLD_AR_TOP_BAR_CONTROLS, NEW_AR_TOP_BAR_CONTROLS);

// Make mode badge tappable
const OLD_AR_MODE_BADGE = `        <div class="ar-mode-badge" id="ar-gmaps-badge-txt">Daylight 3D Map · 1st-Person Cartography</div>`;
const NEW_AR_MODE_BADGE = `        <div class="ar-mode-badge" id="ar-gmaps-badge-txt" onclick="toggleARModeStrip()" style="cursor:pointer;" title="Tap to switch view">Daylight 3D Map · 1st-Person Cartography <span style="opacity:0.5;font-size:0.65em;">▼</span></div>`;
replace(OLD_AR_MODE_BADGE, NEW_AR_MODE_BADGE);

// ─────────────────────────────────────────────────────────────────────────────
// 7. GPS TELEMETRY — make it smaller and less intrusive
// ─────────────────────────────────────────────────────────────────────────────
const OLD_GPS_TELEMETRY = `    <!-- GPS Telemetry Pill -->
    <div id="ar-gps-telemetry">
      <span id="map-loc-text">📍 Oakland, CA</span>
      <span style="opacity:0.5">|</span>
      <span id="ar-coord-label">37.8044° N, 122.2714° W</span>
    </div>`;

const NEW_GPS_TELEMETRY = `    <!-- GPS Telemetry Pill (compact) -->
    <div id="ar-gps-telemetry" style="font-size:0.62rem; opacity:0.75; bottom:auto; top:auto;">
      <span id="map-loc-text">📍 Oakland, CA</span>
      <span style="opacity:0.4; margin:0 4px;">·</span>
      <span id="ar-coord-label">37.8044° N, 122.2714° W</span>
    </div>`;

replace(OLD_GPS_TELEMETRY, NEW_GPS_TELEMETRY);

// ─────────────────────────────────────────────────────────────────────────────
// 8. CSS ADDITIONS — inject before </style> closest to body content
// ─────────────────────────────────────────────────────────────────────────────
const NEW_CSS = `
/* ===== UI CLEANUP — INJECTED ===== */

/* Map actions — 3 buttons only */
#map-actions {
  position: absolute; bottom: 90px; right: 16px; z-index: 10000;
  display: flex; flex-direction: column; gap: 10px;
}
.map-act-more { font-size: 1.4rem !important; font-weight: 900; letter-spacing: -1px; }

/* More actions popover rows */
.more-act-row {
  width: 100%; display: flex; align-items: center; gap: 10px;
  padding: 10px 12px; background: transparent; border: none; color: #fff;
  border-radius: 12px; cursor: pointer; font-size: 0.84rem; font-weight: 600;
  text-align: left; transition: background 0.15s; font-family: inherit;
}
.more-act-row:hover { background: rgba(0,229,255,0.1); }
.more-act-row span { flex: 1; }

/* Bottom nav — clean 5-tab */
#bottom-nav {
  height: 62px;
}
#bottom-nav .nb {
  gap: 3px;
}
#bottom-nav .nb-icon {
  font-size: 1.25rem;
}
#bottom-nav .nb span:last-child {
  font-size: 0.62rem;
}

/* AR Mode strip — hidden by default, slides down from top */
.ar-mode-strip-hidden {
  display: none !important;
}
.ar-mode-strip-visible {
  display: flex !important;
  flex-direction: column !important;
  position: absolute !important;
  top: 88px !important;
  left: 50% !important;
  transform: translateX(-50%) !important;
  width: 200px !important;
  background: rgba(8,10,18,0.97) !important;
  backdrop-filter: blur(20px) !important;
  border: 1.5px solid rgba(0,229,255,0.2) !important;
  border-radius: 18px !important;
  padding: 6px !important;
  z-index: 10000 !important;
  box-shadow: 0 16px 40px rgba(0,0,0,0.8) !important;
  gap: 3px !important;
}
.ar-mode-strip-visible .ar-mode-chip {
  width: 100% !important;
  text-align: left !important;
  border-radius: 12px !important;
  padding: 10px 14px !important;
}

/* Sky chips in the settings sheet */
.sky-chip {
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 12px; color: #fff; cursor: pointer;
  padding: 10px 6px; font-size: 1.1rem; text-align: center;
  transition: all 0.2s; font-family: inherit; line-height: 1.3;
}
.sky-chip span { display:block; font-size:0.62rem; font-weight:700; opacity:0.7; margin-top:2px; }
.sky-chip:hover, .sky-chip.active {
  background: rgba(0,229,255,0.15);
  border-color: rgba(0,229,255,0.4);
}

/* AR top bar ⚙️ button */
#btn-ar-sky-settings { font-size: 1rem; }

/* Hide old duplicate weather strip entirely */
#ar-weather-strip { display: none !important; }

/* Joystick only shows when JS adds .joy-active class to its wrapper */
#ar-joystick-wrap { display: none !important; }
#ar-joystick-wrap.joy-active { display: flex !important; }
#walk-speed-label { display: none !important; }
#walk-speed-label.joy-active { display: block !important; }

/* ===== END UI CLEANUP ===== */
`;

// Find the last </style> before <body or first </style> in head area
const lastStyleClose = html.lastIndexOf('</style>', html.indexOf('<body'));
if (lastStyleClose !== -1) {
  html = html.substring(0, lastStyleClose) + NEW_CSS + '\n</style>' + html.substring(lastStyleClose + '</style>'.length);
  console.log('✅ CSS injected before head </style>');
} else {
  // Fallback: inject before </head>
  html = html.replace('</head>', NEW_CSS + '\n</head>');
  console.log('✅ CSS injected before </head>');
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. JS ADDITIONS — inject helper functions before </body>
// ─────────────────────────────────────────────────────────────────────────────
const NEW_JS = `
<script>
/* ===== UI CLEANUP HELPERS ===== */

// More actions popover
function toggleMorePopover() {
  const pop = document.getElementById('more-actions-popover');
  if (!pop) return;
  const isOpen = pop.style.display === 'block';
  pop.style.display = isOpen ? 'none' : 'block';
  if (!isOpen) {
    // Close on outside click
    setTimeout(() => {
      document.addEventListener('click', function _close(e) {
        if (!pop.contains(e.target) && e.target.id !== 'btn-more-actions') {
          pop.style.display = 'none';
          document.removeEventListener('click', _close);
        }
      });
    }, 0);
  }
}
function closMorePopover() {
  const pop = document.getElementById('more-actions-popover');
  if (pop) pop.style.display = 'none';
}

// AR Mode strip toggle (tapping top badge)
function toggleARModeStrip() {
  const strip = document.getElementById('ar-mode-strip');
  if (!strip) return;
  const isVisible = strip.classList.contains('ar-mode-strip-visible');
  strip.classList.toggle('ar-mode-strip-hidden', isVisible);
  strip.classList.toggle('ar-mode-strip-visible', !isVisible);
  if (!isVisible) {
    setTimeout(() => {
      document.addEventListener('click', function _close(e) {
        const badge = document.getElementById('ar-gmaps-badge-txt');
        if (!strip.contains(e.target) && e.target !== badge && !badge.contains(e.target)) {
          closeARModeStrip();
          document.removeEventListener('click', _close);
        }
      });
    }, 50);
  }
}
function closeARModeStrip() {
  const strip = document.getElementById('ar-mode-strip');
  if (!strip) return;
  strip.classList.add('ar-mode-strip-hidden');
  strip.classList.remove('ar-mode-strip-visible');
}

// Sky sheet toggle
function toggleARSkySheet() {
  const sheet = document.getElementById('ar-sky-sheet');
  if (!sheet) return;
  sheet.style.display = sheet.style.display === 'block' ? 'none' : 'block';
}
function closeARSkySheet() {
  const sheet = document.getElementById('ar-sky-sheet');
  if (sheet) sheet.style.display = 'none';
}

// Bottom nav helper
function nbActivate(el) {
  document.querySelectorAll('#bottom-nav .nb').forEach(e => e.classList.remove('active'));
  el.classList.add('active');
}

// Profile "You" tab — opens achievements/settings hub
function openProfileMenu() {
  // Opens the settings modal as a profile hub
  if (typeof openSettingsModal === 'function') openSettingsModal();
  else if (typeof openAchievementsModal === 'function') openAchievementsModal();
}

// Expose joystick when walk mode toggles
const _origToggleAutoWalk = typeof toggleAutoWalk !== 'undefined' ? toggleAutoWalk : null;
(function patchJoystick() {
  // After page loads, patch toggleAutoWalk to also show/hide joystick
  window.addEventListener('DOMContentLoaded', function() {
    const wrap = document.getElementById('ar-joystick-wrap');
    const speedLabel = document.getElementById('walk-speed-label');
    const origFn = window.toggleAutoWalk;
    if (origFn && wrap) {
      window.toggleAutoWalk = function() {
        origFn();
        // Toggle joy-active class based on walk state
        const isWalking = wrap.classList.contains('joy-active');
        wrap.classList.toggle('joy-active', !isWalking);
        if (speedLabel) speedLabel.classList.toggle('joy-active', !isWalking);
      };
    }
  });
})();

// Keep weather chip active state in sync with new sky-chip UI
const _origSetWeatherSkyMode = typeof setWeatherSkyMode !== 'undefined' ? setWeatherSkyMode : null;
window.addEventListener('DOMContentLoaded', function() {
  const origSky = window.setWeatherSkyMode;
  if (origSky) {
    window.setWeatherSkyMode = function(mode) {
      origSky(mode);
      document.querySelectorAll('.sky-chip').forEach(c => c.classList.remove('active'));
      const chip = document.getElementById('weather-chip-' + mode);
      if (chip) chip.classList.add('active');
    };
  }
});
/* ===== END UI CLEANUP HELPERS ===== */
</script>
`;

const bodyClose = html.lastIndexOf('</body>');
if (bodyClose !== -1) {
  html = html.substring(0, bodyClose) + NEW_JS + '\n</body>' + html.substring(bodyClose + '</body>'.length);
  console.log('✅ JS helpers injected before </body>');
}

// ─────────────────────────────────────────────────────────────────────────────
// WRITE OUTPUT
// ─────────────────────────────────────────────────────────────────────────────
fs.writeFileSync(indexPath, html, 'utf8');
console.log('\n✅ Done! New size:', fs.statSync(indexPath).size);
console.log('\nSummary of changes:');
console.log('  • Map: 12 buttons → 3 (AR, Recenter, ⋯ More)');
console.log('  • Map: 6-tab nav → 5-tab (Map, Explore, Quests, Social, You)');
console.log('  • AR:  Mode chips hidden → tap mode badge to reveal');
console.log('  • AR:  Weather/sky strip hidden → tap ⚙️ to reveal sheet');
console.log('  • AR:  Joystick hidden → appears only when walk mode active');
console.log('  • AR:  API key button removed from top bar');
