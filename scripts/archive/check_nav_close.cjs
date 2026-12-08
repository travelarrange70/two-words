const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const navClose = html.indexOf('</nav>');
console.log(html.substring(navClose, navClose + 300));
