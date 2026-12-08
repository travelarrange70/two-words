const { spawn } = require('child_process');
const http = require('http');
const WebSocket = require('C:/Users/x/Desktop/TwoWords/server/node_modules/ws');

async function inspectLayout() {
  const port = 9255;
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
      const bNav = document.getElementById('bottom-nav');
      const fab = document.getElementById('ar-fab-container');
      const vera = document.getElementById('vera-orb');

      ({
        panelRect: panel ? panel.getBoundingClientRect() : null,
        panelDisplay: panel ? window.getComputedStyle(panel).display : null,
        panelZIndex: panel ? window.getComputedStyle(panel).zIndex : null,
        bNavDisplay: bNav ? window.getComputedStyle(bNav).display : null,
        bNavRect: bNav ? bNav.getBoundingClientRect() : null,
        fabRect: fab ? fab.getBoundingClientRect() : null,
        fabDisplay: fab ? window.getComputedStyle(fab).display : null,
        veraDisplay: vera ? window.getComputedStyle(vera).display : null
      });
    `,
    returnByValue: true
  });

  console.log('Layout inspection result:', JSON.stringify(result.result.value, null, 2));

  ws.close();
  chromeProc.kill();
}

inspectLayout().catch(e => console.error(e));
