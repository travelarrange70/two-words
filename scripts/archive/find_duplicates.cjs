const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

let pos = 0;
let occurrences = [];
while ((pos = html.indexOf('id="bottom-nav"', pos)) !== -1) {
  occurrences.push(pos);
  pos += 15;
}
console.log('Total occurrences of id="bottom-nav":', occurrences.length);
occurrences.forEach((p, idx) => {
  console.log(`\n--- Occurrence ${idx + 1} at pos ${p} ---`);
  console.log(html.substring(p - 10, p + 500));
});

let maPos = 0;
let maOccurrences = [];
while ((maPos = html.indexOf('id="map-actions"', maPos)) !== -1) {
  maOccurrences.push(maPos);
  maPos += 16;
}
console.log('\nTotal occurrences of id="map-actions":', maOccurrences.length);
maOccurrences.forEach((p, idx) => {
  console.log(`\n--- Map actions ${idx + 1} at pos ${p} ---`);
  console.log(html.substring(p - 10, p + 400));
});
