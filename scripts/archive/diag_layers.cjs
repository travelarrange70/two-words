const { spawn } = require('child_process');
const http = require('http');
const WebSocket = require('C:/Users/x/Desktop/TwoWords/server/node_modules/ws');

async function test() {
  const port = 9242;
  const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--disable-extensions',
    'http://127.0.0.1:3000/index.html'
  ]);

  await new Promise(r => setTimeout(r, 1500));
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

  await send('Runtime.enable');
  await send('Runtime.evaluate', {
    expression: `
      toggleLiveARMode();
      selectARMode('cyber');
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  const state = await send('Runtime.evaluate', {
    expression: `
      ({
        canvasDisplay: document.getElementById('three-ar-canvas') ? document.getElementById('three-ar-canvas').style.display : null,
        canvasZIndex: document.getElementById('three-ar-canvas') ? getComputedStyle(document.getElementById('three-ar-canvas')).zIndex : null,
        overlayZIndex: document.getElementById('ar-overlay-canvas') ? getComputedStyle(document.getElementById('ar-overlay-canvas')).zIndex : null,
        proceduralBgDisplay: document.getElementById('ar-bg-procedural') ? document.getElementById('ar-bg-procedural').style.display : null,
        liveARActive: document.getElementById('gmaps-live-ar').classList.contains('active'),
        isThreeInitialized: isThreeInitialized,
        threeBuildingsChildren: threeBuildingsGroup ? threeBuildingsGroup.children.length : 0,
        skyDomeVisible: skyDomeMesh ? skyDomeMesh.visible : null
      })
    `,
    returnByValue: true
  });

  console.log('Canvas & layer state:', state.result.value);

  ws.close();
  chromeProc.kill();
}

test().catch(e => console.error(e));
