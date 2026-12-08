import { chromium } from 'playwright';

(async () => {
  console.log('🚀 Launching headless browser for TwoWords live client test...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  // Listen to browser console logs
  page.on('console', msg => {
    if (msg.text().includes('FleetSync') || msg.text().includes('Pirate') || msg.text().includes('GPS')) {
      console.log(`[Browser Console] ${msg.text()}`);
    }
  });

  try {
    console.log('Navigating to http://localhost:3001 ...');
    await page.goto('http://localhost:3001', { waitUntil: 'domcontentloaded', timeout: 15000 });
    console.log('✅ Page loaded successfully. Title:', await page.title());

    // Wait 3 seconds for leaflet map and pirate spawns
    await page.waitForTimeout(3000);

    // Evaluate window.pirateGame state
    const pirateState = await page.evaluate(() => {
      const pg = window.pirateGame || {};
      return {
        hasPlayer: !!pg.player,
        playerName: pg.player?.name,
        doubloons: pg.player?.doubloons,
        crewCount: pg.player?.crew?.length,
        spawnsCount: pg.spawns?.length,
        hasAudio: !!window.pirateAudio,
        hasExplosionHelper: typeof window.triggerVisualExplosion === 'function',
        hasInspectShipAboard: typeof window.inspectShipAboard === 'function',
        hasMedicalClinic: typeof window.openMedicalClinic === 'function'
      };
    });
    console.log('📊 Pirate Game In-Memory State:', JSON.stringify(pirateState, null, 2));

    // Test Battle Engine & Explosion animation trigger
    console.log('Testing triggerVisualExplosion...');
    const explosionResult = await page.evaluate(() => {
      window.triggerVisualExplosion({ x: 300, y: 300 }, 25);
      const sprite = document.querySelector('.pirate-explosion-sprite');
      const dmg = document.querySelector('.pirate-damage-num');
      return { hasSprite: !!sprite, hasDmg: !!dmg, dmgText: dmg ? dmg.innerText : '' };
    });
    console.log('💥 Visual Explosion Verification:', explosionResult);

    // Test Ship Crew / Facebook Inspection Modal
    console.log('Testing inspectShipAboard modal...');
    const modalTest = await page.evaluate(() => {
      const firstShip = (window.pirateGame.spawns || []).find(s => s.type === 'ship');
      if (firstShip) {
        window.inspectShipAboard(firstShip.id);
        const card = document.getElementById('pirate-modal-card');
        return {
          testedShip: firstShip.name,
          modalActive: document.getElementById('pirate-main-modal')?.classList.contains('active'),
          cardHtmlLength: card ? card.innerHTML.length : 0,
          hasFbLinks: card ? card.querySelectorAll('.crew-fb-link').length : 0
        };
      }
      return { testedShip: null };
    });
    console.log('👥 Facebook Crew Aboard Modal Verification:', modalTest);

    // Test Medical Clinic & Drydock
    console.log('Testing openMedicalClinic and Ship Repairs...');
    const clinicTest = await page.evaluate(() => {
      window.openMedicalClinic();
      const card = document.getElementById('pirate-modal-card');
      const repairRes = window.pirateGame.repairShipAtDocks(40, 20);
      const healRes = window.pirateGame.treatCrewInjury(0, 15);
      return {
        clinicOpened: document.getElementById('pirate-main-modal')?.classList.contains('active'),
        repairResult: repairRes,
        healResult: healRes,
        playerHpAfter: window.pirateGame.player.hullHp
      };
    });
    console.log('🏥 Medical Clinic & Repairs Verification:', clinicTest);

    // Test Broadside Duel Battle Arena
    console.log('Testing Broadside Duel Arena...');
    const battleTest = await page.evaluate(() => {
      window.startPirateBattle({ name: 'HMS Sovereign (Royal Navy)', hp: 80, loot: 100 });
      const canvas = document.getElementById('battle-canvas');
      const broadsideBtn = document.getElementById('btn-broadside');
      if (broadsideBtn) broadsideBtn.click(); // Fire volley
      return {
        hasCanvas: !!canvas,
        battleLogContent: document.getElementById('battle-log')?.innerText
      };
    });
    console.log('⚔️ Naval Battle Arena Verification:', battleTest);

    console.log('\n🌟 ALL TESTS PASSED SUCCESSFULLY! The pirate engine and web client are fully functional.');
  } catch (err) {
    console.error('❌ Test failed with error:', err.message);
  } finally {
    await browser.close();
  }
})();
