const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

// Find the algorithmic engine section
const aeStart = html.indexOf('algorithmicEngine') || html.indexOf('AlgorithmicEngine');
console.log('algorithmicEngine first mention at:', aeStart);

// Find all function names related to the algorithm/procedural/serendipity systems
const funcMatches = html.matchAll(/function\s+(\w+)\s*\(/g);
const funcs = [];
for (const m of funcMatches) funcs.push(m[1]);
console.log('\n=== ALL FUNCTIONS (' + funcs.length + ') ===');

// Group by keyword
const keywords = ['algorithm', 'serendip', 'discover', 'word', 'poi', 'node', 'quest', 'codex', 'theme', 'lore', 'spawn', 'procedural', 'generate', 'ar', 'sky', 'building', 'mask', 'cyber', 'atmosphere', 'weather', 'walk', 'navigate'];
for (const kw of keywords) {
  const matches = funcs.filter(f => f.toLowerCase().includes(kw));
  if (matches.length > 0) console.log(`  [${kw}]:`, matches.join(', '));
}

// Find the TF-IDF / semantic domain system
const tfidfIdx = html.indexOf('TF-IDF');
if (tfidfIdx > -1) {
  console.log('\n=== TF-IDF SECTION ===');
  console.log(html.substring(tfidfIdx - 200, tfidfIdx + 800));
}

// Find semantic domains
const domainIdx = html.indexOf('semantic domains') || html.indexOf('SEMANTIC_DOMAINS') || html.indexOf('semanticDomains');
if (domainIdx > -1) {
  console.log('\n=== SEMANTIC DOMAINS ===');
  console.log(html.substring(domainIdx - 100, domainIdx + 600));
}
