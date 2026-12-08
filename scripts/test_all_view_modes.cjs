const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:\\Users\\x\\AppData\\Local\\ms-playwright\\chromium_headless_shell-1255\\chrome-headless-shell-win64\\chrome-headless-shell.exe'
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);

  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  const modes = [
    { name: 'First Person AR', key: 'firstperson', expectedBadge: 'First Person' },
    { name: 'Daylight 3D Map', key: 'realmap', expectedBadge: 'Daylight 3D' },
    { name: 'Cyber 3D City', key: 'cyber', expectedBadge: 'Cyber 3D City' },
    { name: 'Pirate Sea Chart', key: 'piratechart', expectedBadge: 'Sea Chart' },
    { name: 'Tactical Night Radar', key: 'radar', expectedBadge: 'Night Radar' },
    { name: 'Street View AR', key: 'streetview', expectedBadge: 'Street View AR' },
    { name: 'Satellite 3D', key: 'satellite', expectedBadge: 'Satellite 3D' },
    { name: 'Device Camera AR', key: 'camera', expectedBadge: 'Camera AR' }
  ];

  const url = process.env.TEST_URL || 'http://localhost:3001';
  console.log(`Testing all 8 View Modes on ${url} ...`);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Dismiss intro overlay if present
  await page.evaluate(() => {
    const intro = document.getElementById('tw-intro');
    if (intro) intro.remove();
  });
  await page.waitForTimeout(300);

  let passed = 0;
  for (const m of modes) {
    try {
      await page.click('#btn-toggle-viewmode');
      await page.waitForTimeout(100);
      await page.locator('.ar-mode-item', { hasText: m.name }).click();
      await page.waitForTimeout(300);

      const badgeText = await page.locator('#viewmode-txt').innerText();
      const isMatch = badgeText.includes(m.expectedBadge);
      if (isMatch) {
        console.log(`✅ PASS: ${m.name} -> badge: "${badgeText}"`);
        passed++;
      } else {
        console.error(`❌ FAIL: ${m.name} -> expected "${m.expectedBadge}", got "${badgeText}"`);
      }
    } catch (err) {
      console.error(`❌ ERROR testing ${m.name}:`, err.message);
    }
  }

  // Also test tapping the AR mode badge in AR view to trigger the sliding chip strip
  try {
    const badge = page.locator('#ar-gmaps-badge-txt');
    if (await badge.isVisible()) {
      await badge.click();
      await page.waitForTimeout(300);
      const stripVisible = await page.evaluate(() => {
        const s = document.getElementById('ar-mode-strip');
        return s && s.classList.contains('ar-mode-strip-visible');
      });
      if (stripVisible) {
        console.log('✅ PASS: AR Mode badge click opened #ar-mode-strip sliding chip bar');
        passed++;
      } else {
        console.error('❌ FAIL: #ar-mode-strip was not visible after clicking AR mode badge');
      }
    }
  } catch (err) {
    console.error('❌ ERROR testing AR mode strip:', err.message);
  }

  console.log(`\nView Modes Summary: ${passed}/${modes.length + 1} passed, Page errors: ${pageErrors.length}`);
  await browser.close();
  if (passed !== modes.length + 1 || pageErrors.length > 0) process.exit(1);
})();
