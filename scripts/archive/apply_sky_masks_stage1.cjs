const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
console.log('Original index.html length:', html.length);

// -------------------------------------------------------------
// 1. ADD CSS STYLES FOR WEATHER BAR, MASKS, AND ENHANCED BUILDING CARD
// -------------------------------------------------------------
const cssMarker = `.ar-mode-chip.active {
  background: rgba(0,229,255,0.2); border-color: rgba(0,229,255,0.6);
  color: #00e5ff; box-shadow: 0 0 14px rgba(0,229,255,0.3);
}`;

const newCss = `
/* ============================================================
   WEATHER & ATMOSPHERIC SKY SYSTEM STYLES
   ============================================================ */
.ar-weather-strip {
  position: absolute; top: 110px; left: 0; right: 0; z-index: 28;
  display: flex; gap: 6px; padding: 0 16px;
  overflow-x: auto; -webkit-overflow-scrolling: touch;
  scrollbar-width: none; pointer-events: auto;
}
.ar-weather-strip::-webkit-scrollbar { display: none; }
.weather-chip {
  flex-shrink: 0; display: flex; align-items: center; gap: 5px;
  padding: 4px 10px; border-radius: 14px; font-size: 0.68rem; font-weight: 700;
  color: rgba(255,255,255,0.7); cursor: pointer; transition: all 0.2s ease;
  background: rgba(10,14,24,0.85); backdrop-filter: blur(12px);
  border: 1px solid rgba(255,255,255,0.12);
}
.weather-chip:hover { border-color: rgba(0,229,255,0.4); color: #fff; }
.weather-chip.active {
  background: rgba(0,229,255,0.25); border-color: #00e5ff;
  color: #00e5ff; box-shadow: 0 0 10px rgba(0,229,255,0.35);
}

.mask-toggle-chip {
  flex-shrink: 0; display: flex; align-items: center; gap: 5px;
  padding: 4px 12px; border-radius: 14px; font-size: 0.68rem; font-weight: 800;
  color: #ff007f; cursor: pointer; transition: all 0.2s ease;
  background: rgba(255,0,127,0.15); backdrop-filter: blur(12px);
  border: 1px solid rgba(255,0,127,0.45);
}
.mask-toggle-chip.active {
  background: rgba(255,0,127,0.35); border-color: #ff007f;
  box-shadow: 0 0 12px rgba(255,0,127,0.4); color: #fff;
}

/* Enhanced Masquerade Building Card */
.bldg-card-mask-badge {
  display: inline-flex; align-items: center; gap: 4px;
  background: linear-gradient(135deg, rgba(255,0,128,0.25), rgba(168,85,247,0.25));
  border: 1px solid rgba(255,0,128,0.5); border-radius: 8px;
  padding: 2px 8px; font-size: 0.68rem; font-weight: 800; color: #ff66cc;
  margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px;
}
.bldg-card-lore {
  margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.1);
  font-size: 0.72rem; color: #b0c4de; font-style: italic; line-height: 1.35;
}
.bldg-card-perks {
  display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap;
}
.bldg-card-perk-pill {
  background: rgba(0,229,255,0.12); border: 1px solid rgba(0,229,255,0.3);
  border-radius: 10px; padding: 2px 8px; font-size: 0.65rem; font-weight: 700; color: #00e5ff;
}
.bldg-card-action-btn {
  width: 100%; margin-top: 10px; padding: 7px 12px;
  background: linear-gradient(135deg, #00e5ff, #7928ca);
  border: none; border-radius: 10px; color: #fff; font-weight: 800; font-size: 0.75rem;
  cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;
  box-shadow: 0 4px 15px rgba(0,229,255,0.3); transition: transform 0.15s ease;
}
.bldg-card-action-btn:active { transform: scale(0.97); }
`;

if (!html.includes(cssMarker)) {
  console.error('Could not find cssMarker');
  process.exit(1);
}
html = html.replace(cssMarker, cssMarker + '\n' + newCss);
console.log('Appended CSS styles successfully.');

// -------------------------------------------------------------
// 2. ADD WEATHER BAR & MASK TOGGLE IN HTML MARKUP
// -------------------------------------------------------------
const modeStripMarker = `      <button class="ar-mode-chip" id="mode-chip-camera" onclick="selectARMode('camera')">📷 Camera AR</button>
    </div>`;

const weatherBarHtml = `      <button class="ar-mode-chip" id="mode-chip-camera" onclick="selectARMode('camera')">📷 Camera AR</button>
    </div>

    <!-- Sky Atmosphere & Cyber Mask Selector Strip -->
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

if (!html.includes(modeStripMarker)) {
  console.error('Could not find modeStripMarker');
  process.exit(1);
}
html = html.replace(modeStripMarker, weatherBarHtml);
console.log('Appended weather & mask bar to HTML markup successfully.');

// -------------------------------------------------------------
// 3. ENHANCE AR BUILDING INFO CARD MARKUP
// -------------------------------------------------------------
const bldgCardOld = `    <!-- Building Info Card (Cyber City 3D / Real Map 3D tap) -->
    <div id="ar-bldg-card">
      <button class="bldg-card-close" onclick="closeBldgCard()">✕</button>
      <div id="bldg-card-title">🏢 Oakland City Hall</div>
      <div id="bldg-card-desc">Height: <strong>74m</strong> (18 floors) · Civic<br>Distance: <strong>180m</strong></div>
    </div>`;

const bldgCardNew = `    <!-- Building Info Card (Cyber City 3D / Real Map 3D tap) -->
    <div id="ar-bldg-card">
      <button class="bldg-card-close" onclick="closeBldgCard()">✕</button>
      <div id="bldg-card-mask-badge" class="bldg-card-mask-badge" style="display:none;">
        <span>🎭</span> <span id="bldg-card-mask-cat">SYNAPSE HUB</span>
      </div>
      <div id="bldg-card-title">🏢 Oakland City Hall</div>
      <div id="bldg-card-desc">Height: <strong>74m</strong> (18 floors) · Civic<br>Distance: <strong>180m</strong></div>
      <div id="bldg-card-lore" class="bldg-card-lore" style="display:none;"></div>
      <div id="bldg-card-perks" class="bldg-card-perks" style="display:none;"></div>
      <button id="bldg-card-action-btn" class="bldg-card-action-btn" onclick="checkInAtBuilding()" style="display:none;">
        <span>⚡</span> <span id="bldg-card-action-txt">Scan & Claim Cyber XP</span>
      </button>
    </div>`;

if (!html.includes(bldgCardOld)) {
  console.error('Could not find bldgCardOld');
  process.exit(1);
}
html = html.replace(bldgCardOld, bldgCardNew);
console.log('Enhanced ar-bldg-card markup successfully.');

// Write intermediate
fs.writeFileSync(indexPath, html, 'utf8');
console.log('Stage 1 (CSS & HTML Markup) written successfully. Length:', html.length);
