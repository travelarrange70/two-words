/**
 * Fix remaining two replacements that had whitespace mismatches
 */
const fs = require('fs');
const indexPath = require('path').join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');

// ── Find actual map-actions div text ──────────────────────────────────────────
const maIdx = html.indexOf('id="map-actions"');
console.log('map-actions found at:', maIdx);
if (maIdx > -1) {
  // Print surrounding text to understand exact whitespace
  console.log('--- raw map-actions area ---');
  console.log(JSON.stringify(html.substring(maIdx - 5, maIdx + 1200)));
}

const bnIdx = html.indexOf('id="bottom-nav"');
console.log('\nbottom-nav found at:', bnIdx);
if (bnIdx > -1) {
  console.log('--- raw bottom-nav area ---');
  console.log(JSON.stringify(html.substring(bnIdx - 5, bnIdx + 900)));
}
