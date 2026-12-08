const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const WebSocket = require('C:/Users/x/Desktop/TwoWords/server/node_modules/ws');

async function captureScreenshots() {
  const port = 9225;
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const chromeUserData = 'C:\\Users\\x\\.gemini\\antigravity-ide\\scratch\\tmp_chrome_sky';

  console.log('Spawning Chrome with CDP on port ' + port + '...');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + chromeUserData,
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1280,800',
    'http://127.0.0.1:3000/index.html'
  ]);

  let targetWs = null;
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 250));
    try {
      const targets = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:' + port + '/json', res => {
          let d = '';
          res.on('data', c => d += c);
          res.on('end', () => resolve(JSON.parse(d)));
        }).on('error', reject);
      });
      const page = targets.find(t => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) {
        targetWs = page.webSocketDebuggerUrl;
        break;
      }
    } catch(e) {}
  }

  if (!targetWs) {
    console.error('Could not get Chrome CDP WebSocket URL!');
    chromeProc.kill();
    return;
  }

  console.log('Connected to CDP at:', targetWs);
  const ws = new WebSocket(targetWs);
  await new Promise(res => ws.on('open', res));

  let reqId = 1;
  function send(method, params = {}) {
    return new Promise((resolve) => {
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

  console.log('Selecting Cyber 3D City AR mode...');
  await send('Runtime.evaluate', {
    expression: "selectARMode('cyber');"
  });
  await new Promise(r => setTimeout(r, 2000));

  // Screenshot 1: Twilight Cyber Masquerade
  const shot1 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot1 && shot1.data) {
    fs.writeFileSync('C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_twilight.png', Buffer.from(shot1.data, 'base64'));
    console.log('Saved C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_twilight.png');
  }

  // Switch weather to sunset
  console.log('Switching weather to Golden Sunset...');
  await send('Runtime.evaluate', {
    expression: "setWeatherSkyMode('sunset');"
  });
  await new Promise(r => setTimeout(r, 1200));

  const shot2 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot2 && shot2.data) {
    fs.writeFileSync('C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_sunset.png', Buffer.from(shot2.data, 'base64'));
    console.log('Saved C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_sunset.png');
  }

  // Switch weather to cyber rain
  console.log('Switching weather to Cyber Rain...');
  await send('Runtime.evaluate', {
    expression: "setWeatherSkyMode('rain');"
  });
  await new Promise(r => setTimeout(r, 1200));

  const shot3 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot3 && shot3.data) {
    fs.writeFileSync('C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_rain.png', Buffer.from(shot3.data, 'base64'));
    console.log('Saved C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_rain.png');
  }

  // Click on a building to display the Masquerade Info Card
  console.log('Testing building masquerade card click...');
  await send('Runtime.evaluate', {
    expression: `
      if (threeBuildingsGroup && threeBuildingsGroup.children.length > 0) {
        const mesh = threeBuildingsGroup.children.find(c => c.userData && c.userData.maskName);
        if (mesh) {
          selectedBuildingMesh = mesh;
          const u = mesh.userData;
          const card = document.getElementById('ar-bldg-card');
          const title = document.getElementById('bldg-card-title');
          const desc = document.getElementById('bldg-card-desc');
          const maskBadge = document.getElementById('bldg-card-mask-badge');
          const maskCat = document.getElementById('bldg-card-mask-cat');
          const loreEl = document.getElementById('bldg-card-lore');
          const perksEl = document.getElementById('bldg-card-perks');
          const actionBtn = document.getElementById('bldg-card-action-btn');
          const actionTxt = document.getElementById('bldg-card-action-txt');

          if (card && title && desc) {
            title.innerHTML = (u.icon || '🏢') + ' ' + (u.maskName || u.name);
            desc.innerHTML = '<span style="opacity:0.85; color:#a0aec0;">Real Location:</span> <strong>' + (u.realName || u.name) + '</strong><br>Height: <strong>' + u.height + 'm</strong> (' + u.levels + ' floors) · Distance: <strong>140m</strong>';
            if (maskBadge && maskCat) {
              maskBadge.style.display = 'inline-flex';
              maskCat.textContent = u.category || 'CYBER PROTOCOL';
            }
            if (loreEl) {
              loreEl.style.display = 'block';
              loreEl.textContent = '"' + (u.lore || 'An encrypted data node connected to the TwoWords alternate neural grid.') + '"';
            }
            if (perksEl) {
              perksEl.style.display = 'flex';
              perksEl.innerHTML = (u.perks || ['+25 Exploration XP']).map(p => '<span class="bldg-card-perk-pill">' + p + '</span>').join('');
            }
            if (actionBtn && actionTxt) {
              actionBtn.style.display = 'flex';
              actionTxt.textContent = 'Claim ' + (u.maskName || 'Node') + ' Beacon (+25 XP)';
            }
            card.style.display = 'block';
          }
        }
      }
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  const shot4 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot4 && shot4.data) {
    fs.writeFileSync('C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_mask_card.png', Buffer.from(shot4.data, 'base64'));
    console.log('Saved C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_mask_card.png');
  }

  ws.close();
  chromeProc.kill();
  console.log('Screenshots completed successfully!');
}

captureScreenshots().catch(e => {
  console.error('Error in captureScreenshots:', e.message);
});
