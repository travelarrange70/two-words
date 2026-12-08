const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

// Find the AR render / animation loop  
const arAnimIdx = html.indexOf('function startARAnimationLoop');
if (arAnimIdx > -1) {
  console.log('=== startARAnimationLoop ===');
  console.log(html.substring(arAnimIdx, arAnimIdx + 2000));
}

// Find renderLiveARView
const renderIdx = html.indexOf('function renderLiveARView');
if (renderIdx > -1) {
  console.log('\n=== renderLiveARView ===');
  console.log(html.substring(renderIdx, renderIdx + 4000));
}

// Find the ensureLocalPOIs / POI spawning  
const ensureIdx = html.indexOf('function ensureLocalPOIs');
if (ensureIdx > -1) {
  console.log('\n=== ensureLocalPOIs ===');
  console.log(html.substring(ensureIdx, ensureIdx + 4000));
}

// Find claimDiscoveryReward
const claimIdx = html.indexOf('function claimDiscoveryReward');
if (claimIdx > -1) {
  console.log('\n=== claimDiscoveryReward ===');
  console.log(html.substring(claimIdx, claimIdx + 1500));
}
