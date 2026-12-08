const { spawn } = require('child_process');
const http = require('http');
const WebSocket = require('C:/Users/x/Desktop/TwoWords/server/node_modules/ws');

async function inspectCutoff() {
  const port = 9263;
  const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--no-first-run',
    '--disable-extensions',
    '--window-size=1280,800',
    'http://127.0.0.1:3000/index.html'
  ]);

  await new Promise(r => setTimeout(r, 1600));
  const targets = await new Promise(res => http.get('http://127.0.0.1:' + port + '/json', r => {
    let d = '';
    r.on('data', c => d += c);
    r.on('end', () => res(JSON.parse(d)));
  }));

  const realTarget = targets.find(t => t.url.includes('3000') || t.type === 'page');
  const ws = new WebSocket(realTarget.webSocketDebuggerUrl);
  await new Promise(r => ws.on('open', r));

  let reqId = 1;
  function send(method, params = {}) {
    return new Promise(resolve => {
      const id = reqId++;
      const handler = (data) => {
        const msg = JSON.parse(data.toString());
        if (msg.id === id) {
          ws.off('message', handler);
          resolve(msg.result);
        }
      };
      ws.on('message', handler);
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await new Promise(r => setTimeout(r, 1500));

  const result = await send('Runtime.evaluate', {
    expression: `
      const intro = document.getElementById('tw-intro');
      if (intro) intro.style.display = 'none';

      toggleLiveARMode();
      selectARMode('cyber');

      const panel = document.getElementById('gmaps-live-ar');
      const fabContainer = document.getElementById('ar-fab-container');
      const fabBtn = document.getElementById('ar-fab-main');
      const minimap = document.querySelector('.ar-minimap-wrap');
      const winH = window.innerHeight;
      const winW = window.innerWidth;

      function getInfo(el) {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = window.getComputedStyle(el);
        return {
          top: r.top,
          bottom: r.bottom,
          left: r.left,
          right: r.right,
          width: r.width,
          height: r.height,
          distFromWinBottom: winH - r.bottom,
          pos: cs.position,
          bottomStyle: cs.bottom,
          display: cs.display
        };
      }

      ({
        winH, winW,
        panel: getInfo(panel),
        fabContainer: getInfo(fabContainer),
        fabBtn: getInfo(fabBtn),
        minimap: getInfo(minimap),
        allBottomButtons: Array.from(document.querySelectorAll('button')).map(b => {
          const r = b.getBoundingClientRect();
          if (r.bottom > winH - 60 && r.height > 0 && r.width > 0) {
            return {
              id: b.id,
              class: b.className,
              text: b.textContent.trim().substring(0, 30),
              top: r.top,
              bottom: r.bottom,
              distFromBottom: winH - r.bottom
            };
          }
          return null;
        }).filter(Boolean)
      });
    `,
    returnByValue: true
  });

  console.log('Cutoff evaluation:', JSON.stringify(result.result.value, null, 2));

  ws.close();
  chromeProc.kill();
}

inspectCutoff().catch(e => console.error(e));
