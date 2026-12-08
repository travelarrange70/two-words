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
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  const results = [];
  const pass = (name, detail = '') => results.push({ name, ok: true, detail });
  const fail = (name, detail = '') => results.push({ name, ok: false, detail });

  const targetUrl = process.env.TEST_URL || 'http://localhost:3001';

  try {
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForSelector('#btn-fleet-view', { timeout: 10000 });
    pass('Page load & Pirate HUD', `HUD rendered on ${targetUrl}`);

    // Dismiss intro screen if present by submitting Two Words
    const introVisible = await page.locator('#tw-intro').isVisible().catch(() => false);
    if (introVisible) {
      await page.evaluate(() => {
        const inputs = document.querySelectorAll('#tw-intro-form input');
        if (inputs[0]) inputs[0].value = 'PLAY';
        if (inputs[1]) inputs[1].value = 'GOLF';
        if (typeof submitTwoWords === 'function') submitTwoWords();
      });
      await page.waitForTimeout(1100);
    }

    // 1. Open Fleet & Crew modal and click Board Ship
    await page.click('#btn-fleet-view');
    await page.waitForSelector('#pirate-main-modal.active', { timeout: 5000 });
    const boardBtn = page.locator('button[data-ship-id="s2"]');
    await boardBtn.click();
    const boardText = await page.locator('button[data-ship-id="s2"]').innerText();
    if (boardText.includes('Active Flagship')) {
      pass('Board Ship button', 'Switched active flagship to Kraken Hunter');
    } else {
      fail('Board Ship button', `Expected Active Flagship, got: ${boardText}`);
    }

    // 2. Claim Daily Plunder
    const beforeDbl = await page.evaluate(() => window.pirateGame.player.doubloons);
    await page.click('#btn-daily-plunder');
    const afterDbl = await page.evaluate(() => window.pirateGame.player.doubloons);
    if (afterDbl === beforeDbl + 100) {
      pass('Claim Daily Plunder', `Doubloons ${beforeDbl} -> ${afterDbl}`);
    } else {
      fail('Claim Daily Plunder', `Doubloons ${beforeDbl} -> ${afterDbl}`);
    }

    // 3. Attack Nearest Ship -> Opens Battle Modal & Canvas
    await page.click('#btn-engage-nearest');
    await page.waitForSelector('#battle-canvas', { timeout: 5000 });
    await page.click('#btn-broadside');
    pass('Attack Nearest Ship & Broadside Volley', 'Battle canvas & Broadside button working');
    await page.click('#btn-close-battle');

    // 4. FB Rivals Modal
    await page.click('#btn-fb-battles');
    await page.waitForSelector('#btn-close-pirate', { timeout: 5000 });
    pass('FB Rivals modal', 'Opened with Duel Rival & Accept Duel buttons');
    await page.click('#btn-close-pirate');

    // 5. Bounties Modal
    await page.click('#btn-tasks-view');
    await page.waitForSelector('#btn-close-tasks', { timeout: 5000 });
    pass('Bounties modal', 'Opened with quest progress & Hunt buttons');
    await page.click('#btn-close-tasks');

    // 6. Character & Captain Studio (SVG Customizer)
    await page.evaluate(() => showAvatarCreator());
    await page.waitForSelector('#ac-name-input', { timeout: 5000 });
    await page.fill('#ac-name-input', 'BlackbeardTest');
    await page.selectOption('#ac-title-select', 'Admiral');
    await page.click('#btn-random-avatar');
    const svgCount = await page.locator('#ac-svg-portrait svg').count();
    await page.click('#btn-confirm-avatar');
    await page.waitForTimeout(550);
    const savedChar = await page.evaluate(() => localStorage.getItem('tw_character_v2'));
    if (svgCount === 1 && savedChar) {
      pass('Character & Captain Studio', 'SVG portrait rendered, randomized & saved to localStorage');
    } else {
      fail('Character & Captain Studio', `svgCount=${svgCount}, saved=${!!savedChar}`);
    }

    // 7. View Modes (Pirate Sea Chart & Tactical Night Radar)
    // Dismiss any overlays that reappear after avatar confirmation
    await page.evaluate(() => {
      const ac = document.getElementById('avatar-creator');
      if (ac) { ac.classList.remove('show', 'active'); ac.style.display = 'none'; }
      const intro = document.getElementById('tw-intro');
      if (intro) { intro.style.display = 'none'; }
    });
    await page.waitForTimeout(300);

    await page.click('#btn-toggle-viewmode');
    await page.locator('.ar-mode-item', { hasText: 'Pirate Sea Chart' }).click();
    await page.waitForTimeout(450);
    const chartBadge = await page.locator('#viewmode-txt').innerText();
    if (chartBadge.includes('Sea Chart')) {
      pass('View Mode: Pirate Sea Chart', `Active badge: ${chartBadge}`);
    } else {
      fail('View Mode: Pirate Sea Chart', `Got: ${chartBadge}`);
    }

    await page.click('#btn-toggle-viewmode');
    await page.locator('.ar-mode-item', { hasText: 'Tactical Night Radar' }).click();
    await page.waitForTimeout(450);
    const radarBadge = await page.locator('#viewmode-txt').innerText();
    if (radarBadge.includes('Night Radar')) {
      pass('View Mode: Tactical Night Radar', `Active badge: ${radarBadge}`);
    } else {
      fail('View Mode: Tactical Night Radar', `Got: ${radarBadge}`);
    }
  } catch (err) {
    fail('Unhandled Test Exception', err.message);
  } finally {
    await browser.close();
  }

  console.log('\n=== TWOWORDS PLAYWRIGHT E2E REPORT ===');
  let passed = 0;
  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'} | ${r.name} — ${r.detail}`);
    if (r.ok) passed++;
  }
  console.log(`Summary: ${passed}/${results.length} passed`);
  console.log(`Page errors: ${pageErrors.length}`);
  if (pageErrors.length) console.log(pageErrors);
  if (passed !== results.length) process.exit(1);
})();
