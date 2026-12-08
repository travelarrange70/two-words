const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

const arStart = html.indexOf('id="gmaps-live-ar"');
const arEnd = html.indexOf('</section>', arStart);
const arChunk = html.substring(arStart, arEnd + 10);

const buttons = Array.from(arChunk.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)).map(m => {
  const full = m[0];
  const inner = m[1].replace(/<[^>]+>/g, '').trim();
  const idMatch = full.match(/id="([^"]+)"/);
  const classMatch = full.match(/class="([^"]+)"/);
  const styleMatch = full.match(/style="([^"]+)"/);
  return {
    id: idMatch ? idMatch[1] : '',
    class: classMatch ? classMatch[1] : '',
    text: inner,
    style: styleMatch ? styleMatch[1] : ''
  };
});

console.log('Buttons inside #gmaps-live-ar:', JSON.stringify(buttons, null, 2));
