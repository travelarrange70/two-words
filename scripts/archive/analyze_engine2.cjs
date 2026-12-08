const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

// Find the two-words submission and procedural generation flow
const submitIdx = html.indexOf('function submitTwoWords');
if (submitIdx > -1) {
  console.log('=== submitTwoWords ===');
  console.log(html.substring(submitIdx, submitIdx + 3000));
}

// Find the POI generation / updateMapPOIs  
console.log('\n\n=== updateMapPOIs ===');
const poiIdx = html.indexOf('function updateMapPOIs');
if (poiIdx > -1) {
  console.log(html.substring(poiIdx, poiIdx + 3000));
}

// Find the codex rendering
console.log('\n\n=== renderCodex ===');
const codexIdx = html.indexOf('function renderCodex');
if (codexIdx > -1) {
  console.log(html.substring(codexIdx, codexIdx + 2000));
}

// Find the theme / domain calculation
console.log('\n\n=== Theme/Domain Data ===');
const themeIdx = html.indexOf('sport') !== -1 ? html.indexOf("'sport'") : html.indexOf('"sport"');
if (themeIdx > -1) {
  // Find the enclosing object/array
  let start = html.lastIndexOf('{', themeIdx);
  if (start > themeIdx - 500) {
    console.log(html.substring(start, start + 2000));
  }
}
