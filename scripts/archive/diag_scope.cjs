const { spawn } = require('child_process');
const http = require('http');
const WebSocket = require('C:/Users/x/Desktop/TwoWords/server/node_modules/ws');

async function test() {
  const port = 9254;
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

  const realTarget = targets.find(t => t.url.includes('3000'));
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

  const checkBefore = await send('Runtime.evaluate', {
    expression: `
      ({
        threeCanvas: !!document.getElementById('three-ar-canvas'),
        initThreeType: typeof initThreeAR,
        initThreeOnWindow: typeof window.initThreeAR,
        selectARModeType: typeof selectARMode,
        isThreeInitialized: typeof isThreeInitialized
      })
    `,
    returnByValue: true
  });
  console.log('Before AR open:', checkBefore.result.value);

  await send('Runtime.evaluate', {
    expression: `
      window.selectARMode('cyber');
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  const checkAfter = await send('Runtime.evaluate', {
    expression: `
      ({
        threeCanvasDisplay: document.getElementById('three-ar-canvas').style.display,
        threeCanvasW: document.getElementById('three-ar-canvas').clientWidth,
        threeCanvasH: document.getElementById('three-ar-canvas').clientHeight,
        activeARMode: typeof currentARMode !== 'undefined' ? currentARMode : null
      })
    `,
    returnByValue: true
  });
  console.log('After selectARMode cyber:', checkAfter.result.value);

  ws.close();
  chromeProc.kill();
}

test().catch(e => console.error(e));
