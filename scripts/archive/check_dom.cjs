const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const arIdx = html.indexOf('id="gmaps-live-ar"');
const appIdx = html.indexOf('id="app"');
console.log('arIdx:', arIdx, 'appIdx:', appIdx);
const appClose = html.indexOf('</main>', appIdx);
console.log('mainClose:', appClose);
console.log('is ar after mainClose:', arIdx > appClose);
