const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const WebSocket = require('C:/Users/x/Desktop/TwoWords/server/node_modules/ws');

async function capture2DMap() {
  const port = 9258;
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
  await new Promise(r => setTimeout(r, 1800));

  // Dismiss intro
  console.log('Dismissing intro...');
  await send('Runtime.evaluate', {
    expression: `
      const intro = document.getElementById('tw-intro');
      if (intro) intro.style.display = 'none';

      // Bypass radar mask if present to see the uncovered vector map
      const radarMask = document.getElementById('radar-mask-overlay');
      if (radarMask) radarMask.style.display = 'none';
    `
  });
  await new Promise(r => setTimeout(r, 2000));

  // Screenshot 3: 2D Map View
  console.log('Capturing Screenshot 3: 2D Map View...');
  const shot3 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot3 && shot3.data) {
    const p3 = 'C:/Users/x/.gemini/antigravity-ide/brain/5440df1e-1cfa-448b-a0d1-b9461a7c3576/map_2d_view.png';
    fs.writeFileSync(p3, Buffer.from(shot3.data, 'base64'));
    console.log('Saved:', p3);
  }

  ws.close();
  chromeProc.kill();
  console.log('2D Map screenshot captured successfully!');
}

capture2DMap().catch(e => console.error(e));
