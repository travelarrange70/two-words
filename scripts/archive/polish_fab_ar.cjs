const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');

// 1. Hide bottom-nav when AR is active in toggleLiveARMode
const toggleArStart = `async function toggleLiveARMode() {`;
const arActiveCode = `
    const bottomNav = document.getElementById('bottom-nav');
    if (bottomNav) bottomNav.style.display = isArActive ? 'none' : 'flex';
`;

if (html.includes(toggleArStart) && !html.includes('bottomNav.style.display = isArActive')) {
  html = html.replace(toggleArStart, toggleArStart + arActiveCode);
  console.log('Added bottom-nav hide/show toggle to toggleLiveARMode.');
}

// 2. Hide redundant top GPS telemetry bar in AR (its info is already in the glance HUD)
const cssFix = `
/* Hide redundant telemetry strip in AR (already unified in Glance HUD) */
#ar-gps-telemetry {
  display: none !important;
}
`;
html = html.replace('</style>', cssFix + '\n</style>');
console.log('Added CSS fix for telemetry strip.');

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Saved index.html polish!');
