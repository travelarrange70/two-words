const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const arIdx = html.indexOf('id="gmaps-live-ar"');
const bottomNavIdx = html.indexOf('id="bottom-nav"');
console.log('arIdx:', arIdx, 'bottomNavIdx:', bottomNavIdx);
console.log('Context around bottom nav:');
console.log(html.substring(bottomNavIdx - 100, bottomNavIdx + 200));
