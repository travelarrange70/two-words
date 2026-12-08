const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const WebSocket = require('C:/Users/x/Desktop/TwoWords/server/node_modules/ws');

async function captureFabDemo() {
  const port = 9249;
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
  console.log('Target found:', realTarget.url);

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
  await new Promise(r => setTimeout(r, 2000));

  // Dismiss intro and switch to AR Mode
  console.log('Opening AR view with streamlined HUD...');
  await send('Runtime.evaluate', {
    expression: `
      const intro = document.getElementById('tw-intro');
      if (intro) intro.style.display = 'none';

      // Bypass radar mask if present
      const radarMask = document.getElementById('radar-mask-overlay');
      if (radarMask) radarMask.style.display = 'none';

      toggleLiveARMode();
      setTimeout(() => {
        selectARMode('cyber');
      }, 300);
    `
  });
  await new Promise(r => setTimeout(r, 3000));

  // Screenshot 1: Clean AR View with Glance HUD and FAB (Closed)
  console.log('Capturing Screenshot 1: Clean Viewport + Glance HUD + FAB...');
  const shot1 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot1 && shot1.data) {
    const p1 = 'C:/Users/x/.gemini/antigravity-ide/brain/5440df1e-1cfa-448b-a0d1-b9461a7c3576/ar_clean_viewport.png';
    fs.writeFileSync(p1, Buffer.from(shot1.data, 'base64'));
    console.log('Saved:', p1);
  }

  // Open FAB Radial Menu and Mode Dock
  console.log('Triggering FAB open state...');
  await send('Runtime.evaluate', {
    expression: `
      toggleArFab();
      toggleFabDock('mode');
    `
  });
  await new Promise(r => setTimeout(r, 800));

  // Screenshot 2: Radial Menu Open + Mode Dock
  console.log('Capturing Screenshot 2: Radial Menu Open...');
  const shot2 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot2 && shot2.data) {
    const p2 = 'C:/Users/x/.gemini/antigravity-ide/brain/5440df1e-1cfa-448b-a0d1-b9461a7c3576/ar_fab_radial_open.png';
    fs.writeFileSync(p2, Buffer.from(shot2.data, 'base64'));
    console.log('Saved:', p2);
  }

  ws.close();
  chromeProc.kill();
  console.log('All screenshots captured successfully!');
}

captureFabDemo().catch(e => console.error(e));
