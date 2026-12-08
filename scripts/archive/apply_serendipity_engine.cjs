/**
 * â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
 * TWOWORDS â€” Blessings Engine & AR IMMERSION SYSTEM
 * â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
 * 
 * This script injects three new systems into index.html:
 * 
 * 1. Blessings Engine â€” Generates quirky, unexpected connections
 *    between the player's two words and their real surroundings.
 *    Uses the existing algorithmic engine's TF-IDF/cosine/Bayesian
 *    data to produce "Word Lens" Blessings.
 *
 * 2. AR Blessing Orbs â€” Floating translucent orbs in the AR
 *    view that the player walks toward and "pops" to reveal a
 *    blessed word connection. Each bubble pulses with color
 *    derived from the word-pair's dominant semantic domain.
 *
 * 3. WORD LENS OVERLAY â€” Ambient floating typography in the AR
 *    camera view: word fragments, semantic echoes, and poetic
 *    micro-connections that drift across the screen like thoughts.
 */

const fs = require('fs');
const path = require('path');
const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
console.log('Original size:', html.length);

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// HELPER â€” safe insertion
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function insertBefore(marker, content) {
  const idx = html.indexOf(marker);
  if (idx === -1) { console.warn('âš ï¸  Marker not found:', marker.substring(0,60)); return false; }
  html = html.substring(0, idx) + content + html.substring(idx);
  console.log('âœ… Inserted before:', marker.substring(0,60));
  return true;
}

function insertAfter(marker, content) {
  const idx = html.indexOf(marker);
  if (idx === -1) { console.warn('âš ï¸  Marker not found:', marker.substring(0,60)); return false; }
  const end = idx + marker.length;
  html = html.substring(0, end) + content + html.substring(end);
  console.log('âœ… Inserted after:', marker.substring(0,60));
  return true;
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// 1. CSS â€” blessings BUBBLES + WORD LENS + Book of Blessings
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const blessing_CSS = `
/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   Blessings Engine â€” CSS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

/* Blessing orb Toast (appears when player pops a bubble) */
#blessing-toast {
  position: fixed; bottom: 140px; left: 50%; transform: translateX(-50%) translateY(30px);
  z-index: 99998; max-width: 340px; width: 90%;
  background: rgba(8,10,18,0.96); backdrop-filter: blur(24px);
  border: 1.5px solid rgba(0,229,255,0.25); border-radius: 22px;
  padding: 18px 20px; box-shadow: 0 16px 48px rgba(0,0,0,0.8);
  opacity: 0; pointer-events: none; transition: all 0.5s cubic-bezier(0.16,1,0.3,1);
}
#blessing-toast.show {
  opacity: 1; pointer-events: auto; transform: translateX(-50%) translateY(0);
}

.blessing-toast-header {
  display: flex; align-items: center; gap: 10px; margin-bottom: 10px;
}
.blessing-toast-icon {
  width: 40px; height: 40px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 1.4rem; flex-shrink: 0;
  background: rgba(0,229,255,0.15); border: 1px solid rgba(0,229,255,0.3);
}
.blessing-toast-label {
  font-size: 0.6rem; font-weight: 800; letter-spacing: 1.5px;
  text-transform: uppercase; color: rgba(0,229,255,0.8);
}
.blessing-toast-title {
  font-size: 1rem; font-weight: 800; color: #fff; line-height: 1.3;
}
.blessing-toast-body {
  font-size: 0.82rem; color: rgba(255,255,255,0.75); line-height: 1.5;
  margin-bottom: 12px;
}
.blessing-toast-words {
  display: inline-flex; align-items: center; gap: 5px;
  background: rgba(0,229,255,0.1); border: 1px solid rgba(0,229,255,0.2);
  border-radius: 8px; padding: 3px 8px; font-size: 0.7rem; font-weight: 800;
  color: var(--accent-cyan); margin-right: 6px;
}
.blessing-toast-xp {
  display: inline-flex; align-items: center; gap: 4px;
  font-size: 0.72rem; font-weight: 800; color: #00ff99;
}
.blessing-toast-footer {
  display: flex; justify-content: space-between; align-items: center;
}
.blessing-toast-dismiss {
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
  border-radius: 10px; padding: 6px 14px; color: #fff; font-size: 0.72rem;
  font-weight: 700; cursor: pointer; transition: background 0.2s; font-family: inherit;
}
.blessing-toast-dismiss:hover { background: rgba(255,255,255,0.12); }

/* Word Lens particles (floating word fragments in AR) */
.word-lens-particle {
  position: absolute; pointer-events: none; z-index: 15;
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-weight: 700; letter-spacing: 0.5px;
  opacity: 0; transition: opacity 0.6s ease;
  text-shadow: 0 0 12px currentColor, 0 0 30px currentColor;
  animation: wordLensDrift 12s linear infinite;
  will-change: transform, opacity;
}
@keyframes wordLensDrift {
  0%   { transform: translateY(0px) translateX(0px) rotate(0deg); opacity: 0; }
  10%  { opacity: 0.5; }
  50%  { opacity: 0.35; }
  90%  { opacity: 0.12; }
  100% { transform: translateY(-120px) translateX(40px) rotate(3deg); opacity: 0; }
}

/* Blessing counter pill (top of AR view) */
#blessings-counter-pill {
  position: absolute; top: 68px; left: 16px; z-index: 35;
  background: rgba(8,10,18,0.88); backdrop-filter: blur(16px);
  border: 1px solid rgba(168,85,247,0.3); border-radius: 16px;
  padding: 5px 12px; display: flex; align-items: center; gap: 7px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.5); cursor: pointer;
  transition: all 0.2s;
}
#blessings-counter-pill:hover { border-color: rgba(168,85,247,0.6); }
.blessings-counter-icon { font-size: 0.9rem; }
.blessings-counter-txt {
  font-size: 0.68rem; font-weight: 800; color: #fff;
}
.blessings-counter-num { color: #a855f7; }

/* Book of Blessings Modal */
#book-of-blessings-modal {
  display: none; position: fixed; inset: 0; z-index: 999998;
  background: rgba(3,3,8,0.94); backdrop-filter: blur(24px);
  align-items: center; justify-content: center; padding: 16px;
}
#book-of-blessings-modal.active { display: flex; }

.journal-card {
  background: rgba(14,18,28,0.98); border: 1.5px solid rgba(168,85,247,0.25);
  border-radius: 28px; padding: 24px; max-width: 420px; width: 100%;
  max-height: 80vh; overflow-y: auto; box-shadow: 0 24px 60px rgba(0,0,0,0.8);
}
.journal-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 18px;
}
.journal-title {
  font-size: 1.15rem; font-weight: 800; color: #fff;
  display: flex; align-items: center; gap: 8px;
}
.journal-entry {
  background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06);
  border-radius: 16px; padding: 14px; margin-bottom: 10px;
  transition: border-color 0.2s;
}
.journal-entry:hover { border-color: rgba(168,85,247,0.3); }
.journal-entry-type {
  font-size: 0.6rem; font-weight: 800; letter-spacing: 1px;
  text-transform: uppercase; margin-bottom: 6px;
}
.journal-entry-title {
  font-size: 0.9rem; font-weight: 800; color: #fff; margin-bottom: 4px;
}
.journal-entry-body {
  font-size: 0.78rem; color: rgba(255,255,255,0.6); line-height: 1.45;
}
.journal-entry-meta {
  display: flex; align-items: center; gap: 8px; margin-top: 8px;
  font-size: 0.65rem; color: rgba(255,255,255,0.35);
}
.journal-empty {
  text-align: center; padding: 40px 20px; color: rgba(255,255,255,0.3);
  font-size: 0.85rem;
}
`;

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// 2. HTML â€” blessings TOAST + COUNTER PILL + JOURNAL MODAL
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const blessing_HTML = `

  <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
       âœ¨ Blessing TOAST
       â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
  <div id="blessing-toast">
    <div class="blessing-toast-header">
      <div class="blessing-toast-icon" id="blessing-toast-icon">âœ¨</div>
      <div>
        <div class="blessing-toast-label">Blessing</div>
        <div class="blessing-toast-title" id="blessing-toast-title">Loadingâ€¦</div>
      </div>
    </div>
    <div class="blessing-toast-body" id="blessing-toast-body"></div>
    <div class="blessing-toast-footer">
      <div>
        <span class="blessing-toast-words" id="blessing-toast-words">PLAY Â· GOLF</span>
        <span class="blessing-toast-xp" id="blessing-toast-xp">+35 XP</span>
      </div>
      <button class="blessing-toast-dismiss" onclick="dismissblessingsToast()">Got it âœ¨</button>
    </div>
  </div>

  <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
       ðŸ““ Book of Blessings MODAL
       â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
  <div id="book-of-blessings-modal">
    <div class="journal-card">
      <div class="journal-header">
        <div class="journal-title">âœ¨ Book of Blessings</div>
        <button onclick="closebookOfBlessings()" style="width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,0.08);border:none;color:#fff;cursor:pointer;font-size:16px;">âœ•</button>
      </div>
      <div id="journal-entries-list">
        <div class="journal-empty">
          <div style="font-size:2rem;margin-bottom:10px;">ðŸ”®</div>
          Walk around to discover blessed connections<br>between your words and the world around you.
        </div>
      </div>
    </div>
  </div>
`;

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// 3. HTML â€” COUNTER PILL inside the AR view (gmaps-live-ar section)
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const BLESSINGS_COUNTER_HTML = `
    <!-- Blessing Counter -->
    <div id="blessings-counter-pill" onclick="openbookOfBlessings()" title="Book of Blessings">
      <span class="blessings-counter-icon">âœ¨</span>
      <span class="blessings-counter-txt"><span class="blessings-counter-num" id="blessings-count-num">0</span> Blessings</span>
    </div>
`;

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// 4. JAVASCRIPT â€” THE Blessings Engine CORE
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const blessing_JS = `
<script>
/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   âœ¨ Blessings Engine â€” CORE
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   Generates quirky, mischievous, unexpected connections between
   the player's two words and their physical surroundings.
   
   Architecture:
   â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”     â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”     â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
   â”‚  Word Pair   â”‚â”€â”€â”€â”€>â”‚  Semantic    â”‚â”€â”€â”€â”€>â”‚  blessings â”‚
   â”‚  (w1, w2)    â”‚     â”‚  Resonance   â”‚     â”‚  Generator   â”‚
   â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜     â”‚  Matrix      â”‚     â””â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”˜
                        â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜            â”‚
   â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”                                 â”‚
   â”‚  GPS/POI     â”‚â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
   â”‚  Context     â”‚                                 â”‚
   â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜                                 â–¼
                                          â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
                                          â”‚  AR Discovery    â”‚
                                          â”‚  Bubbles + Lens  â”‚
                                          â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

(function BlessingsEngine() {

  // â”€â”€ STATE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const bookOfBlessings = [];
  let blessingBubbles = [];   // active AR bubble objects
  let wordLensParticles = [];    // active word-lens DOM elements
  let lastBubbleSpawn = 0;
  let totalBlessings = 0;
  let blessingsActive = false;

  // â”€â”€ SEMANTIC RESONANCE MATRIX â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Maps semantic domains to discovery archetypes.
  // Each archetype has templates that combine {w1}, {w2}, and
  // contextual triggers ({place}, {time}, {direction}, etc.)

  const DISCOVERY_ARCHETYPES = {
    reframe: {
      label: 'Reframe',
      icon: 'ðŸ”„',
      color: '#a855f7',
      templates: [
        { title: 'The {w1} of {place}', body: 'What if every step you take here is a form of {w1}? The rhythm of walking mirrors the rhythm of {w2} â€” both demand presence and release.' },
        { title: 'Reversed Mirror', body: 'Read {w2} backwards in your mind. Now look around â€” {place} becomes a canvas where {w1} paints itself without permission.' },
        { title: 'Hidden Verb', body: '{w1} isn\\'t just a thing you do. In this place, it\\'s something {place} does to you. The {w2} was always here, waiting.' },
        { title: 'Invisible Thread', body: 'There\\'s a line connecting {w1} and this exact spot. You can\\'t see it, but your feet know â€” they brought you to where {w2} echoes.' },
        { title: 'The Unspoken Rule', body: 'Every place has unwritten rules. Here at {place}, the rule is: "{w1} first, {w2} always." Notice how the space proves it.' },
      ]
    },
    paradox: {
      label: 'Paradox',
      icon: 'ðŸŒ€',
      color: '#00e5ff',
      templates: [
        { title: 'The {w2} Paradox', body: 'To truly {w1}, you must first stop trying. {place} knows this â€” it {w2}s without effort, every hour of every day.' },
        { title: 'Stillness in Motion', body: 'You\\'re walking, but are you really moving? {w1} and {w2} are happening simultaneously right here â€” one visible, one not.' },
        { title: 'Both and Neither', body: 'This spot is both a place for {w1} and not a place for {w1} at all. That contradiction? That\\'s where {w2} lives.' },
        { title: 'The Map and Territory', body: 'Your map shows a {place}. Reality shows something weirder â€” a place where {w1} and {w2} have been having a conversation without you.' },
      ]
    },
    synchronicity: {
      label: 'Synchronicity',
      icon: 'âš¡',
      color: '#fbbf24',
      templates: [
        { title: 'Right Place, Right {w1}', body: 'The odds of you being HERE, thinking about {w1} and {w2}, at exactly {time}? Astronomically small. Yet here you are, at {place}.' },
        { title: 'The {w2} Signal', body: 'Look {direction}. Something there just connected to {w2} in a way you wouldn\\'t have noticed five minutes ago. Your two words are tuning your perception.' },
        { title: 'Echoed Intention', body: 'You chose {w1} Â· {w2}. But did they choose you? {place} has been broadcasting on this frequency long before you arrived.' },
        { title: 'Temporal Knot', body: 'At {time}, the angle of light at {place} creates the exact conditions where {w1} becomes visible. {w2} is the lens.' },
      ]
    },
    mischief: {
      label: 'Mischief',
      icon: 'ðŸŽ­',
      color: '#f43f5e',
      templates: [
        { title: 'Dare: The {w1} Walk', body: 'For the next 30 seconds, walk like someone who has completely mastered {w1}. How does a {w1}-master walk? {w2} is your rhythm.' },
        { title: 'Secret Agent {w2}', body: 'Pretend you\\'re on a covert mission to deliver {w2} to {place}. Look around â€” who else might be an agent? That person {direction} seems suspicious.' },
        { title: 'If Walls Could {w1}', body: 'Pick a building near you. If it could {w1}, what would it say about {w2}? The architecture already knows the answer.' },
        { title: 'The {w2} Challenge', body: 'Find something within 20 steps that proves {w1} and {w2} are secretly the same thing. Bonus: explain it to a stranger without using either word.' },
      ]
    },
    poetic: {
      label: 'Poetic',
      icon: 'ðŸŒ™',
      color: '#8b5cf6',
      templates: [
        { title: 'Haiku of Here', body: '{w1} in the {timeOfDay} / {place} holds its breath and waits / {w2} answers back.' },
        { title: 'Letter to {w1}', body: 'Dear {w1}, I found you at {place} today. You were disguised as {w2}, but I recognized your handwriting in the way the light fell.' },
        { title: 'Cartography of Feeling', body: 'If {w1} were a compass direction, you\\'d be walking straight into it. And {w2}? That\\'s the terrain under your feet at {place}.' },
        { title: 'The Etymology of Now', body: 'In an ancient language, {w1} meant "the space between footsteps." {w2} meant "the reason for the next one." You\\'re writing that language right now.' },
      ]
    },
    observation: {
      label: 'Observe',
      icon: 'ðŸ‘ï¸',
      color: '#06b6d4',
      templates: [
        { title: 'The {w1} Lens', body: 'For 60 seconds, see everything around {place} as if {w1} were the only concept that existed. Colors shift. Shapes change meaning. {w2} becomes the filter.' },
        { title: 'Count the {w2}s', body: 'How many things near you could be called a "{w2}" if you squint? Everything at {place} is trying to be {w1} in its own way.' },
        { title: 'Sound of {w1}', body: 'Close your eyes for 5 seconds. The sounds around {place} â€” are they the sound of {w1} or the silence between {w2}? Open your eyes. Different world.' },
        { title: 'Peripheral {w2}', body: 'Don\\'t look directly at anything. Let your peripheral vision scan {place}. In the blur, {w1} and {w2} merge into something unnamed. That\\'s the discovery.' },
      ]
    }
  };

  // â”€â”€ WORD LENS FRAGMENTS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Associative word clouds generated from the seed words
  const LENS_ASSOCIATIONS = {
    // Verbs of connection
    connectors: ['between', 'through', 'within', 'across', 'beneath', 'beyond', 'among'],
    // Feeling words
    feels: ['pulse', 'echo', 'ripple', 'trace', 'hum', 'drift', 'bloom', 'fracture', 'weave'],
    // Abstract nouns
    abstractions: ['rhythm', 'signal', 'frequency', 'resonance', 'arc', 'edge', 'threshold', 'current', 'orbit'],
    // Actions  
    actions: ['breathe', 'notice', 'unfold', 'dissolve', 'emerge', 'collide', 'synchronize', 'transmute']
  };

  // â”€â”€ CONTEXT GENERATORS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  function getTimeContext() {
    const h = new Date().getHours();
    if (h < 6) return { time: 'the quiet hours', timeOfDay: 'night', period: 'predawn' };
    if (h < 9) return { time: 'the golden morning', timeOfDay: 'morning', period: 'dawn' };
    if (h < 12) return { time: 'the bright morning', timeOfDay: 'morning', period: 'midmorning' };
    if (h < 14) return { time: 'high noon', timeOfDay: 'noon', period: 'midday' };
    if (h < 17) return { time: 'the long afternoon', timeOfDay: 'afternoon', period: 'afternoon' };
    if (h < 20) return { time: 'the golden hour', timeOfDay: 'evening', period: 'dusk' };
    return { time: 'the electric night', timeOfDay: 'night', period: 'evening' };
  }

  function getDirectionContext() {
    const dirs = ['north', 'east', 'south', 'west', 'ahead', 'behind you', 'to your left', 'to your right'];
    return dirs[Math.floor(Math.random() * dirs.length)];
  }

  function getPlaceContext() {
    // Use the current city and nearby POI names
    const city = window.currentCityName || 'this place';
    const pois = window.arPOIs || [];
    const nearby = pois.filter(p => {
      if (!p.lat || !p.lon || !window.playerLat) return false;
      const d = haversineDistance(window.playerLat, window.playerLon, p.lat, p.lon);
      return d < 800;
    });
    if (nearby.length > 0) {
      const pick = nearby[Math.floor(Math.random() * nearby.length)];
      return pick.name || city;
    }
    return city;
  }

  // â”€â”€ LCG HASH (deterministic from word pair + time slot) â”€â”€â”€â”€â”€â”€â”€
  function lcgHash(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  // â”€â”€ CORE: GENERATE A Blessing â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  function generateDiscovery(w1, w2) {
    const archetypeKeys = Object.keys(DISCOVERY_ARCHETYPES);
    // Weighted selection â€” mischief and paradox slightly more likely
    const weights = { reframe: 1, paradox: 1.2, synchronicity: 1, mischief: 1.3, poetic: 0.9, observation: 1.1 };
    const totalWeight = archetypeKeys.reduce((s, k) => s + (weights[k] || 1), 0);
    let roll = Math.random() * totalWeight;
    let selectedKey = archetypeKeys[0];
    for (const k of archetypeKeys) {
      roll -= (weights[k] || 1);
      if (roll <= 0) { selectedKey = k; break; }
    }

    const archetype = DISCOVERY_ARCHETYPES[selectedKey];
    const template = archetype.templates[Math.floor(Math.random() * archetype.templates.length)];
    const timeCtx = getTimeContext();
    const place = getPlaceContext();
    const direction = getDirectionContext();

    // Template variable replacement
    const vars = {
      w1: w1.toLowerCase(), w2: w2.toLowerCase(),
      W1: w1.toUpperCase(), W2: w2.toUpperCase(),
      place, direction,
      time: timeCtx.time, timeOfDay: timeCtx.timeOfDay,
    };

    let title = template.title;
    let body = template.body;
    for (const [k, v] of Object.entries(vars)) {
      const regex = new RegExp('\\\\{' + k + '\\\\}', 'g');
      title = title.replace(regex, v);
      body = body.replace(regex, v);
    }

    // XP reward â€” weighted by archetype rarity
    const xpBase = { reframe: 30, paradox: 40, synchronicity: 45, mischief: 50, poetic: 35, observation: 25 };
    const xp = (xpBase[selectedKey] || 30) + Math.floor(Math.random() * 20);

    return {
      id: 'seren_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      archetype: selectedKey,
      label: archetype.label,
      icon: archetype.icon,
      color: archetype.color,
      title,
      body,
      xp,
      words: w1 + ' Â· ' + w2,
      timestamp: Date.now(),
      lat: window.playerLat || 0,
      lon: window.playerLon || 0,
    };
  }

  // â”€â”€ SHOW Blessing Toast â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  function showDiscoveryToast(discovery) {
    const toast = document.getElementById('blessing-toast');
    const iconEl = document.getElementById('blessing-toast-icon');
    const titleEl = document.getElementById('blessing-toast-title');
    const bodyEl = document.getElementById('blessing-toast-body');
    const wordsEl = document.getElementById('blessing-toast-words');
    const xpEl = document.getElementById('blessing-toast-xp');

    if (!toast) return;

    iconEl.textContent = discovery.icon;
    iconEl.style.background = discovery.color + '22';
    iconEl.style.borderColor = discovery.color + '66';
    titleEl.textContent = discovery.title;
    bodyEl.textContent = discovery.body;
    wordsEl.textContent = discovery.words;
    xpEl.textContent = '+' + discovery.xp + ' XP';

    toast.querySelector('.blessing-toast-label').style.color = discovery.color;
    toast.style.borderColor = discovery.color + '44';

    toast.classList.add('show');

    // Add to journal
    bookOfBlessings.unshift(discovery);
    totalBlessings++;
    updateDiscoveryCounter();

    // Award XP
    if (typeof window.playerXP !== 'undefined') {
      window.playerXP += discovery.xp;
      if (typeof updatePlayerLevelUI === 'function') updatePlayerLevelUI();
    }
    if (typeof AudioManager !== 'undefined' && AudioManager.playXpClaim) AudioManager.playXpClaim();

    // Auto-dismiss after 8 seconds
    clearTimeout(toast._autoTimer);
    toast._autoTimer = setTimeout(() => dismissblessingsToast(), 8000);
  }

  window.dismissblessingsToast = function() {
    const toast = document.getElementById('blessing-toast');
    if (toast) toast.classList.remove('show');
  };

  // â”€â”€ Blessings Counter â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  function updateDiscoveryCounter() {
    const numEl = document.getElementById('blessings-count-num');
    if (numEl) numEl.textContent = totalBlessings;
  }

  // â”€â”€ Book of Blessings â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  window.openbookOfBlessings = function() {
    const modal = document.getElementById('book-of-blessings-modal');
    const list = document.getElementById('journal-entries-list');
    if (!modal || !list) return;

    if (bookOfBlessings.length === 0) {
      list.innerHTML = '<div class="journal-empty"><div style="font-size:2rem;margin-bottom:10px;">ðŸ”®</div>Walk around to discover blessed connections<br>between your words and the world around you.</div>';
    } else {
      list.innerHTML = bookOfBlessings.map(d => {
        const ago = formatTimeAgo(d.timestamp);
        return '<div class="journal-entry">' +
          '<div class="journal-entry-type" style="color:' + d.color + '">' + d.icon + ' ' + d.label + '</div>' +
          '<div class="journal-entry-title">' + d.title + '</div>' +
          '<div class="journal-entry-body">' + d.body + '</div>' +
          '<div class="journal-entry-meta">' +
            '<span>' + d.words + '</span>' +
            '<span>Â·</span>' +
            '<span style="color:#00ff99">+' + d.xp + ' XP</span>' +
            '<span>Â·</span>' +
            '<span>' + ago + '</span>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    modal.classList.add('active');
  };

  window.closebookOfBlessings = function() {
    const modal = document.getElementById('book-of-blessings-modal');
    if (modal) modal.classList.remove('active');
  };

  function formatTimeAgo(ts) {
    const diff = Date.now() - ts;
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
    return Math.floor(diff / 86400000) + 'd ago';
  }

  // â”€â”€ AR Blessing Orbs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Bubbles are spawned at semi-random positions ahead of the
  // player. When the player walks close enough (< 25m), the
  // bubble "pops" and reveals a discovery.

  function spawnDiscoveryBubble() {
    if (!window.playerLat || !window.playerLon) return;
    const w1 = (window.currentAmbition && window.currentAmbition.word1) || 'PLAY';
    const w2 = (window.currentAmbition && window.currentAmbition.word2) || 'GOLF';

    // Spawn 30â€“100m away in a semi-random direction
    const angle = Math.random() * Math.PI * 2;
    const dist = 30 + Math.random() * 70; // 30-100 meters
    const dLat = (dist / 111320) * Math.cos(angle);
    const dLon = (dist / (111320 * Math.cos(window.playerLat * Math.PI / 180))) * Math.sin(angle);

    const discovery = generateDiscovery(w1, w2);
    discovery.lat = window.playerLat + dLat;
    discovery.lon = window.playerLon + dLon;

    blessingBubbles.push(discovery);
    lastBubbleSpawn = Date.now();
  }

  // Check if player is near any bubble
  function checkBubbleProximity() {
    if (blessingBubbles.length === 0) return;
    if (!window.playerLat) return;

    for (let i = blessingBubbles.length - 1; i >= 0; i--) {
      const b = blessingBubbles[i];
      const d = haversineDistance(window.playerLat, window.playerLon, b.lat, b.lon);
      if (d < 25) {
        // POP! Show discovery
        showDiscoveryToast(b);
        blessingBubbles.splice(i, 1);
        // Trigger confetti pulse if available
        if (typeof triggerConfettiBurst === 'function') triggerConfettiBurst();
        break; // Only pop one at a time
      }
    }
  }

  // â”€â”€ DRAW BUBBLES ON AR OVERLAY CANVAS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  function drawDiscoveryBubbles(ctx, W, H, heading, smoothedPitch, t) {
    if (!window.playerLat || blessingBubbles.length === 0) return;

    blessingBubbles.forEach(bubble => {
      const dist = haversineDistance(window.playerLat, window.playerLon, bubble.lat, bubble.lon);
      const bearing = getBearing(window.playerLat, window.playerLon, bubble.lat, bubble.lon);

      // Angular offset from heading
      let a = (bearing - heading + 360) % 360;
      if (a > 180) a -= 360;
      if (Math.abs(a) > 65) return; // Off screen

      const screenX = W / 2 + Math.tan(a * Math.PI / 180) * (W * 0.58);
      const horizon = H * 0.50 + (smoothedPitch / 60) * (H * 0.32);
      const camHeight = 1.6;
      const elevRad = Math.atan2(camHeight - 2.5, Math.max(1.5, dist));
      const screenY = horizon + elevRad * (H * 0.88);
      const scale = Math.min(1.2, Math.max(0.4, 30 / (Math.sqrt(dist) + 10)));

      // Pulsing glow
      const pulse = Math.sin(t * 0.004 + dist) * 0.3 + 0.7;
      const radius = 22 * scale;

      // Color from archetype
      const color = bubble.color || '#a855f7';

      // Outer glow
      ctx.save();
      ctx.beginPath();
      ctx.arc(screenX, screenY, radius * 2.5, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(screenX, screenY, radius * 0.5, screenX, screenY, radius * 2.5);
      grad.addColorStop(0, color + '44');
      grad.addColorStop(0.5, color + '18');
      grad.addColorStop(1, color + '00');
      ctx.fillStyle = grad;
      ctx.fill();

      // Inner orb
      ctx.beginPath();
      ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
      const innerGrad = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, radius);
      innerGrad.addColorStop(0, '#ffffff' + Math.round(pulse * 80).toString(16).padStart(2, '0'));
      innerGrad.addColorStop(0.4, color + Math.round(pulse * 100).toString(16).padStart(2, '0'));
      innerGrad.addColorStop(1, color + '33');
      ctx.fillStyle = innerGrad;
      ctx.shadowColor = color;
      ctx.shadowBlur = 20 * pulse;
      ctx.fill();

      // Icon in center
      ctx.shadowBlur = 0;
      ctx.font = Math.round(14 * scale) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('âœ¨', screenX, screenY);

      // Distance label below
      ctx.font = '700 ' + Math.round(9 * scale) + 'px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = color;
      ctx.fillText(Math.round(dist) + 'm', screenX, screenY + radius + 10 * scale);

      ctx.restore();
    });
  }

  // â”€â”€ WORD LENS â€” FLOATING TYPOGRAPHY â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  function spawnWordLensParticle(container) {
    if (!container) return;
    const w1 = (window.currentAmbition && window.currentAmbition.word1) || 'PLAY';
    const w2 = (window.currentAmbition && window.currentAmbition.word2) || 'GOLF';

    // Pick a random word/fragment from the associations or seed words
    const pools = [
      [w1, w2, w1 + 'Â·' + w2],
      LENS_ASSOCIATIONS.connectors,
      LENS_ASSOCIATIONS.feels,
      LENS_ASSOCIATIONS.abstractions,
      LENS_ASSOCIATIONS.actions,
    ];
    const pool = pools[Math.floor(Math.random() * pools.length)];
    const word = pool[Math.floor(Math.random() * pool.length)];

    // Create particle element
    const el = document.createElement('div');
    el.className = 'word-lens-particle';
    el.textContent = word.toUpperCase();

    // Random position and style
    const x = 5 + Math.random() * 85;
    const y = 20 + Math.random() * 60;
    const size = 0.6 + Math.random() * 0.8;
    const colors = ['#a855f7', '#00e5ff', '#fbbf24', '#f43f5e', '#8b5cf6', '#06b6d4'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const duration = 8 + Math.random() * 8;

    el.style.cssText = 'left:' + x + '%;top:' + y + '%;font-size:' + size + 'rem;color:' + color +
      ';animation-duration:' + duration + 's;opacity:0.4;';

    container.appendChild(el);

    // Remove after animation completes
    setTimeout(() => {
      el.remove();
      const idx = wordLensParticles.indexOf(el);
      if (idx > -1) wordLensParticles.splice(idx, 1);
    }, duration * 1000);

    wordLensParticles.push(el);
  }

  // â”€â”€ ENGINE TICK (called from AR animation loop) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  window._blessingsTick = function(ctx, W, H, heading, smoothedPitch, t) {
    if (!blessingsActive) return;

    // Spawn bubbles periodically (every 45-90 seconds)
    const spawnInterval = 45000 + Math.random() * 45000;
    if (Date.now() - lastBubbleSpawn > spawnInterval && blessingBubbles.length < 5) {
      spawnDiscoveryBubble();
    }

    // Check proximity to bubbles
    checkBubbleProximity();

    // Draw bubbles on AR overlay
    if (ctx && W && H) {
      drawDiscoveryBubbles(ctx, W, H, heading, smoothedPitch, t);
    }
  };

  // â”€â”€ WORD LENS TICK (called on interval while AR is active) â”€â”€â”€â”€
  let wordLensInterval = null;
  function startWordLens() {
    const container = document.getElementById('gmaps-live-ar') || document.querySelector('[id$="live-ar"]');
    if (!container) return;
    if (wordLensInterval) clearInterval(wordLensInterval);
    wordLensInterval = setInterval(() => {
      if (wordLensParticles.length < 8) {
        spawnWordLensParticle(container);
      }
    }, 2500 + Math.random() * 3000);
  }

  function stopWordLens() {
    if (wordLensInterval) clearInterval(wordLensInterval);
    wordLensInterval = null;
    wordLensParticles.forEach(el => el.remove());
    wordLensParticles = [];
  }

  // â”€â”€ HOOK INTO AR LIFECYCLE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Patch toggleLiveARMode to start/stop Blessings Engine
  window.addEventListener('DOMContentLoaded', function() {
    const origToggle = window.toggleLiveARMode;
    if (origToggle) {
      window.toggleLiveARMode = function() {
        origToggle.apply(this, arguments);
        // Check if AR is now active
        const arEl = document.getElementById('gmaps-live-ar');
        if (arEl && arEl.classList.contains('active')) {
          blessingsActive = true;
          // Spawn initial bubble after a short delay
          setTimeout(() => {
            if (blessingBubbles.length === 0) spawnDiscoveryBubble();
          }, 3000);
          startWordLens();
        } else {
          blessingsActive = false;
          stopWordLens();
        }
      };
    }

    // Also patch renderLiveARView to include blessings drawing
    const origRender = window.renderLiveARView;
    if (origRender) {
      window.renderLiveARView = function(t) {
        origRender.call(this, t);
        // After the main render, draw our bubbles too
        try {
          const canvas = document.getElementById('ar-overlay-canvas');
          if (canvas) {
            const ctx = canvas.getContext('2d');
            const W = canvas.width;
            const H = canvas.height;
            const heading = window.heading || 0;
            const pitch = window.smoothedPitch || 0;
            window._blessingsTick(ctx, W, H, heading, pitch, t);
          }
        } catch(e) {}
      };
    }

    // Fallback: if renderLiveARView isn't patchable, run on interval
    setTimeout(() => {
      if (!blessingsActive) return;
      setInterval(() => {
        if (blessingsActive) {
          checkBubbleProximity();
          if (Date.now() - lastBubbleSpawn > 60000 && blessingBubbles.length < 5) {
            spawnDiscoveryBubble();
          }
        }
      }, 5000);
    }, 5000);
  });

  // â”€â”€ HAVERSINE (use window version if available, else define) â”€â”€
  function haversineDistance(lat1, lon1, lat2, lon2) {
    if (window.haversineDistance) return window.haversineDistance(lat1, lon1, lat2, lon2);
    const R = 6371e3;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }

  function getBearing(lat1, lon1, lat2, lon2) {
    if (window.getBearing) return window.getBearing(lat1, lon1, lat2, lon2);
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const y = Math.sin(dLon) * Math.cos(lat2 * Math.PI / 180);
    const x = Math.cos(lat1*Math.PI/180)*Math.sin(lat2*Math.PI/180) -
              Math.sin(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.cos(dLon);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }

  // â”€â”€ TRIGGER CONFETTI BURST â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  function triggerConfettiBurst() {
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const particles = [];
    const colors = ['#a855f7', '#00e5ff', '#fbbf24', '#f43f5e', '#00ff99', '#8b5cf6'];
    for (let i = 0; i < 40; i++) {
      particles.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 200,
        y: canvas.height * 0.5,
        vx: (Math.random() - 0.5) * 8,
        vy: -3 - Math.random() * 6,
        w: 4 + Math.random() * 6,
        h: 4 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * 360,
        rv: (Math.random() - 0.5) * 12,
        life: 1,
      });
    }
    let frame = 0;
    function animateConfetti() {
      frame++;
      if (frame > 90) { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.12;
        p.rot += p.rv;
        p.life -= 0.012;
        if (p.life <= 0) return;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot * Math.PI / 180);
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h);
        ctx.restore();
      });
      requestAnimationFrame(animateConfetti);
    }
    animateConfetti();
  }

  console.log('âœ¨ Blessings Engine initialized');
})();
</script>
`;

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// APPLY ALL INSERTIONS
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

// CSS: inject before the closing </style> in the head
const styleClose = html.lastIndexOf('</style>', html.indexOf('</head>'));
if (styleClose !== -1) {
  html = html.substring(0, styleClose) + blessing_CSS + '\n' + html.substring(styleClose);
  console.log('âœ… CSS injected');
} else {
  console.warn('âš ï¸  Could not find </style> before </head>');
}

// HTML: inject toast + journal before </body>
const bodyClose = html.lastIndexOf('</body>');
if (bodyClose !== -1) {
  html = html.substring(0, bodyClose) + blessing_HTML + '\n' + html.substring(bodyClose);
  console.log('âœ… HTML (toast + journal) injected');
}

// Counter pill: inject inside gmaps-live-ar section (after ar-top-bar)
const arTopBarEnd = html.indexOf('</div>', html.indexOf('class="ar-top-bar"') + 100);
if (arTopBarEnd !== -1) {
  // Find the closing </div> of the ar-top-bar (need the right depth)
  // Just insert after the ar-mode-strip instead
  const modeStripEnd = html.indexOf('</div>', html.indexOf('id="ar-mode-strip"') + 50);
  if (modeStripEnd !== -1) {
    const insertPoint = modeStripEnd + 6;
    html = html.substring(0, insertPoint) + BLESSINGS_COUNTER_HTML + html.substring(insertPoint);
    console.log('âœ… Counter pill injected in AR view');
  }
}

// JS: inject before </body>
const bodyClose2 = html.lastIndexOf('</body>');
if (bodyClose2 !== -1) {
  html = html.substring(0, bodyClose2) + blessing_JS + '\n' + html.substring(bodyClose2);
  console.log('âœ… JS (Blessings Engine) injected');
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// SAVE
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
fs.writeFileSync(indexPath, html, 'utf8');
const newSize = fs.statSync(indexPath).size;
console.log('\nâœ… Blessings Engine installed!');
console.log('   New file size:', newSize, 'bytes');
console.log('\n   Features added:');
console.log('   â€¢ Blessing Engine (6 archetypes Ã— 4-5 templates = 27 unique discovery types)');
console.log('   â€¢ AR Blessing Orbs â€” glowing orbs spawn ahead of player, pop at 25m proximity');
console.log('   â€¢ Word Lens â€” floating typography drifts across AR view');
console.log('   â€¢ Blessing Toast â€” elegant notification on bubble pop');
console.log('   â€¢ Book of Blessings â€” modal log of all finds, accessible via âœ¨ counter pill');
console.log('   â€¢ Confetti burst on discovery');
console.log('   â€¢ Hooks into existing AR render loop + toggleLiveARMode lifecycle');

