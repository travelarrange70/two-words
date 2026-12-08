const fs = require('fs');
let html = fs.readFileSync('c:/Users/x/Desktop/TwoWords/index.html', 'utf8');

// 1. Ensure CSS link in <head>
if (!html.includes('css/mmo-gameview.css')) {
  html = html.replace('</head>', '  <link rel="stylesheet" href="css/mmo-gameview.css" />\n  <script src="js/mmoGameViewEngine.js"></script>\n</head>');
}

// 2. Ensure Screen Vignette & Zone Banner right after <body>
const vignetteAndBanner = `
  <!-- MMORPG Diegetic Screen Vignette Flash -->
  <div id="mmo-vignette"></div>

  <!-- MMORPG Zone Arrival Banner -->
  <div id="mmo-zone-banner">
    <div class="mmo-zone-crest">⚔️</div>
    <div class="mmo-zone-title">District of Port Bay</div>
    <div class="mmo-zone-subtitle">Contested Territory · Faction Safe Haven</div>
  </div>
`;
if (!html.includes('id="mmo-vignette"')) {
  html = html.replace('<body>', '<body>\n' + vignetteAndBanner);
}

// 3. Ensure Living Lore Journal Modal with tabs before </body>
const loreJournalModal = `
  <!-- Living Lore & Quest Journal Modal -->
  <div id="mmo-journal-modal">
    <div class="mmo-journal-book">
      <div class="mmo-journal-header">
        <div class="mmo-journal-title">📜 Chronicle of the Two Words</div>
        <button onclick="window.MMORPGGameView.closeLoreJournal()" style="width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:#fff;cursor:pointer;">✕</button>
      </div>
      <div class="mmo-journal-tabs">
        <button class="mmo-journal-tab active" onclick="window.MMORPGGameView.switchJournalTab('quests', this)">Active Quests</button>
        <button class="mmo-journal-tab" onclick="window.MMORPGGameView.switchJournalTab('showcase', this)">MMORPG Visual Showcase & Guides 🎬</button>
        <button class="mmo-journal-tab" onclick="window.MMORPGGameView.switchJournalTab('lore', this)">District Lore</button>
        <button class="mmo-journal-tab" onclick="window.MMORPGGameView.switchJournalTab('factions', this)">Faction Bounties</button>
      </div>
      <div class="mmo-journal-body" id="mmo-journal-content">
        <div class="mmo-lore-card">
          <div class="mmo-lore-title">Main Storyline: The Pathfinder's Oath</div>
          <div class="mmo-lore-meta">Chapter II · District of Port Bay · Issued by Kaelen Voss</div>
          <p>The ancient shipping channels of Oakland whisper forgotten coordinate truths. Explore the waterfront waterways to recover the Dead Man's Golden Astrolabe and align your Two Words with the horizon.</p>
        </div>
        <div class="mmo-lore-card">
          <div class="mmo-lore-title">Alchemist's Whispers: Pulse of the Tide</div>
          <div class="mmo-lore-meta">Side Quest · Issued by Lyra Chen</div>
          <p>Every step across these streets vibrates the atmospheric sky dome. Collect 3 sunlit orbs to empower the Tide Restoration incantation.</p>
        </div>
      </div>
    </div>
  </div>
`;
if (!html.includes('id="mmo-journal-modal"')) {
  html = html.replace('</body>', loreJournalModal + '\n</body>');
}

fs.writeFileSync('c:/Users/x/Desktop/TwoWords/index.html', html, 'utf8');
console.log('Successfully installed complete Journal modal, tabs, vignettes, and banners in index.html!');
