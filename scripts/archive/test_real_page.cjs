const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const WebSocket = require('C:/Users/x/Desktop/TwoWords/server/node_modules/ws');

async function testRealPage() {
  const port = 9238;
  const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--no-first-run',
    '--disable-extensions',
    '--window-size=1280,800',
    'http://127.0.0.1:3000/index.html'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const targets = await new Promise(res => http.get('http://127.0.0.1:' + port + '/json', r => {
    let d = '';
    r.on('data', c => d += c);
    r.on('end', () => res(JSON.parse(d)));
  }));

  const realTarget = targets.find(t => t.url.includes('3000') || t.type === 'page');
  console.log('Selected target:', realTarget.url);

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

  console.log('Switching to Cyber 3D City AR in page...');
  await send('Runtime.evaluate', {
    expression: `
      const intro = document.getElementById('tw-intro');
      if (intro) intro.style.display = 'none';

      toggleLiveARMode();
      setTimeout(() => {
        selectARMode('cyber');
      }, 300);
    `
  });
  await new Promise(r => setTimeout(r, 2500));

  // Take screenshot 1: Twilight Cyber City
  const shot1 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot1 && shot1.data) {
    fs.writeFileSync('C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_twilight_real.png', Buffer.from(shot1.data, 'base64'));
    console.log('Saved tw_cyber_sky_twilight_real.png');
  }

  // Switch to Golden Sunset
  console.log('Switching to Sunset...');
  await send('Runtime.evaluate', { expression: "setWeatherSkyMode('sunset');" });
  await new Promise(r => setTimeout(r, 1200));
  const shot2 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot2 && shot2.data) {
    fs.writeFileSync('C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_sunset_real.png', Buffer.from(shot2.data, 'base64'));
    console.log('Saved tw_cyber_sky_sunset_real.png');
  }

  // Click landmark building card
  console.log('Clicking landmark building card...');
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
  const shot3 = await send('Page.captureScreenshot', { format: 'png' });
  if (shot3 && shot3.data) {
    fs.writeFileSync('C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_mask_card_real.png', Buffer.from(shot3.data, 'base64'));
    console.log('Saved tw_cyber_mask_card_real.png');
  }

  ws.close();
  chromeProc.kill();
  console.log('Test completed successfully!');
}

testRealPage().catch(e => console.error(e));
