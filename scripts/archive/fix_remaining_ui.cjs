const fs = require('fs');
const indexPath = require('path').join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
console.log('Size before:', html.length);

// ── FIX 1: map-actions — exact text from file ─────────────────────────────────
const OLD_MAP = `<div id="map-actions">
      <button class="map-act" id="btn-radar-remask" title="Re-enable Tactical Radar Mask" onclick="reapplyRadarMask()">📡</button>
      <button class="map-act" id="btn-open-quests" title="Daily Quests & Challenges" onclick="openQuestsModal()">📜</button>
      <button class="map-act" id="btn-open-achievements" title="Achievements & Badges" onclick="openAchievementsModal()">🏆</button>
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

const NEW_MAP = `<!-- More Actions Popover -->
    <div id="more-actions-popover" style="
      display:none; position:absolute; bottom:175px; right:0; z-index:10001;
      background:rgba(10,14,23,0.97); backdrop-filter:blur(20px);
      border:1.5px solid rgba(0,229,255,0.18); border-radius:20px;
      padding:8px; width:220px; box-shadow:0 16px 48px rgba(0,0,0,0.85);
    ">
      <div style="padding:6px 10px 8px; font-size:0.62rem; font-weight:800; color:rgba(0,229,255,0.7); letter-spacing:1px; text-transform:uppercase;">More Options</div>
      <button class="more-act-row" onclick="closMorePopover();openQuestsModal()">📜 <span>Quests &amp; Challenges</span></button>
      <button class="more-act-row" id="btn-open-achievements" onclick="closMorePopover();openAchievementsModal()">🏆 <span>Achievements</span></button>
      <button class="more-act-row" id="btn-open-matches" onclick="closMorePopover();openMatchesModal()">👥 <span>Nearby Matches</span></button>
      <button class="more-act-row" id="btn-open-chat" onclick="closMorePopover();openChatModal()">💬 <span>Chat</span></button>
      <button class="more-act-row" id="btn-toggle-trail" onclick="closMorePopover();toggleWalkTrail()">👣 <span>Toggle Walk Trail</span></button>
      <button class="more-act-row" id="btn-open-golive" onclick="closMorePopover();openGoLiveModal()">🔴 <span>Go Live</span></button>
      <button class="more-act-row" id="btn-radar-remask" onclick="closMorePopover();reapplyRadarMask()">📡 <span>Radar Mask</span></button>
      <button class="more-act-row" id="btn-open-key" onclick="closMorePopover();openGoogleMapsKeyModal()">🔑 <span>Maps API Key</span></button>
      <button class="more-act-row" id="btn-open-mobile" onclick="closMorePopover();openMobileQRModal()">📱 <span>Connect Phone</span></button>
      <button class="more-act-row" id="btn-kb-help" onclick="closMorePopover();showKeyboardHelp()">⌨️ <span>Keyboard Shortcuts</span></button>
    </div>

    <div id="map-actions">
      <button class="map-act" id="btn-ar" title="AR / 3D View" onclick="toggleLiveARMode()">📷</button>
      <button class="map-act" id="btn-recenter" title="Re-center Map" onclick="recenterMap()">🎯</button>
      <button class="map-act map-act-more" id="btn-more-actions" title="More options" onclick="toggleMorePopover()">⋯</button>
    </div>`;

if (html.includes(OLD_MAP)) {
  html = html.replace(OLD_MAP, NEW_MAP);
  console.log('✅ map-actions replaced');
} else {
  console.error('❌ map-actions NOT found — trying index-based replacement');
  const idx = html.indexOf('id="map-actions"');
  if (idx > -1) {
    // Find the closing </div> after all the buttons
    let depth = 0;
    let start = idx - 5; // back to the opening <div
    // Find the actual opening tag start
    const openDiv = html.lastIndexOf('<div', idx);
    start = openDiv;
    let i = start;
    while (i < html.length) {
      if (html.substring(i, i+4) === '<div') depth++;
      else if (html.substring(i, i+6) === '</div>') {
        depth--;
        if (depth === 0) { i += 6; break; }
      }
      i++;
    }
    const oldChunk = html.substring(start, i);
    console.log('Chunk to replace length:', oldChunk.length);
    html = html.substring(0, start) + NEW_MAP + html.substring(i);
    console.log('✅ map-actions replaced via index method');
  }
}

// ── FIX 2: bottom-nav — exact text from file ──────────────────────────────────
const OLD_NAV = `<nav id="bottom-nav">
    <div class="nb active" id="nb-map" onclick="document.querySelectorAll('.nb').forEach(e=>e.classList.remove('active')); this.classList.add('active');"><span class="nb-icon">🗺️</span><span>Map</span></div>
    <div class="nb" id="nb-discover" onclick="openAmbitionModal()"><span class="nb-icon">🔍</span><span>Discover</span></div>
    <div class="nb" id="nb-quests" onclick="openQuestsModal()"><span class="nb-icon">📜</span><span>Quests</span></div>
    <div class="nb" id="nb-achievements" onclick="openAchievementsModal()"><span class="nb-icon">🏆</span><span>Badges</span></div>
    <div class="nb" id="nb-universe" onclick="openUniversePanel()"><span class="nb-icon">🌐</span><span>Universe</span></div>
    <div class="nb" id="nb-social" onclick="openSocialHub()"><span class="nb-icon">💬</span><span>Social</span></div>
  </nav>`;

const NEW_NAV = `<nav id="bottom-nav">
    <div class="nb active" id="nb-map" onclick="nbActivate(this)"><span class="nb-icon">🗺️</span><span>Map</span></div>
    <div class="nb" id="nb-discover" onclick="nbActivate(this);openAmbitionModal()"><span class="nb-icon">🔭</span><span>Explore</span></div>
    <div class="nb" id="nb-quests" onclick="nbActivate(this);openQuestsModal()"><span class="nb-icon">📜</span><span>Quests</span></div>
    <div class="nb" id="nb-social" onclick="nbActivate(this);openSocialHub()"><span class="nb-icon">👥</span><span>Social</span></div>
    <div class="nb" id="nb-profile" onclick="nbActivate(this);openProfileMenu()"><span class="nb-icon">👤</span><span>You</span></div>
  </nav>`;

if (html.includes(OLD_NAV)) {
  html = html.replace(OLD_NAV, NEW_NAV);
  console.log('✅ bottom-nav replaced');
} else {
  console.error('❌ bottom-nav NOT found — trying index-based replacement');
  const idx = html.indexOf('id="bottom-nav"');
  if (idx > -1) {
    const navOpen = html.lastIndexOf('<nav', idx);
    const navClose = html.indexOf('</nav>', idx) + 6;
    console.log('Nav from', navOpen, 'to', navClose);
    html = html.substring(0, navOpen) + NEW_NAV + html.substring(navClose);
    console.log('✅ bottom-nav replaced via index method');
  }
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('✅ Saved. New size:', fs.statSync(indexPath).size);
