const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

// Check each key piece
const checks = [
  { label: 'map-actions has only 3 buttons', test: () => {
    const start = html.indexOf('id="map-actions"');
    const end = html.indexOf('</div>', start + 100);
    const chunk = html.substring(start, end + 6);
    const count = (chunk.match(/class="map-act"/g) || []).length;
    return `Found ${count} .map-act buttons (expected 3)`;
  }},
  { label: 'more-actions-popover exists', test: () => html.includes('more-actions-popover') ? 'YES' : 'NO' },
  { label: 'bottom-nav has 5 tabs', test: () => {
    const start = html.indexOf('id="bottom-nav"');
    const end = html.indexOf('</nav>', start);
    const chunk = html.substring(start, end);
    const count = (chunk.match(/class="nb/g) || []).length;
    return `Found ${count} tabs (expected 5)`;
  }},
  { label: 'ar-mode-strip has hidden class', test: () => html.includes('ar-mode-strip-hidden') ? 'YES' : 'NO' },
  { label: 'ar-sky-sheet exists', test: () => html.includes('ar-sky-sheet') ? 'YES' : 'NO' },
  { label: 'weather-strip hidden', test: () => {
    const idx = html.indexOf('id="ar-weather-strip"');
    if (idx === -1) return 'NOT FOUND';
    const chunk = html.substring(idx, idx + 150);
    return chunk.includes('display:none') ? 'HIDDEN ✓' : 'VISIBLE (check!)';
  }},
  { label: 'joystick hidden', test: () => {
    const idx = html.indexOf('id="ar-joystick-wrap"');
    if (idx === -1) return 'NOT FOUND';
    const chunk = html.substring(idx - 50, idx + 100);
    return chunk.includes('display:none') ? 'HIDDEN ✓' : 'VISIBLE (check!)';
  }},
  { label: 'sky-chip CSS class defined', test: () => html.includes('.sky-chip') ? 'YES' : 'NO' },
  { label: 'more-act-row CSS class defined', test: () => html.includes('.more-act-row') ? 'YES' : 'NO' },
  { label: 'toggleARSkySheet() JS defined', test: () => html.includes('toggleARSkySheet') ? 'YES' : 'NO' },
  { label: 'toggleARModeStrip() JS defined', test: () => html.includes('toggleARModeStrip') ? 'YES' : 'NO' },
  { label: 'nbActivate() JS defined', test: () => html.includes('nbActivate') ? 'YES' : 'NO' },
  { label: 'mode badge is tappable', test: () => html.includes('onclick="toggleARModeStrip()"') ? 'YES' : 'NO' },
  { label: '⚙️ sky button in AR top bar', test: () => html.includes('btn-ar-sky-settings') ? 'YES' : 'NO' },
];

console.log('\n=== UI CLEANUP VERIFICATION ===\n');
checks.forEach(c => {
  const result = c.test();
  console.log(`  ${c.label}: ${result}`);
});
console.log('\nFile size:', fs.statSync('index.html').size, 'bytes');
