const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

// Find key sections
const arStart = html.indexOf('id="gmaps-live-ar"');
const bottomNavStart = html.indexOf('id="bottom-nav"');

console.log('=== AR VIEW SECTION (gmaps-live-ar) ===');
console.log(html.substring(arStart - 10, arStart + 9000));

console.log('\n\n=== MAP ACTIONS SECTION ===');
const mapActionsIdx = html.indexOf('id="map-actions"');
console.log(html.substring(mapActionsIdx - 10, mapActionsIdx + 2000));

console.log('\n\n=== HUD DRAWER MENU ===');
const hudIdx = html.indexOf('id="hud-drawer-menu"');
console.log(html.substring(hudIdx - 10, hudIdx + 2000));
