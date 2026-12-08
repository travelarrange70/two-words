const puppeteer = require('puppeteer-core');
const fs = require('fs');

async function testSkyAndMasks() {
  console.log('Connecting to Chrome to capture TwoWords with realistic sky and masks...');
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });

  page.on('console', msg => {
    if (msg.type() === 'error' || msg.text().includes('Three.js')) {
      console.log('[Browser Console]', msg.text());
    }
  });

  console.log('Navigating to http://127.0.0.1:3000/index.html...');
  await page.goto('http://127.0.0.1:3000/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await new Promise(r => setTimeout(r, 2000));

  // Switch directly into Cyber 3D City AR mode
  console.log('Switching to Cyber 3D City mode...');
  await page.evaluate(() => {
    if (typeof selectARMode === 'function') {
      selectARMode('cyber');
    }
  });
  await new Promise(r => setTimeout(r, 2000));

  // Take screenshot 1: Twilight Cyber Masquerade
  await page.screenshot({ path: 'C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_twilight.png' });
  console.log('Captured C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_twilight.png');

  // Switch weather to sunset
  console.log('Switching weather to Golden Sunset...');
  await page.evaluate(() => {
    if (typeof setWeatherSkyMode === 'function') {
      setWeatherSkyMode('sunset');
    }
  });
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: 'C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_sunset.png' });
  console.log('Captured C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_sunset.png');

  // Switch weather to cyber rain
  console.log('Switching weather to Cyber Rain...');
  await page.evaluate(() => {
    if (typeof setWeatherSkyMode === 'function') {
      setWeatherSkyMode('rain');
    }
  });
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: 'C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_rain.png' });
  console.log('Captured C:/Users/x/.gemini/antigravity-ide/scratch/tw_cyber_sky_rain.png');

  await browser.close();
  console.log('All tests & screenshots completed successfully!');
}

testSkyAndMasks().catch(e => {
  console.error('Error during headless test:', e.message);
  process.exit(1);
});
