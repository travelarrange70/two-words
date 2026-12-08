const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');

const navCssFix = `
/* Hide bottom-nav and old ar-sheet when AR is active */
#gmaps-live-ar.active ~ #bottom-nav,
body.ar-mode-active #bottom-nav {
  display: none !important;
}

#gmaps-live-ar.active #ar-sheet {
  display: none !important;
}
`;

html = html.replace('</style>', navCssFix + '\n</style>');
fs.writeFileSync(indexPath, html, 'utf8');
console.log('Added CSS sibling rule to hide bottom nav in AR!');
