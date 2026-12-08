const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');

// Fix toggleLiveARMode logic
const targetSnippet = `async function toggleLiveARMode() {
    const bottomNav = document.getElementById('bottom-nav');
    if (bottomNav) bottomNav.style.display = isArActive ? 'none' : 'flex';

    isArActive = !isArActive;`;

const replacementSnippet = `async function toggleLiveARMode() {
    isArActive = !isArActive;
    document.body.classList.toggle('ar-mode-active', isArActive);
    const bottomNav = document.getElementById('bottom-nav');
    if (bottomNav) bottomNav.style.setProperty('display', isArActive ? 'none' : 'flex', 'important');
    const vera = document.getElementById('vera-orb');
    if (vera) vera.style.setProperty('display', isArActive ? 'none' : 'flex', 'important');`;

if (html.includes(targetSnippet)) {
  html = html.replace(targetSnippet, replacementSnippet);
  console.log('Fixed toggleLiveARMode bottomNav and vera toggle.');
} else {
  console.log('Snippet not found, checking alternatives...');
  const alt = `async function toggleLiveARMode() {`;
  const idx = html.indexOf(alt);
  console.log('Found toggleLiveARMode at:', idx);
}

// Add CSS rule for body.ar-mode-active
const bodyCss = `
body.ar-mode-active #bottom-nav,
body.ar-mode-active #vera-orb,
body.ar-mode-active #ar-sheet {
  display: none !important;
}
`;
html = html.replace('</style>', bodyCss + '\n</style>');

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Updated index.html with body.ar-mode-active support!');
