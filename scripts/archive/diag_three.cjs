const { spawn } = require('child_process');
const http = require('http');
const WebSocket = require('C:/Users/x/Desktop/TwoWords/server/node_modules/ws');

async function test() {
  const port = 9231;
  const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--no-first-run',
    '--window-size=1280,800',
    'http://127.0.0.1:3000/index.html'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const targets = await new Promise(res => http.get('http://127.0.0.1:' + port + '/json', r => {
    let d = '';
    r.on('data', c => d += c);
    r.on('end', () => res(JSON.parse(d)));
  }));

  const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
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

  const evalRes = await send('Runtime.evaluate', {
    expression: `
      ({
        hasThree: typeof THREE !== 'undefined',
        isThreeInitialized: typeof isThreeInitialized !== 'undefined' ? isThreeInitialized : false,
        threeCanvasDisplay: document.getElementById('three-ar-canvas') ? document.getElementById('three-ar-canvas').style.display : null,
        activeBuildingsCount: typeof activeBuildingsData !== 'undefined' ? activeBuildingsData.length : null,
        skyDomeMeshExists: typeof skyDomeMesh !== 'undefined' && skyDomeMesh !== null,
        threeSceneChildren: typeof threeScene !== 'undefined' && threeScene ? threeScene.children.length : 0
      })
    `,
    returnByValue: true
  });

  console.log('Diagnosis before AR switch:', evalRes.result.value);

  // Call toggleLiveARMode
  await send('Runtime.evaluate', {
    expression: `
      toggleLiveARMode();
      selectARMode('cyber');
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  const evalResAfter = await send('Runtime.evaluate', {
    expression: `
      ({
        isThreeInitialized: typeof isThreeInitialized !== 'undefined' ? isThreeInitialized : false,
        threeCanvasDisplay: document.getElementById('three-ar-canvas') ? document.getElementById('three-ar-canvas').style.display : null,
        threeCanvasWidth: document.getElementById('three-ar-canvas') ? document.getElementById('three-ar-canvas').width : 0,
        threeCanvasHeight: document.getElementById('three-ar-canvas') ? document.getElementById('three-ar-canvas').height : 0,
        skyDomeMeshExists: typeof skyDomeMesh !== 'undefined' && skyDomeMesh !== null,
        threeSceneChildren: typeof threeScene !== 'undefined' && threeScene ? threeScene.children.length : 0,
        cameraPos: typeof threeCamera !== 'undefined' && threeCamera ? { x: threeCamera.position.x, y: threeCamera.position.y, z: threeCamera.position.z } : null
      })
    `,
    returnByValue: true
  });

  console.log('Diagnosis after AR switch:', evalResAfter.result.value);

  ws.close();
  chromeProc.kill();
}

test().catch(e => console.error(e));
