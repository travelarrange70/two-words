const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const bottomNavIdx = html.indexOf('id="bottom-nav"');
const appCloseIdx = html.indexOf('</div><!-- #app -->') !== -1 ? html.indexOf('</div><!-- #app -->') : html.indexOf('</div>\n\n  <!-- ====================================================\n       🎯 AMBITION MODAL');
console.log('bottomNavIdx:', bottomNavIdx, 'appCloseIdx:', appCloseIdx);
console.log('bottom-nav CSS z-index:');
const bNavCssIdx = html.indexOf('#bottom-nav {');
console.log(html.substring(bNavCssIdx, bNavCssIdx + 200));
