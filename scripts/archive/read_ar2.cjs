const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const start = html.indexOf('id="gmaps-live-ar"');
console.log(html.substring(start - 5, start + 6000));
