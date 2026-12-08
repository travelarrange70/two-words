const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

// Check map-actions
const maStart = html.indexOf('id="map-actions"');
const maEnd = html.indexOf('</div>', maStart + 50) + 6;
console.log('--- map-actions ---');
console.log(html.substring(maStart - 5, maEnd));

// Check bottom-nav
const bnStart = html.indexOf('id="bottom-nav"');
const bnEnd = html.indexOf('</nav>', bnStart) + 6;
console.log('\n--- bottom-nav ---');
console.log(html.substring(bnStart - 5, bnEnd));
