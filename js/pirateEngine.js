/**
 * pirateEngine.js - GPS Map Pirate Overlays, Zelda Real-Time Ship Battles & Facebook Social HUD
 */

import { getPirateSvg } from './svgAssets.js';

(function () {
  // Styles for Pirate UI, Battles & Social HUD
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    /* Floating Pirate HUD Quick Action Bar */
    .pirate-quick-hud {
      position: absolute;
      top: 66px;
      right: 16px;
      z-index: 10002;
      display: flex;
      gap: 8px;
    }
    .pirate-hud-btn {
      background: linear-gradient(135deg, #0F4C5C 0%, #1D8A99 100%);
      color: #FFF3E0;
      border: 1.5px solid #E09F3E;
      border-radius: 20px;
      padding: 6px 14px;
      font-size: 0.78rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(15, 76, 92, 0.55), inset 0 1px 0 rgba(255, 243, 224, 0.25);
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .pirate-hud-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(244, 201, 93, 0.35), inset 0 1px 0 rgba(255, 243, 224, 0.4);
      background: linear-gradient(135deg, #1D8A99 0%, #2A9D8F 100%);
      border-color: #F4C95D;
    }

    /* Pirate Modal Overlays */
    .pirate-modal {
      position: fixed;
      inset: 0;
      z-index: 100000;
      background: rgba(8, 10, 16, 0.88);
      backdrop-filter: blur(14px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
      box-sizing: border-box;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.25s ease;
    }
    .pirate-modal.active {
      opacity: 1;
      pointer-events: auto;
    }
    .pirate-card {
      width: 100%;
      max-width: 540px;
      max-height: calc(100dvh - 24px);
      overflow-y: auto;
      background: linear-gradient(165deg, rgba(15, 76, 92, 0.96) 0%, rgba(11, 34, 46, 0.98) 100%);
      border: 2px solid #E09F3E;
      border-radius: 18px;
      box-shadow: 0 14px 44px rgba(0, 0, 0, 0.75), 0 0 28px rgba(244, 201, 93, 0.18), inset 0 1px 0 rgba(255, 243, 224, 0.15);
      color: #FFF3E0;
      padding: 18px;
      box-sizing: border-box;
      position: relative;
    }
    #battle-canvas {
      max-width: 100%;
      height: auto;
      display: block;
    }
    .pirate-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(197, 155, 39, 0.3);
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .pirate-title {
      font-size: 1.25rem;
      font-weight: 900;
      color: #ffdf78;
      display: flex;
      align-items: center;
      gap: 10px;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }
    .pirate-close {
      background: rgba(255,255,255,0.1);
      border: 1px solid rgba(255,255,255,0.2);
      color: #fff;
      font-size: 1.1rem;
      border-radius: 50%;
      width: 32px;
      height: 32px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* FB Friend List & Challenge Cards */
    .fb-connect-banner {
      background: #1877f2;
      color: #fff;
      padding: 12px 18px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .fb-friend-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(197, 155, 39, 0.2);
      border-radius: 12px;
      padding: 12px;
      margin-bottom: 10px;
    }

    /* Zelda Real-Time Naval Battle Arena */
    #battle-canvas {
      width: 100%;
      height: 280px;
      background: radial-gradient(circle at center, #0a3356 0%, #031526 100%);
      border: 2px solid #3ca5ff;
      border-radius: 14px;
      display: block;
      margin: 12px 0;
      box-shadow: inset 0 0 40px rgba(0,0,0,0.8);
    }
    .battle-controls {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 10px;
      margin-top: 10px;
    }
    .btn-action {
      background: linear-gradient(180deg, #d4af37 0%, #8c6d1f 100%);
      color: #1a0f00;
      font-weight: 900;
      font-size: 0.85rem;
      border: 1px solid #ffe885;
      border-radius: 10px;
      padding: 10px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    .btn-action:hover {
      filter: brightness(1.15);
    }
    .btn-action:active {
      transform: scale(0.96);
    }

    /* Fleet/Tasks Grid */
    .pirate-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 12px;
      margin-top: 14px;
    }
    .pirate-fleet-card {
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(212, 175, 55, 0.3);
      border-radius: 12px;
      padding: 14px;
    }

    /* Context-Adaptive Modular HUD (80/20 + Progressive Disclosure) */
    .pirate-quick-hud {
      opacity: 0.22;
      transition: opacity 0.25s ease;
    }
    .pirate-quick-hud:hover,
    body.hud-in-combat .pirate-quick-hud,
    body.hud-in-fleet .pirate-quick-hud {
      opacity: 1;
    }
    #pirate-adaptive-hud {
      position: fixed;
      bottom: 84px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 10001;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      opacity: 0.18;
      transition: opacity 0.25s ease, transform 0.25s ease;
      pointer-events: auto;
    }
    #pirate-adaptive-hud:hover,
    body.hud-in-combat #pirate-adaptive-hud,
    body.hud-has-target #pirate-adaptive-hud {
      opacity: 1;
    }
    #pirate-target-frame {
      display: none;
      align-items: center;
      gap: 8px;
      background: rgba(15, 76, 92, 0.92);
      border: 1.5px solid #E65F5C;
      border-radius: 12px;
      padding: 4px 12px;
      color: #FFF3E0;
      font-size: 0.74rem;
      font-weight: 800;
      box-shadow: 0 4px 14px rgba(0,0,0,0.5);
    }
    body.hud-has-target #pirate-target-frame {
      display: flex;
    }
    .pirate-glance-cluster {
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: rgba(11, 34, 46, 0.88);
      border: 1.5px solid #E09F3E;
      border-radius: 14px;
      padding: 6px 10px;
      backdrop-filter: blur(10px);
      box-shadow: 0 6px 22px rgba(0,0,0,0.55);
    }
    .pirate-glance-bars {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .pirate-bar-track {
      width: 96px;
      height: 7px;
      background: rgba(255,255,255,0.12);
      border-radius: 999px;
      overflow: hidden;
    }
    .pirate-bar-fill-hp {
      height: 100%;
      width: 100%;
      background: linear-gradient(90deg, #E65F5C, #F4C95D);
      transition: width 0.25s ease;
    }
    .pirate-bar-fill-focus {
      height: 100%;
      width: 85%;
      background: linear-gradient(90deg, #1D8A99, #48CAE4);
      transition: width 0.25s ease;
    }
    .pirate-action-slots {
      display: flex;
      gap: 6px;
      justify-content: center;
    }
    .pirate-slot-btn {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      border: 1.5px solid rgba(224, 159, 62, 0.75);
      background: linear-gradient(135deg, #0F4C5C 0%, #152D38 100%);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      transition: transform 0.15s ease, border-color 0.15s ease;
    }
    .pirate-slot-btn:hover {
      transform: translateY(-2px);
      border-color: #F4C95D;
    }
  `;
  document.head.appendChild(styleEl);

  // Setup DOM Elements for Quick HUD
  function setupPirateUI() {
    const hud = document.createElement('div');
    hud.className = 'pirate-quick-hud';
    hud.innerHTML = `
      <button class="pirate-hud-btn" id="btn-fleet-view">
        <span>🏴‍☠️</span> Fleet & Crew
      </button>
      <button class="pirate-hud-btn" id="btn-fb-battles">
        <span>⚔️</span> FB Rivals
      </button>
      <button class="pirate-hud-btn" id="btn-tasks-view">
        <span>📜</span> Bounties
      </button>
      <button class="pirate-hud-btn" id="btn-pirate-mute" title="Toggle Sound & Haptics" onclick="if(window.pirateAudio){const m=window.pirateAudio.toggleMute();this.innerHTML=m?'<span>🔇</span> Muted':'<span>🔊</span> Sound';}">
        <span>🔊</span> Sound
      </button>
    `;

    const adaptiveHud = document.createElement('div');
    adaptiveHud.id = 'pirate-adaptive-hud';
    adaptiveHud.innerHTML = `
      <div id="pirate-target-frame">
        <span id="pirate-target-name">Target Ship</span>
        <div class="pirate-bar-track" style="width:72px;"><div id="pirate-target-hp" class="pirate-bar-fill-hp"></div></div>
      </div>
      <div class="pirate-glance-cluster">
        <div class="pirate-glance-bars">
          <div class="pirate-bar-track" title="Hull HP"><div id="pirate-hud-hp" class="pirate-bar-fill-hp"></div></div>
          <div class="pirate-bar-track" title="Focus Stamina"><div id="pirate-hud-focus" class="pirate-bar-fill-focus"></div></div>
        </div>
        <div class="pirate-action-slots">
          <button class="pirate-slot-btn" title="Storm Sun-Sails (Boost)" onclick="window.setPirateHudState && window.setPirateHudState({ inCombat: !document.body.classList.contains('hud-in-combat') })">${getPirateSvg('stormSunSails', 24)}</button>
          <button class="pirate-slot-btn" title="Brass Focus-Spyglass (Target)" onclick="window.setPirateHudState && window.setPirateHudState({ hasTarget: !document.body.classList.contains('hud-has-target'), targetName: 'Rival Sloop', targetHpPct: 72 })">${getPirateSvg('brassSpyglass', 24)}</button>
          <button class="pirate-slot-btn" title="Ginger-Grog Flask (Stamina)" onclick="window.openMedicalClinic && window.openMedicalClinic()">${getPirateSvg('gingerGrogFlask', 24)}</button>
          <button class="pirate-slot-btn" title="Fleet & Booty" onclick="document.getElementById('btn-fleet-view')?.click()">${getPirateSvg('sunlitDoubloon', 24)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(adaptiveHud);

    window.setPirateHudState = function (opts = {}) {
      if (typeof opts.inCombat === 'boolean') document.body.classList.toggle('hud-in-combat', opts.inCombat);
      if (typeof opts.hasTarget === 'boolean') document.body.classList.toggle('hud-has-target', opts.hasTarget);
      if (typeof opts.inFleet === 'boolean') document.body.classList.toggle('hud-in-fleet', opts.inFleet);
      if (opts.targetName) {
        const el = document.getElementById('pirate-target-name');
        if (el) el.textContent = opts.targetName;
      }
      if (typeof opts.targetHpPct === 'number') {
        const hp = document.getElementById('pirate-target-hp');
        if (hp) hp.style.width = Math.max(0, Math.min(100, opts.targetHpPct)) + '%';
      }
      if (typeof opts.hpPct === 'number') {
        const selfHp = document.getElementById('pirate-hud-hp');
        if (selfHp) selfHp.style.width = Math.max(0, Math.min(100, opts.hpPct)) + '%';
      }
      if (typeof opts.focusPct === 'number') {
        const focusEl = document.getElementById('pirate-hud-focus');
        if (focusEl) focusEl.style.width = Math.max(0, Math.min(100, opts.focusPct)) + '%';
      }
    };
    const pInit = window.pirateGame?.player;
    if (pInit && pInit.maxHullHp > 0) {
      window.setPirateHudState({ hpPct: (pInit.hullHp / pInit.maxHullHp) * 100 });
    }
    (document.getElementById('app') || document.body).appendChild(hud);

    // Modal Container
    const modal = document.createElement('div');
    modal.className = 'pirate-modal';
    modal.id = 'pirate-main-modal';
    modal.innerHTML = `
      <div class="pirate-card" id="pirate-modal-card">
        <!-- Content dynamic -->
      </div>
    `;
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('active');
        if (battleAnimId) {
          cancelAnimationFrame(battleAnimId);
          battleAnimId = null;
        }
        window.setPirateHudState?.({ inCombat: false, hasTarget: false });
      }
    });

    document.getElementById('btn-fleet-view').onclick = () => showFleetModal();
    document.getElementById('btn-fb-battles').onclick = () => showFacebookModal();
    document.getElementById('btn-tasks-view').onclick = () => showTasksModal();
  }

  // Real-Time Zelda Action Ship Battle State & Loop
  let battleState = null;
  let battleAnimId = null;

  window.startPirateBattle = function (enemy) {
    // Automatically trigger immersive 3D / AR Battle View Mode
    if (typeof window.selectARMode === 'function') {
      window.selectARMode('cyber'); // Dramatic 3D Battle Arena View
    } else if (typeof window.toggleLiveARMode === 'function') {
      window.toggleLiveARMode();
    }

    const modal = document.getElementById('pirate-main-modal');
    const card = document.getElementById('pirate-modal-card');

    card.innerHTML = `
      <div class="pirate-header">
        <div class="pirate-title">⚔️ High Seas Skirmish</div>
        <button class="pirate-close" id="btn-close-battle">✕</button>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 700;">
        <span style="color: #64b5f6;">⛵ You: ${window.pirateGame.player.activeShip.name} (<span id="player-hp">${window.pirateGame.player.hullHp}</span> HP)</span>
        <span style="color: #ef5350;">🏴‍☠️ ${enemy.name} (<span id="enemy-hp">${enemy.hp}</span> HP)</span>
      </div>
      <canvas id="battle-canvas" width="480" height="260"></canvas>
      <div style="display:flex; justify-content:center; gap:6px; margin-top:6px;">
        <button type="button" id="ammo-standard" class="ammo-btn active" style="padding:3px 8px; font-size:0.7rem; border-radius:6px; border:1px solid #ffd700; background:rgba(255,215,0,0.25); color:#fff; cursor:pointer;">💣 Iron Shot</button>
        <button type="button" id="ammo-chain" class="ammo-btn" style="padding:3px 8px; font-size:0.7rem; border-radius:6px; border:1px solid #00e5ff; background:rgba(0,229,255,0.1); color:#fff; cursor:pointer;">⛓️ Chain Shot</button>
        <button type="button" id="ammo-greekfire" class="ammo-btn" style="padding:3px 8px; font-size:0.7rem; border-radius:6px; border:1px solid #ff3366; background:rgba(255,51,102,0.1); color:#fff; cursor:pointer;">🔥 Greek Fire</button>
      </div>
      <div class="battle-controls">
        <button class="btn-action" id="btn-broadside">
          <span>💣</span> Broadside Volley
        </button>
        <button class="btn-action" id="btn-maneuver">
          <span>💨</span> Tack to Wind
        </button>
        <button class="btn-action" id="btn-board">
          <span>🗡️</span> Board & Slash
        </button>
      </div>
      <div id="battle-log" style="margin-top: 10px; font-size: 0.8rem; height: 50px; overflow-y: auto; color: #ffeb3b; background: rgba(0,0,0,0.4); padding: 6px; border-radius: 6px;">
        Combat initiated with ${enemy.name}! Ready the guns!
      </div>
    `;
    modal.classList.add('active');
    window.setPirateHudState?.({
      inCombat: true,
      hasTarget: true,
      targetName: enemy.name,
      targetHpPct: 100,
      hpPct: window.pirateGame.player.maxHullHp > 0 ? (window.pirateGame.player.hullHp / window.pirateGame.player.maxHullHp) * 100 : 100
    });

    document.getElementById('btn-close-battle').onclick = () => {
      modal.classList.remove('active');
      if (battleAnimId) {
        cancelAnimationFrame(battleAnimId);
        battleAnimId = null;
      }
      window.setPirateHudState?.({ inCombat: false, hasTarget: false });
    };

    const canvas = document.getElementById('battle-canvas');
    const ctx = canvas.getContext('2d');

    // Initialize mini Zelda/Action ship arena
    battleState = {
      player: { x: 80, y: 130, angle: 0, speed: 1.5, hp: window.pirateGame.player.hullHp },
      enemy: { x: 380, y: 130, angle: Math.PI, speed: 1.2, hp: enemy.hp, maxHp: enemy.hp, name: enemy.name, loot: enemy.loot || 60 },
      cannonballs: [],
      particles: [],
      floatingTexts: [],
      hitStopUntil: 0,
      shake: 0
    };

    function spawnBattleParticles(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1 + Math.random() * 3.5;
        battleState.particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 1.0,
          decay: 0.03 + Math.random() * 0.03,
          size: 2 + Math.random() * 3,
          color
        });
      }
    }

    function spawnFloatingText(x, y, text, color, isCrit) {
      battleState.floatingTexts.push({
        x, y,
        text,
        color: color || '#fff',
        isCrit: Boolean(isCrit),
        life: 1.0,
        vy: isCrit ? -1.4 : -0.9
      });
    }

    function addBattleLog(msg) {
      const log = document.getElementById('battle-log');
      if (log) {
        log.innerHTML += `<div>• ${msg}</div>`;
        log.scrollTop = log.scrollHeight;
      }
    }

    let selectedAmmo = 'standard';
    const ammoConfig = {
      standard: { name: 'Iron Shot', dmg: 20, speed: 5, color: '#fbbf24', radius: 4 },
      chain: { name: 'Chain Shot', dmg: 14, speed: 4.2, color: '#00e5ff', radius: 3, slowTarget: true },
      greekfire: { name: 'Greek Fire', dmg: 32, speed: 5.5, color: '#ff3366', radius: 5, burnEffect: true }
    };

    function setAmmo(type) {
      selectedAmmo = type;
      ['ammo-standard', 'ammo-chain', 'ammo-greekfire'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
          const isCurr = id === `ammo-${type}`;
          btn.style.background = isCurr ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.06)';
          btn.style.boxShadow = isCurr ? '0 0 8px currentColor' : 'none';
        }
      });
      addBattleLog(`Switched armament to ${ammoConfig[type].name}!`);
    }

    const bStd = document.getElementById('ammo-standard');
    const bChn = document.getElementById('ammo-chain');
    const bGrk = document.getElementById('ammo-greekfire');
    if (bStd) bStd.onclick = () => setAmmo('standard');
    if (bChn) bChn.onclick = () => setAmmo('chain');
    if (bGrk) bGrk.onclick = () => setAmmo('greekfire');

    // Action Triggers with Sound Effects
    let broadsideCooldown = false;
    const broadsideBtn = document.getElementById('btn-broadside');
    const broadsideDefaultHtml = broadsideBtn.innerHTML;
    broadsideBtn.onclick = () => {
      if (broadsideCooldown) return;
      broadsideCooldown = true;
      broadsideBtn.disabled = true;
      broadsideBtn.style.opacity = '0.55';
      broadsideBtn.innerHTML = '⏳ Reloading...';
      setTimeout(() => {
        broadsideCooldown = false;
        broadsideBtn.disabled = false;
        broadsideBtn.style.opacity = '';
        broadsideBtn.innerHTML = broadsideDefaultHtml;
      }, 650);

      if (window.pirateAudio) window.pirateAudio.playCannon();
      const ammo = ammoConfig[selectedAmmo] || ammoConfig.standard;
      const shipBonus = Math.round(((window.pirateGame.player.activeShip?.attack || 25) - 25) * 0.25);
      // Aim directly toward enemy ship with slight spread
      const baseAim = Math.atan2(
        battleState.enemy.y - battleState.player.y,
        battleState.enemy.x - battleState.player.x
      );
      battleState.player.angle = baseAim;
      // Cannon muzzle flash particles
      for (let m = 0; m < 8; m++) {
        battleState.particles.push({
          x: battleState.player.x + Math.cos(baseAim) * 20,
          y: battleState.player.y + Math.sin(baseAim) * 20 + (Math.random() - 0.5) * 10,
          vx: Math.cos(baseAim) * (1.5 + Math.random() * 2.5),
          vy: Math.sin(baseAim) * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.2,
          life: 1,
          decay: 0.08 + Math.random() * 0.05,
          size: 3 + Math.random() * 4,
          color: m % 2 === 0 ? '#fde047' : '#fb923c'
        });
      }
      // Fire cannon volley toward enemy with slight spread
      for (let i = -1; i <= 1; i++) {
        const aimAngle = baseAim + i * 0.14;
        battleState.cannonballs.push({
          x: battleState.player.x + Math.cos(baseAim) * 18,
          y: battleState.player.y + Math.sin(baseAim) * 18,
          vx: Math.cos(aimAngle) * ammo.speed,
          vy: Math.sin(aimAngle) * ammo.speed,
          isPlayer: true,
          damage: ammo.dmg + shipBonus,
          color: ammo.color,
          radius: ammo.radius,
          type: selectedAmmo
        });
      }
      addBattleLog(`Fired ${ammo.name} volley!`);
    };

    document.getElementById('btn-maneuver').onclick = () => {
      if (window.pirateAudio) window.pirateAudio.playWhoosh();
      battleState.player.y = Math.max(36, Math.min(224, battleState.player.y + (Math.random() - 0.5) * 80));
      // Close distance toward enemy so boarding becomes reachable
      if (battleState.player.x < battleState.enemy.x - 110) {
        battleState.player.x = Math.min(battleState.enemy.x - 105, battleState.player.x + 55);
      }
      addBattleLog('Maneuvered with the wind, closing range!');
    };

    document.getElementById('btn-board').onclick = () => {
      const dist = Math.hypot(battleState.player.x - battleState.enemy.x, battleState.player.y - battleState.enemy.y);
      if (dist < 140) {
        if (window.pirateAudio) window.pirateAudio.playSwordClash();
        const dmg = 35 + Math.floor(Math.random() * 20);
        battleState.enemy.hp -= dmg;
        battleState.shake = 8;
        addBattleLog(`Boarding crew slashed the deck for ${dmg} damage!`);
        checkBattleWin();
      } else {
        addBattleLog(`Too far to grapple (${Math.round(dist)}m)! Maneuver closer first!`);
      }
    };

    function checkBattleWin() {
      const eHpEl = document.getElementById('enemy-hp');
      const pHpEl = document.getElementById('player-hp');
      if (eHpEl) eHpEl.innerText = Math.max(0, battleState.enemy.hp);
      if (pHpEl) pHpEl.innerText = Math.max(0, battleState.player.hp);

      if (battleState.enemy.hp <= 0) {
        if (window.pirateAudio) window.pirateAudio.playVictory();
        const rarity = typeof window.pirateGame.rollLootRarity === 'function'
          ? window.pirateGame.rollLootRarity()
          : { tier: 'Common', multiplier: 1 };
        const lootAmt = Math.round((battleState.enemy.loot || 60) * rarity.multiplier);
        window.pirateGame.player.unsecuredCargo = (window.pirateGame.player.unsecuredCargo || 0) + lootAmt;
        window.pirateGame.player.winStreak = (window.pirateGame.player.winStreak || 0) + 1;
        addBattleLog(`VICTORY! Sunk ${battleState.enemy.name}! [${rarity.tier}] +${lootAmt} Unsecured Cargo (bank at Port)!`);
        savePirateProgress();
        // Autosave to Express backend
        fetch('/api/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(window.pirateGame.player)
        }).catch(() => { });
        if (window.pirateGame.tasks[0] && !window.pirateGame.tasks[0].completed) {
          window.pirateGame.tasks[0].progress++;
          if (window.pirateGame.tasks[0].progress >= window.pirateGame.tasks[0].goal) {
            window.pirateGame.tasks[0].completed = true;
          }
        }
        setTimeout(() => modal.classList.remove('active'), 2500);
      } else if (battleState.player.hp <= 0) {
        const lostCargo = window.pirateGame.player.unsecuredCargo || 0;
        window.pirateGame.player.unsecuredCargo = 0;
        window.pirateGame.player.voyageStreak = 0;
        window.pirateGame.player.winStreak = 0;
        window.pirateGame.player.hullHp = 15;
        savePirateProgress();
        addBattleLog(`DEFEAT! ${battleState.enemy.name} crippled your hull!${lostCargo > 0 ? ` Lost ${lostCargo} unsecured cargo.` : ''} Limping back to port...`);
        setTimeout(() => modal.classList.remove('active'), 2500);
      }
    }

    // Mini battle render loop
    let tick = 0;
    function drawPirateShip(ctx, x, y, isEnemy, isBurning, tick, hpPct) {
      const dir = isEnemy ? -1 : 1;
      const sway = Math.sin(tick * 0.06 + (isEnemy ? 2 : 0)) * 2.5;
      ctx.save();
      ctx.translate(x, y);

      // Wake trail behind stern
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2;
      for (let w = 0; w < 3; w++) {
        const offset = ((tick * 0.8 + w * 10) % 24);
        ctx.globalAlpha = Math.max(0, 0.35 - offset / 30);
        ctx.beginPath();
        ctx.moveTo(-dir * (20 + offset), -5 - w * 2);
        ctx.lineTo(-dir * (30 + offset), -7 - w * 2);
        ctx.moveTo(-dir * (20 + offset), 5 + w * 2);
        ctx.lineTo(-dir * (30 + offset), 7 + w * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Tapered anime hull + ink outline
      ctx.save();
      ctx.scale(dir, 1);
      ctx.fillStyle = isBurning ? '#fb923c' : (isEnemy ? '#dc2626' : '#2563eb');
      ctx.strokeStyle = '#121826';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-22, -10);
      ctx.lineTo(10, -11);
      ctx.quadraticCurveTo(24, -6, 28, 0);
      ctx.quadraticCurveTo(24, 6, 10, 11);
      ctx.lineTo(-22, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Deck planking
      ctx.fillStyle = isEnemy ? '#7f1d1d' : '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-18, -7);
      ctx.lineTo(8, -8);
      ctx.quadraticCurveTo(18, -4, 21, 0);
      ctx.quadraticCurveTo(18, 4, 8, 8);
      ctx.lineTo(-18, 7);
      ctx.closePath();
      ctx.fill();

      // Bowsprit
      ctx.strokeStyle = '#121826';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(36, 0);
      ctx.stroke();

      // Billowing anime sails with crisp ink outline
      ctx.fillStyle = isEnemy ? '#fee2e2' : '#fffdf7';
      ctx.strokeStyle = '#121826';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.quadraticCurveTo(6 + sway, 0, -4, 14);
      ctx.quadraticCurveTo(1 + sway * 0.4, 0, -4, -14);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(9, -10);
      ctx.quadraticCurveTo(16 + sway * 0.8, 0, 9, 10);
      ctx.quadraticCurveTo(12 + sway * 0.3, 0, 9, -10);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // JRPG-framed HP bar above ship
      ctx.fillStyle = '#121826';
      ctx.fillRect(-23, -25, 46, 7);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-22, -24, 44, 5);
      ctx.fillStyle = isEnemy ? '#ef4444' : '#38bdf8';
      ctx.fillRect(-22, -24, 44 * hpPct, 5);
      ctx.restore();
    }

    function renderBattle() {
      if (battleState.hitStopUntil && performance.now() < battleState.hitStopUntil) {
        battleAnimId = requestAnimationFrame(renderBattle);
        return;
      }
      tick++;
      ctx.save();
      if (battleState.shake > 0) {
        ctx.translate((Math.random() - 0.5) * battleState.shake, (Math.random() - 0.5) * battleState.shake);
        battleState.shake *= 0.85;
        if (battleState.shake < 0.5) battleState.shake = 0;
      }
      // Vibrant cel-shaded anime ocean backdrop
      const oceanGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      oceanGrad.addColorStop(0, '#0c4196');
      oceanGrad.addColorStop(0.55, '#19b5e5');
      oceanGrad.addColorStop(1, '#38d9ff');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Stepped anime wave bands & crisp foam highlights
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      for (let i = 0; i < 7; i++) {
        const rx = (tick * (1.2 + (i % 3) * 0.4) + i * 85) % (canvas.width + 60) - 60;
        const ry = (i * 38 + 14) % canvas.height;
        ctx.fillRect(rx, ry, 44, 3);
      }

      // Anime action speed-lines during impact shake
      if (battleState.shake > 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2;
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2 + tick * 0.05;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * 140, cy + Math.sin(ang) * 90);
          ctx.lineTo(cx + Math.cos(ang) * 280, cy + Math.sin(ang) * 180);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Greek Fire burn-over-time tick
      if (battleState.enemy.burnTicks > 0 && tick % 45 === 0 && battleState.enemy.hp > 0) {
        battleState.enemy.hp -= 5;
        battleState.enemy.burnTicks--;
        addBattleLog('🔥 Greek Fire burns enemy hull for 5 damage!');
        checkBattleWin();
      }

      // Update & Draw Enemy AI + Telegraph
      if (battleState.enemy.hp > 0) {
        const spd = battleState.enemy.speed || 1;
        battleState.enemy.y = Math.max(30, Math.min(230, battleState.enemy.y + Math.sin(tick * 0.05 * spd) * 1.5 * spd));
        const fireInterval = Math.max(55, Math.round(75 / spd));
        const ticksToFire = fireInterval - (tick % fireInterval);
        if (ticksToFire <= 24) {
          // Anime telegraph '!' before enemy fires
          ctx.save();
          ctx.fillStyle = ticksToFire % 8 < 4 ? '#ef4444' : '#fde047';
          ctx.strokeStyle = '#121826';
          ctx.lineWidth = 3;
          ctx.font = 'bold 20px sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeText('!', battleState.enemy.x, battleState.enemy.y - 34);
          ctx.fillText('!', battleState.enemy.x, battleState.enemy.y - 34);
          ctx.restore();
        }
        if (tick % fireInterval === 0) {
          // Enemy fires
          battleState.cannonballs.push({
            x: battleState.enemy.x - 18,
            y: battleState.enemy.y,
            vx: -4,
            vy: (battleState.player.y - battleState.enemy.y) * 0.03,
            isPlayer: false
          });
        }
        // Draw enemy ship + HP bar
        const eMax = battleState.enemy.maxHp || 100;
        const ePct = Math.max(0, Math.min(1, battleState.enemy.hp / eMax));
        drawPirateShip(ctx, battleState.enemy.x, battleState.enemy.y, true, battleState.enemy.burnTicks > 0, tick, ePct);
        ctx.save();
        ctx.translate(battleState.enemy.x, battleState.enemy.y);
        // Focus / Combo HUD Badge on Battle Canvas
      if ((battleState.combo || 0) > 0) {
        battleState.comboTimer = (battleState.comboTimer || 0) - 1;
        if (battleState.comboTimer <= 0) {
          battleState.combo = 0;
        } else {
          ctx.save();
          ctx.fillStyle = '#121826';
          ctx.fillRect(10, 10, 118, 26);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.strokeRect(10, 10, 118, 26);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`FOCUS x${battleState.combo}!`, 18, 28);
          ctx.restore();
        }
      }

      // Update & Draw Particles
      for (let i = battleState.particles.length - 1; i >= 0; i--) {
        const p = battleState.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
          battleState.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Update & Draw Floating Damage Numbers
      for (let i = battleState.floatingTexts.length - 1; i >= 0; i--) {
        const ft = battleState.floatingTexts[i];
        ft.y += ft.vy;
        ft.life -= 0.025;
        if (ft.life <= 0) {
          battleState.floatingTexts.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = ft.isCrit ? 'bold 16px sans-serif' : 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      }

      // Update & Draw Player Ship + HP bar
      const pMax = window.pirateGame.player.maxHullHp || 100;
      const pPct = Math.max(0, Math.min(1, battleState.player.hp / pMax));
      drawPirateShip(ctx, battleState.player.x, battleState.player.y, false, false, tick, pPct);
      ctx.save();
      ctx.translate(battleState.player.x, battleState.player.y);
      // Focus / Combo HUD Badge on Battle Canvas
      if ((battleState.combo || 0) > 0) {
        battleState.comboTimer = (battleState.comboTimer || 0) - 1;
        if (battleState.comboTimer <= 0) {
          battleState.combo = 0;
        } else {
          ctx.save();
          ctx.fillStyle = '#121826';
          ctx.fillRect(10, 10, 118, 26);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.strokeRect(10, 10, 118, 26);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`FOCUS x${battleState.combo}!`, 18, 28);
          ctx.restore();
        }
      }

      // Update & Draw Particles
      for (let i = battleState.particles.length - 1; i >= 0; i--) {
        const p = battleState.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
          battleState.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Update & Draw Floating Damage Numbers
      for (let i = battleState.floatingTexts.length - 1; i >= 0; i--) {
        const ft = battleState.floatingTexts[i];
        ft.y += ft.vy;
        ft.life -= 0.025;
        if (ft.life <= 0) {
          battleState.floatingTexts.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = ft.isCrit ? 'bold 16px sans-serif' : 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // Update Cannonballs
      for (let i = battleState.cannonballs.length - 1; i >= 0; i--) {
        const b = battleState.cannonballs[i];
        b.x += b.vx;
        b.y += b.vy;

        ctx.fillStyle = b.color || (b.isPlayer ? '#ffd700' : '#ff5252');
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius || 4, 0, Math.PI * 2);
        ctx.fill();

        // Hit player
        if (!b.isPlayer && Math.hypot(b.x - battleState.player.x, b.y - battleState.player.y) < 18) {
          const dmg = 12 + Math.floor(Math.random() * 6);
          battleState.player.hp -= dmg;
          window.pirateGame.player.hullHp = Math.max(0, battleState.player.hp);
          battleState.shake = 7;
          if (window.pirateAudio) window.pirateAudio.playHit();
          spawnBattleParticles(battleState.player.x, battleState.player.y, '#ff5252', 12);
          spawnFloatingText(battleState.player.x, battleState.player.y - 18, `-${dmg}`, '#ff5252', false);
          // Random crew member injury chance during battle
          if (Math.random() < 0.4 && window.pirateGame.player.crew.length) {
            const injured = window.pirateGame.player.crew[Math.floor(Math.random() * window.pirateGame.player.crew.length)];
            injured.injury = 'Shrapnel Wound (Needs Clinic)';
            injured.status = 'Injured in Battle';
            injured.hp = Math.max(20, (injured.hp || 100) - 25);
            addBattleLog(`⚠️ ${injured.name} sustained an injury: ${injured.injury}!`);
          }
          if (window.triggerVisualExplosion) {
            const canvasRect = canvas.getBoundingClientRect();
            window.triggerVisualExplosion({ x: canvasRect.left + battleState.player.x, y: canvasRect.top + battleState.player.y }, dmg);
          }
          addBattleLog(`Hull breached! Took ${dmg} damage!`);
          battleState.cannonballs.splice(i, 1);
          checkBattleWin();
          continue;
        }

        // Hit enemy
        if (b.isPlayer && Math.hypot(b.x - battleState.enemy.x, b.y - battleState.enemy.y) < 22) {
          const baseDmg = b.damage || 20;
          const isCrit = Math.random() < 0.18;
          const rawDmg = baseDmg + Math.floor(Math.random() * 8);
          const dmg = isCrit ? Math.round(rawDmg * 1.6) : rawDmg;
          battleState.enemy.hp -= dmg;
          if (b.type === 'chain') {
            battleState.enemy.speed = Math.max(0.4, (battleState.enemy.speed || 1) * 0.7);
            addBattleLog('Rigging shredded! Enemy maneuverability slowed!');
          } else if (b.type === 'greekfire') {
            battleState.enemy.burnTicks = 4;
            if ((battleState.enemy.speed || 1) < 0.95) {
              // Elemental Reaction: Chain + Greek Fire = BLAZE!
              const blazeBonus = 45;
              battleState.enemy.hp = Math.max(0, battleState.enemy.hp - blazeBonus);
              battleState.shake = 13;
              spawnBattleParticles(battleState.enemy.x, battleState.enemy.y, '#ff6b35', 22);
              spawnFloatingText(battleState.enemy.x, battleState.enemy.y - 36, `BLAZE! -${blazeBonus}`, '#ff6b35', true);
              addBattleLog(`🔥 ELEMENTAL BLAZE! +${blazeBonus} bonus damage!`);
            } else {
              addBattleLog('Greek fire ignited enemy timbers!');
            }
          }

          // Focus / Combo Counter
          battleState.combo = (battleState.combo || 0) + 1;
          battleState.comboTimer = 210;
          if (battleState.combo >= 3 && battleState.combo % 3 === 0) {
            spawnFloatingText(battleState.player.x, battleState.player.y - 34, `FOCUS x${battleState.combo}!`, '#38bdf8', true);
          }
          battleState.shake = isCrit ? 11 : 6;
          if (isCrit) {
            battleState.hitStopUntil = performance.now() + 70;
            if (window.pirateAudio) window.pirateAudio.playCrit();
          } else if (window.pirateAudio) {
            window.pirateAudio.playHit();
          }
          spawnBattleParticles(battleState.enemy.x, battleState.enemy.y, isCrit ? '#ffd700' : (b.color || '#fbbf24'), isCrit ? 18 : 10);
          spawnFloatingText(battleState.enemy.x, battleState.enemy.y - 20, isCrit ? `CRIT! -${dmg}` : `-${dmg}`, isCrit ? '#ffd700' : '#fbbf24', isCrit);
          if (window.triggerVisualExplosion) {
            const canvasRect = canvas.getBoundingClientRect();
            window.triggerVisualExplosion({ x: canvasRect.left + battleState.enemy.x, y: canvasRect.top + battleState.enemy.y }, dmg);
          }
          addBattleLog(`${isCrit ? '⚡ CRITICAL HIT! ' : 'Direct hit on enemy galleon! '}${dmg} damage!`);
          battleState.cannonballs.splice(i, 1);
          checkBattleWin();
          continue;
        }

        // Out of bounds
        if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) {
          battleState.cannonballs.splice(i, 1);
        }
      }

      // Focus / Combo HUD Badge on Battle Canvas
      if ((battleState.combo || 0) > 0) {
        battleState.comboTimer = (battleState.comboTimer || 0) - 1;
        if (battleState.comboTimer <= 0) {
          battleState.combo = 0;
        } else {
          ctx.save();
          ctx.fillStyle = '#121826';
          ctx.fillRect(10, 10, 118, 26);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.strokeRect(10, 10, 118, 26);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`FOCUS x${battleState.combo}!`, 18, 28);
          ctx.restore();
        }
      }

      // Update & Draw Particles
      for (let i = battleState.particles.length - 1; i >= 0; i--) {
        const p = battleState.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
          battleState.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Update & Draw Floating Damage Numbers
      for (let i = battleState.floatingTexts.length - 1; i >= 0; i--) {
        const ft = battleState.floatingTexts[i];
        ft.y += ft.vy;
        ft.life -= 0.025;
        if (ft.life <= 0) {
          battleState.floatingTexts.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = ft.isCrit ? 'bold 16px sans-serif' : 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      if (battleState.enemy.hp > 0 && battleState.player.hp > 0) {
        battleAnimId = requestAnimationFrame(renderBattle);
      }
    }
    renderBattle();
  };

  // Non-blocking in-game toast notification
  window.showPirateToast = function (msg, type = 'info') {
    let container = document.getElementById('pirate-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'pirate-toast-container';
      container.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:100005;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    const bg = type === 'success' ? 'rgba(16,185,129,0.92)' : type === 'error' ? 'rgba(239,68,68,0.92)' : 'rgba(15,23,42,0.92)';
    toast.style.cssText = `background:${bg};color:#fff;padding:10px 16px;border-radius:10px;font-weight:700;font-size:0.82rem;box-shadow:0 6px 20px rgba(0,0,0,0.45);border:1px solid rgba(255,255,255,0.2);backdrop-filter:blur(8px);transition:opacity 0.3s;`;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 2800);
  };

  // Facebook Social Integration Modal
  function showFacebookModal() {
    const modal = document.getElementById('pirate-main-modal');
    const card = document.getElementById('pirate-modal-card');
    const fb = window.pirateGame.facebook;

    card.innerHTML = `
      <div class="pirate-header">
        <div class="pirate-title">⚓ Facebook Pirate Rivals & Friends</div>
        <button class="pirate-close" id="btn-close-pirate">✕</button>
      </div>

      <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
        <button id="fb-connect-btn" class="pirate-hud-btn" style="flex:1;background:${fb.connected ? '#059669' : '#1877f2'};border-color:rgba(255,255,255,0.25);padding:8px 12px;">
          ${fb.connected ? `✅ Connected: ${fb.user?.name || 'Captain'}` : '🔗 Connect Facebook'}
        </button>
        <button id="fb-share-fleet-btn" class="pirate-hud-btn" style="flex:1;background:linear-gradient(135deg,#1877f2 0%,#0d5bb5 100%);padding:8px 12px;">
          📲 Share Mission
        </button>
      </div>

      <h4 style="color: #ffdf78; margin-bottom: 8px;">Active Fleet Rivals & Friends</h4>
      <div>
        ${fb.friends.map((f, idx) => `
          <div class="fb-friend-item">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 1.5rem;">${f.avatar}</span>
              <div>
                <div style="font-weight: 800; color: #fff;">${f.name} <span style="font-size: 0.75rem; color: #38ef7d;">(${f.status})</span></div>
                <div style="font-size: 0.72rem; color: #aaa;">${f.ship} • Lvl ${f.lvl} ${f.rank}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="pirate-hud-btn fb-gift-btn" data-idx="${idx}" style="padding: 5px 9px; font-size: 0.72rem; background:#0284c7;">
                🎁 Gift
              </button>
              <button class="pirate-hud-btn" style="padding: 5px 10px; font-size: 0.72rem;" onclick="window.startPirateBattle({ name: '${String(f.name).replace(/'/g, "\\'")}', hp: ${f.lvl * 20 + 50}, loot: ${f.lvl * 25} })">
                ⚔️ Duel
              </button>
            </div>
          </div>
        `).join('')}
      </div>

      <h4 style="color: #ffdf78; margin-top: 16px; margin-bottom: 8px;">Pending Challenges</h4>
      <div>
        ${fb.pendingChallenges.map(c => `
          <div class="fb-friend-item" style="border-color: #ff3366;">
            <div>
              <div style="font-weight: 800; color: #fff;">${c.name}</div>
              <div style="font-size: 0.72rem; color: #ffeb3b;">Bounty: ${c.bounty} Doubloons • ${c.time}</div>
            </div>
            <button class="pirate-hud-btn" style="background: #e91e63; border-color: #ff80ab;" onclick="window.startPirateBattle({ name: '${String(c.name).replace(/'/g, "\\'")}', hp: 110, loot: ${c.bounty} })">
              Accept Duel
            </button>
          </div>
        `).join('')}
      </div>
    `;

    modal.classList.add('active');
    document.getElementById('btn-close-pirate').onclick = () => modal.classList.remove('active');

    const connectBtn = document.getElementById('fb-connect-btn');
    if (connectBtn) {
      connectBtn.onclick = () => {
        if (window.FB && typeof window.FB.login === 'function') {
          window.FB.login((res) => {
            if (res.authResponse) {
              fb.connected = true;
              window.FB.api('/me', { fields: 'name' }, (me) => {
                fb.user = me;
                window.showPirateToast(`Connected as ${me.name}!`, 'success');
                showFacebookModal();
              });
            }
          }, { scope: 'public_profile' });
        } else {
          fb.connected = !fb.connected;
          fb.user = fb.connected ? { name: window.pirateGame.player.name } : null;
          window.showPirateToast(fb.connected ? 'Facebook Fleet Sync enabled!' : 'Disconnected Facebook Sync.', 'info');
          showFacebookModal();
        }
      };
    }

    card.querySelectorAll('.fb-gift-btn').forEach(btn => {
      btn.onclick = () => {
        const friend = fb.friends[Number(btn.dataset.idx)];
        if (friend) {
          window.pirateGame.player.doubloons += 15;
          window.showPirateToast(`Sent supply crate to ${friend.name}! (+15 Doubloons bonus)`, 'success');
        }
      };
    });

    const shareBtn = document.getElementById('fb-share-fleet-btn');
    if (shareBtn) {
      shareBtn.onclick = () => {
        const w1 = localStorage.getItem('tw_word1') || 'PLAY';
        const w2 = localStorage.getItem('tw_word2') || 'GOLF';
        const shareText = `🏴‍☠️ Sailing on a mission for ${w1} · ${w2} in TwoWords! Track my fleet or challenge me to a high seas duel:`;
        const shareUrl = window.location.href;

        if (window.FB && typeof window.FB.ui === 'function') {
          window.FB.ui({ method: 'share', href: shareUrl, quote: shareText });
        } else if (navigator.share) {
          navigator.share({
            title: `TwoWords - ${w1} · ${w2} Pirate Fleet`,
            text: shareText,
            url: shareUrl
          }).catch(() => { });
        } else {
          const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`;
          window.open(fbUrl, '_blank', 'width=600,height=450');
        }
      };
    }
  }

  // ── Vessel Interaction Handlers (Hail, Parley, Rob Cargo, Alliance) ────────
  window.openHailModal = function (targetId, targetName, targetFaction) {
    const modal = document.getElementById('pirate-main-modal');
    const card = document.getElementById('pirate-modal-card');
    if (!modal || !card) return;

    card.innerHTML = `
      <div class="pirate-header">
        <div class="pirate-title">💬 Hail Captain: ${targetName}</div>
        <button class="pirate-close" onclick="document.getElementById('pirate-main-modal').classList.remove('active')">✕</button>
      </div>

      <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid #334155; border-radius: 10px; padding: 12px; margin-bottom: 14px;">
        <div style="font-size: 0.8rem; color: #94a3b8;">Target Vessel: <b style="color: #fff;">${targetName}</b></div>
        <div style="font-size: 0.8rem; color: #94a3b8; margin-top: 4px;">Faction: <b style="color: #ffdf78;">${targetFaction}</b></div>
      </div>

      <div style="margin-bottom: 12px;">
        <label style="font-size: 0.8rem; color: #cbd5e1; display: block; margin-bottom: 6px;">Select Quick Signal or Message:</label>
        <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px;">
          <button class="pirate-hud-btn" style="padding: 4px 8px; font-size: 0.72rem;" onclick="document.getElementById('hail-input-msg').value = 'Ahoy! Requesting peaceful passage.'">🕊️ Peaceful</button>
          <button class="pirate-hud-btn" style="padding: 4px 8px; font-size: 0.72rem;" onclick="document.getElementById('hail-input-msg').value = 'Drop anchor! We propose a joint plunder fleet.'">🤝 Join Armada</button>
          <button class="pirate-hud-btn" style="padding: 4px 8px; font-size: 0.72rem;" onclick="document.getElementById('hail-input-msg').value = 'Surrender your cargo and we spare your hull!'">🏴‍☠️ Demand Doubloons</button>
        </div>
        <input type="text" id="hail-input-msg" placeholder="Type message to transmit across the waves..." 
               style="width: 100%; box-sizing: border-box; background: #0f172a; border: 1px solid #d4af37; border-radius: 8px; color: #fff; padding: 10px; font-size: 0.85rem;" />
      </div>

      <button class="pirate-hud-btn" style="width: 100%; justify-content: center; padding: 10px; background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);"
              onclick="window.sendHailMessage('${String(targetId).replace(/'/g, "\\'")}', '${String(targetName).replace(/'/g, "\\'")}')">
        📡 Transmit Signal Across Waves
      </button>
    `;
    modal.classList.add('active');
  };

  window.sendHailMessage = async function (targetId, targetName) {
    const input = document.getElementById('hail-input-msg');
    const text = input ? input.value : '';
    if (!text.trim()) return;

    try {
      const res = await fetch('/api/fleet/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: 'p3',
          senderName: window.pirateGame ? window.pirateGame.player.name : 'Captain Dread',
          targetId,
          targetName,
          text
        })
      });
      const data = await res.json();
      if (data.success) {
        alert(`📡 Signal sent to ${targetName}!\n"${text}"`);
        document.getElementById('pirate-main-modal').classList.remove('active');
      }
    } catch (e) {
      alert('Transmission sent into the waves!');
      document.getElementById('pirate-main-modal').classList.remove('active');
    }
  };

  window.attemptLootVessel = async function (targetId, targetName) {
    if (!confirm(`🏴‍☠️ Sneak aboard ${targetName} under cover of fog to rob their cargo hold?`)) return;

    try {
      const res = await fetch('/api/fleet/loot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thiefId: 'p3', victimName: targetName })
      });
      const data = await res.json();
      if (data.success) {
        window.pirateGame.player.doubloons += data.stolen;
        alert(`💰 SUCCESSFUL HEIST!\nYou plundered ${data.stolen} Doubloons from ${targetName}!`);
      }
    } catch (e) {
      console.error('Heist request failed:', e);
      alert('⚠️ Heist failed — could not reach the fleet server.');
    }
  };

  window.claimPirateItem = function (id, name, itemType, value) {
    const marker = activeFleetMarkers[id];
    if (itemType === 'sword') {
      window.pirateGame.player.cannons = (window.pirateGame.player.cannons || 4) + Math.round(value / 10);
      alert(`⚔️ WEAPON CLAIMED!\nYou equipped ${name}!\nShip Attack Power increased by +${value}!`);
    } else if (itemType === 'treasure') {
      window.pirateGame.player.doubloons += value;
      alert(`💎 TREASURE SECURED!\nYou uncovered ${name}!\nAdded +${value} pure Gold Doubloons to your chest!`);
    } else {
      window.pirateGame.player.doubloons += value;
      alert(`🔱 RELIC SALVAGED!\nYou gathered ${name}!\nSold to the harbor fence for +${value} Doubloons!`);
    }

    // Play victory chime if audio enabled
    if (window.pirateAudio && window.pirateAudio.playLootPickup) {
      window.pirateAudio.playLootPickup();
    }

    // Remove item from map after claim
    if (marker && window.map) {
      window.map.removeLayer(marker);
      delete activeFleetMarkers[id];
    }
    // Update spawns list
    window.pirateGame.spawns = window.pirateGame.spawns.filter(s => s.id !== id);
  };

  window.inspectRelic = function (id) {
    const s = window.pirateGame.spawns.find(item => item.id === id);
    if (!s) return;
    alert(`📜 ANCIENT SEA SCROLL\n\n${s.name}\nFaction: ${s.faction}\n\n${s.description}`);
  };

  window.sendCrewAlliance = function (targetId, targetName) {
    window.openHailModal(targetId, targetName, 'Allied Armada');
    const input = document.getElementById('hail-input-msg');
    if (input) input.value = `Captain, let us join forces! Our ships share coordinates and split all local spoils 50/50.`;
  };

  // Play visual explosion and floating damage sprite on an element or coordinate
  window.triggerVisualExplosion = function (targetElOrCoords, damageVal = null, isHeal = false) {
    let container = document.body;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;

    if (targetElOrCoords && targetElOrCoords.getBoundingClientRect) {
      const rect = targetElOrCoords.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    } else if (targetElOrCoords && typeof targetElOrCoords.x === 'number') {
      x = targetElOrCoords.x;
      y = targetElOrCoords.y;
    }

    // 1. Explosion Blast Sprite
    const blast = document.createElement('div');
    blast.className = 'pirate-explosion-sprite';
    blast.style.left = `${x}px`;
    blast.style.top = `${y}px`;
    container.appendChild(blast);
    setTimeout(() => blast.remove(), 700);

    // 2. Floating Damage / HP Taken Off Sprite
    if (damageVal !== null) {
      const dmg = document.createElement('div');
      dmg.className = `pirate-damage-num ${isHeal ? 'pirate-heal-num' : ''}`;
      dmg.innerText = isHeal ? `+${damageVal} HP 💚` : `-${damageVal} HP 💥`;
      dmg.style.left = `${x}px`;
      dmg.style.top = `${y - 10}px`;
      container.appendChild(dmg);
      setTimeout(() => dmg.remove(), 950);
    }
  };

  // Inspect Crew / Pirates Aboard Ship Modal
  window.inspectShipAboard = function (shipId) {
    const s = window.pirateGame.spawns.find(item => item.id === shipId) || {
      id: shipId,
      name: 'Rogue Pirate Sloop',
      faction: 'Black Flag Corsairs',
      hp: 75,
      maxHp: 75,
      crew: [
        { name: 'Captain Bloodbead', role: 'Captain', avatar: '🧔🏻‍♂️', fbName: 'Marcus Bloodbead', hp: 90, injury: 'Eye Patch' },
        { name: 'Pegleg Pete', role: 'Navigator', avatar: '🏴‍☠️', fbName: 'Peter Pegleg', hp: 75, injury: 'Scurvy' }
      ]
    };

    const crewList = s.crew && s.crew.length ? s.crew : [
      { name: 'Swashbuckler Jack', role: 'First Mate', avatar: '🦜', fbName: 'Jack Ocean', hp: 80, injury: 'Cutlass Scratch' },
      { name: 'Ironhook Dan', role: 'Gunner', avatar: '💣', fbName: 'Daniel Hook', hp: 70, injury: 'Powder Burn' }
    ];

    const modal = document.getElementById('pirate-main-modal');
    const card = document.getElementById('pirate-modal-card');
    if (!modal || !card) return;

    card.innerHTML = `
      <div class="pirate-header">
        <div class="pirate-title">🏴‍☠️ Pirates & Crew Aboard: ${s.name}</div>
        <button class="pirate-close" id="btn-close-crew-manifest">✕</button>
      </div>

      <div style="background: rgba(255,255,255,0.04); padding: 12px; border-radius: 12px; margin-bottom: 12px; border: 1px solid rgba(212,175,55,0.3);">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-weight:800; color:#ffd700;">${s.name}</span>
          <span style="font-size:0.75rem; color:#4ade80;">❤️ Hull: ${s.hp || s.maxHp || 100}/${s.maxHp || 100} HP</span>
        </div>
        <div class="ship-integrity-bar">
          <div class="ship-integrity-fill" style="width: ${Math.round(((s.hp || s.maxHp || 100) / (s.maxHp || 100)) * 100)}%;"></div>
        </div>
        <div style="font-size:0.75rem; color:#94a3b8; margin-top:4px;">
          Faction: <strong style="color:${s.factionColor || '#ff4444'};">${s.faction || 'Neutral'}</strong> | 
          Status: <em>${(s.hp || 100) < 50 ? '⚠️ Heavy Hull Damage' : '⛵ Sea Ready'}</em>
        </div>
      </div>

      <h4 style="color:#ffdf78; font-size:0.9rem; margin-bottom:8px;">👥 Facebook Pirates & Avatars Aboard:</h4>
      <div class="crew-manifest-grid">
        ${crewList.map(c => `
          <div class="crew-member-card">
            <div style="display:flex; align-items:center; gap:10px;">
              <div class="crew-avatar-badge">${c.avatar || '🏴‍☠️'}</div>
              <div>
                <div style="font-weight:800; font-size:0.85rem; color:#fff;">${c.name}</div>
                <div style="font-size:0.72rem; color:#facc15;">${c.role || 'Deck Hand'}</div>
                <div style="margin-top:3px;">
                  <span class="injury-badge ${c.injury && c.injury.includes('None') ? 'healthy' : ''}">
                    ${c.injury || 'Healthy'}
                  </span>
                </div>
              </div>
            </div>
            <div style="text-align:right; display:flex; flex-direction:column; gap:5px; align-items:flex-end;">
              <a href="https://www.facebook.com" target="_blank" rel="noopener" class="crew-fb-link">
                <span>📘</span> ${c.fbName || 'FB Profile'}
              </a>
              <span style="font-size:0.68rem; color:#94a3b8;">HP: ${c.hp || 100}/100</span>
            </div>
          </div>
        `).join('')}
      </div>

      <div style="margin-top:14px; display:flex; gap:8px;">
        <button class="pirate-hud-btn" style="flex:1; justify-content:center; background:linear-gradient(135deg, #059669 0%, #047857 100%);"
                onclick="window.openMedicalClinic('${s.id}')">
          🏥 Medical Clinic & Repairs
        </button>
        <button class="pirate-hud-btn" style="background:#dc2626;" onclick="window.startPirateBattle({ name: '${s.name.replace(/'/g, "\\'")}', hp: ${s.hp || 80}, loot: ${s.loot || 50} })">
          ⚔️ Attack Vessel
        </button>
      </div>
    `;

    modal.classList.add('active');
    document.getElementById('btn-close-crew-manifest').onclick = () => modal.classList.remove('active');
  };

  // Open Medical Clinic & Ship Repairs Facility
  window.openMedicalClinic = function (shipId = null) {
    const modal = document.getElementById('pirate-main-modal');
    const card = document.getElementById('pirate-modal-card');
    const p = window.pirateGame.player;

    card.innerHTML = `
      <div class="pirate-header">
        <div class="pirate-title">🏥 Harbor Drydock & Medical Clinic</div>
        <button class="pirate-close" id="btn-close-clinic">✕</button>
      </div>

      <div style="display:flex; justify-content:space-between; background:rgba(255,255,255,0.05); padding:10px; border-radius:10px; margin-bottom:12px;">
        <div>💰 Doubloons: <strong style="color:#ffd700;">${p.doubloons}</strong></div>
        <div>🛡️ Hull: <strong style="color:#4ade80;">${p.hullHp}/${p.maxHullHp} HP</strong></div>
      </div>

      <h4 style="color:#ffdf78; font-size:0.9rem;">🔨 Shipwright Hull Repairs</h4>
      <div style="background:rgba(15,23,42,0.8); border:1px solid rgba(212,175,55,0.3); border-radius:10px; padding:12px; margin:8px 0 16px 0;">
        <div style="font-size:0.8rem; margin-bottom:6px;">Current Flagship: <strong>${p.activeShip.name}</strong></div>
        <div class="ship-integrity-bar">
          <div class="ship-integrity-fill" style="width:${Math.round((p.hullHp / p.maxHullHp) * 100)}%;"></div>
        </div>
        <div style="display:flex; gap:8px; margin-top:10px;">
          <button class="pirate-hud-btn" style="flex:1; justify-content:center;" onclick="window.executeShipRepair(40, 25)">
            🪵 Patch Planking (+40 HP / 25💰)
          </button>
          <button class="pirate-hud-btn" style="flex:1; justify-content:center; background:linear-gradient(135deg,#065f46 0%,#059669 100%);" onclick="window.executeShipRepair(100, 50)">
            ⚓ Full Overhaul (Max HP / 50💰)
          </button>
        </div>
      </div>

      <h4 style="color:#ffdf78; font-size:0.9rem;">🩺 Ship Surgeon & Medical Ward (Treat Injuries)</h4>
      <div class="crew-manifest-grid" style="margin-top:8px;">
        ${p.crew.map((c, idx) => `
          <div class="crew-member-card">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:1.4rem;">${c.avatar}</span>
              <div>
                <div style="font-weight:700; font-size:0.85rem;">${c.name}</div>
                <div style="font-size:0.72rem; color:#f87171;">${c.injury || 'Splinter Wound'}</div>
              </div>
            </div>
            <button class="pirate-hud-btn" style="padding:4px 10px; font-size:0.72rem;" onclick="window.executeCrewHeal(${idx}, 15)">
              🩹 Treat (15💰)
            </button>
          </div>
        `).join('')}
      </div>

      <div style="margin-top:12px;">
        <button class="pirate-hud-btn" style="width:100%; justify-content:center; background:linear-gradient(135deg,#0284c7 0%,#0369a1 100%);"
                onclick="window.executeCrewHeal(null, 35)">
          💊 Treat Entire Crew & All Injuries (35💰)
        </button>
      </div>
    `;

    modal.classList.add('active');
    document.getElementById('btn-close-clinic').onclick = () => modal.classList.remove('active');
  };

  window.executeShipRepair = function (amount, cost) {
    const res = window.pirateGame.repairShipAtDocks(amount, cost);
    if (res.success) {
      window.triggerVisualExplosion(null, amount, true);
      if (window.pirateAudio && window.pirateAudio.playLootPickup) window.pirateAudio.playLootPickup();
      savePirateProgress();
      pirateToast(res.msg);
      window.openMedicalClinic();
    } else {
      pirateToast(res.msg);
    }
  };

  window.executeCrewHeal = function (idx, cost) {
    const res = window.pirateGame.treatCrewInjury(idx, cost);
    if (res.success) {
      window.triggerVisualExplosion(null, 50, true);
      savePirateProgress();
      pirateToast(res.msg);
      window.openMedicalClinic();
    } else {
      pirateToast(res.msg);
    }
  };

  // ── Persistence Helper (localStorage) ───────────────────────────────────
  function savePirateProgress() {
    try {
      const p = window.pirateGame.player;
      localStorage.setItem('tw_pirate_save_v1', JSON.stringify({
        doubloons: p.doubloons,
        hullHp: p.hullHp,
        maxHullHp: p.maxHullHp,
        level: p.level,
        xp: p.xp || 0,
        winStreak: p.winStreak || 0,
        activeShip: p.activeShip,
        fleet: p.fleet,
        inventory: p.inventory,
        tasks: window.pirateGame.tasks,
        lastDailyClaim: p.lastDailyClaim || ''
      }));
    } catch (e) { }
  }

  function loadPirateProgress() {
    try {
      const raw = localStorage.getItem('tw_pirate_save_v1');
      if (!raw) return;
      const saved = JSON.parse(raw);
      const p = window.pirateGame.player;
      if (typeof saved.doubloons === 'number') p.doubloons = saved.doubloons;
      if (typeof saved.hullHp === 'number') p.hullHp = saved.hullHp;
      if (typeof saved.maxHullHp === 'number') p.maxHullHp = saved.maxHullHp;
      if (typeof saved.level === 'number') p.level = saved.level;
      if (typeof saved.xp === 'number') p.xp = saved.xp;
      if (typeof saved.winStreak === 'number') p.winStreak = saved.winStreak;
      if (typeof saved.unsecuredCargo === 'number') p.unsecuredCargo = saved.unsecuredCargo;
      if (typeof saved.voyageStreak === 'number') p.voyageStreak = saved.voyageStreak;
      if (saved.activeShip) p.activeShip = saved.activeShip;
      if (Array.isArray(saved.fleet) && saved.fleet.length) p.fleet = saved.fleet;
      if (Array.isArray(saved.inventory)) p.inventory = saved.inventory;
      if (Array.isArray(saved.tasks)) window.pirateGame.tasks = saved.tasks;
      if (saved.lastDailyClaim) p.lastDailyClaim = saved.lastDailyClaim;
    } catch (e) { }
  }
  loadPirateProgress();

  // Toast helper for non-blocking feedback
  function pirateToast(msg) {
    if (typeof window.showFloatingXPNotification === 'function') {
      window.showFloatingXPNotification('🏴‍☠️ Fleet Command', msg);
    } else {
      console.log('[PirateToast]', msg);
    }
  }

  // Board / Switch Active Flagship
  window.boardShip = function (shipId) {
    const p = window.pirateGame.player;
    const target = p.fleet.find(s => s.id === shipId);
    if (!target) return;
    p.activeShip = { ...target, speed: target.speed || 14 };
    savePirateProgress();
    if (window.pirateAudio && window.pirateAudio.playLootPickup) window.pirateAudio.playLootPickup();
    pirateToast(`Boarded ${target.icon} ${target.name} (ATK ${target.attack} | DEF ${target.defense})`);
    showFleetModal();
  };

  // Engage Nearest Roaming Ship in Water
  window.engageNearestShip = function () {
    const spawns = (window.pirateGame && window.pirateGame.spawns) || [];
    const ships = spawns.filter(s => s.type === 'ship' && s.hp > 0);
    if (!ships.length) {
      // Spawn a fresh patrol ship near player if none left
      const fallbackEnemy = {
        id: 'rogue_' + Date.now(),
        name: 'Rogue Corsair Sloop',
        hp: 80,
        maxHp: 80,
        attack: 18,
        loot: 90
      };
      document.getElementById('pirate-main-modal')?.classList.remove('active');
      window.startPirateBattle(fallbackEnemy);
      return;
    }
    const target = ships[0];
    document.getElementById('pirate-main-modal')?.classList.remove('active');
    window.startPirateBattle(target);
  };

  // Repair Hull with Doubloons
  window.repairHull = function () {
    const p = window.pirateGame.player;
    if (p.hullHp >= p.maxHullHp) {
      pirateToast('Hull is already at 100% integrity!');
      return;
    }
    const cost = 30;
    if (p.doubloons < cost) {
      pirateToast(`Need ${cost} Doubloons to repair hull!`);
      return;
    }
    p.doubloons -= cost;
    p.hullHp = p.maxHullHp;
    savePirateProgress();
    pirateToast(`Repaired hull to ${p.maxHullHp}/${p.maxHullHp} HP (-${cost} 💰)`);
    showFleetModal();
  };

  // Use Inventory Item
  window.usePirateItem = function (itemId) {
    const p = window.pirateGame.player;
    const item = p.inventory.find(i => i.id === itemId);
    if (!item || item.qty <= 0) {
      pirateToast('Out of stock!');
      return;
    }
    if (itemId === 'rum_cask') {
      if (p.hullHp >= p.maxHullHp) {
        pirateToast('Hull HP is already full!');
        return;
      }
      item.qty -= 1;
      p.hullHp = Math.min(p.maxHullHp, p.hullHp + 40);
      savePirateProgress();
      window.setPirateHudState?.({ hpPct: (p.hullHp / p.maxHullHp) * 100 });
      pirateToast(`Drank Aged Rum! +40 Hull HP (${p.hullHp}/${p.maxHullHp})`);
      showFleetModal();
    } else if (itemId === 'timber_planks') {
      if (p.hullHp >= p.maxHullHp) {
        pirateToast('Hull HP is already full!');
        return;
      }
      item.qty -= 1;
      p.hullHp = Math.min(p.maxHullHp, p.hullHp + 30);
      savePirateProgress();
      window.setPirateHudState?.({ hpPct: (p.hullHp / p.maxHullHp) * 100 });
      pirateToast(`🪵 Patched hull with Timber Planks! +30 Hull HP (${p.hullHp}/${p.maxHullHp})`);
      showFleetModal();
    } else if (itemId === 'medical_kit') {
      const injured = (p.crew || []).filter(c => c.injured);
      if (injured.length === 0 && p.hullHp >= p.maxHullHp) {
        pirateToast('Crew and Hull are already in top shape!');
        return;
      }
      item.qty -= 1;
      injured.forEach(c => { c.injured = false; });
      p.hullHp = Math.min(p.maxHullHp, p.hullHp + 20);
      savePirateProgress();
      window.setPirateHudState?.({ hpPct: (p.hullHp / p.maxHullHp) * 100 });
      pirateToast(`🩺 Medical Kit healed ${injured.length} crewmate(s) & +20 Hull HP!`);
      showFleetModal();
    } else if (itemId === 'gold_compass') {
      item.qty -= 1;
      const pos = (window.appState && window.appState.userPos) || { lat: 37.8044, lng: -122.2712 };
      window.pirateGame.spawns.push({
        id: 'compass_chest_' + Date.now(),
        type: 'treasure',
        name: 'Relic Compass Sunken Vault',
        faction: 'Hidden Cache',
        factionColor: '#ffd700',
        icon: '💎',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 350,
        lat: pos.lat + (Math.random() - 0.5) * 0.002,
        lng: pos.lng + (Math.random() - 0.5) * 0.002,
        description: 'Revealed by your Sunken Relic Compass!'
      });
      savePirateProgress();
      if (typeof injectMapSpawns === 'function') injectMapSpawns(true);
      pirateToast('🧭 Compass revealed a 350💰 Sunken Vault on your map!');
      showFleetModal();
    } else {
      pirateToast(`${item.icon} ${item.name} is ready for your next battle!`);
    }
  };

  // Shipyard: Buy New Ships
  const SHIPYARD_CATALOG = [
    { id: 's3', name: 'Phantom Schooner', type: 'Schooner', attack: 58, defense: 30, speed: 18, cost: 250, icon: '🛥️' },
    { id: 's4', name: 'Crimson Man-o-War', type: 'Galleon', attack: 85, defense: 50, speed: 12, cost: 500, icon: '🚢' }
  ];

  window.buyPirateShip = function (shipId) {
    const p = window.pirateGame.player;
    const blueprint = SHIPYARD_CATALOG.find(s => s.id === shipId);
    if (!blueprint) return;
    if (p.fleet.some(s => s.id === shipId)) {
      pirateToast(`You already own ${blueprint.name}!`);
      return;
    }
    if (p.doubloons < blueprint.cost) {
      pirateToast(`Need ${blueprint.cost} Doubloons to commission ${blueprint.name}!`);
      return;
    }
    p.doubloons -= blueprint.cost;
    const newShip = { ...blueprint };
    delete newShip.cost;
    p.fleet.push(newShip);
    p.activeShip = { ...newShip };
    savePirateProgress();
    if (window.pirateAudio && window.pirateAudio.playLootPickup) window.pirateAudio.playLootPickup();
    pirateToast(`🎉 Commissioned & boarded ${newShip.icon} ${newShip.name}!`);
    showFleetModal();
  };

  // Daily Login Streak Bonus
  window.claimDailyPirateReward = function () {
    const p = window.pirateGame.player;
    const today = new Date().toISOString().slice(0, 10);
    if (p.lastDailyClaim === today) {
      pirateToast('Today’s Plunder Chest already claimed! Come back tomorrow.');
      return;
    }
    p.lastDailyClaim = today;
    p.doubloons += 100;
    p.xp = (p.xp || 0) + 50;
    savePirateProgress();
    if (window.pirateAudio && window.pirateAudio.playLootPickup) window.pirateAudio.playLootPickup();
    pirateToast('🎁 Daily Plunder Claimed: +100 💰 & +50 XP!');
    showFleetModal();
  };

  // Claim Quest / Bounty Reward
  window.claimTaskReward = function (taskId) {
    const task = window.pirateGame.tasks.find(t => t.id === taskId);
    if (!task || task.completed || task.progress < task.goal) return;
    task.completed = true;
    window.pirateGame.player.doubloons += task.reward;
    window.pirateGame.player.xp = (window.pirateGame.player.xp || 0) + 75;
    savePirateProgress();
    if (window.pirateAudio && window.pirateAudio.playLootPickup) window.pirateAudio.playLootPickup();
    pirateToast(`🏆 Bounty Claimed: +${task.reward} 💰!`);
    showTasksModal();
  };

  // Fleet & Ship Customization Modal
  function showFleetModal() {
    const modal = document.getElementById('pirate-main-modal');
    const card = document.getElementById('pirate-modal-card');
    const p = window.pirateGame.player;
    const today = new Date().toISOString().slice(0, 10);
    const canClaimDaily = p.lastDailyClaim !== today;

    card.innerHTML = `
      <div class="pirate-header">
        <div class="pirate-title">🏴‍☠️ Pirate Fleet & Booty</div>
        <button class="pirate-close" id="btn-close-fleet">✕</button>
      </div>

      <div style="display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; background: rgba(255,255,255,0.03); padding: 12px; border-radius: 12px; margin-bottom: 14px;">
        <div style="display:flex;align-items:center;gap:6px;">${getPirateSvg('sunlitDoubloon', 20)} <strong>Doubloons:</strong> <span style="color: #ffd700;">${p.doubloons}</span></div>
        <div>🛡️ <strong>Hull HP:</strong> <span style="color: #64b5f6;">${p.hullHp}/${p.maxHullHp}</span></div>
        <div>🚩 <strong>Faction:</strong> <span style="color: #ff80ab;">${p.faction}</span></div>
      </div>

      <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px;">
        <button class="pirate-hud-btn" id="btn-engage-nearest" onclick="window.engageNearestShip()" style="background: linear-gradient(135deg, #991b1b 0%, #dc2626 100%); border-color: #f87171;">
          ⚔️ Attack Nearest Ship
        </button>
        <button class="pirate-hud-btn" id="btn-repair-hull" onclick="window.openMedicalClinic()" style="background: linear-gradient(135deg, #059669 0%, #047857 100%); border-color: #34d399;">
          🏥 Clinic & Drydock Repairs
        </button>
        <button class="pirate-hud-btn" id="btn-daily-plunder" onclick="window.claimDailyPirateReward()" style="${canClaimDaily ? 'background: linear-gradient(135deg, #b45309 0%, #f59e0b 100%); color: #fff;' : 'opacity:0.6;'}">
          ${canClaimDaily ? '🎁 Claim Daily +100💰' : '✓ Daily Claimed'}
        </button>
      </div>

      <h4 style="color: #ffdf78;">Flagship & Fleet (Click "Board Ship" to Command)</h4>
      <div class="pirate-grid">
        ${p.fleet.map(s => {
      const isActive = p.activeShip.name === s.name;
      return `
          <div class="pirate-fleet-card" style="${isActive ? 'border-color: #38ef7d; box-shadow: 0 0 14px rgba(56,239,125,0.25);' : ''}">
            <div style="font-size: 1.8rem;">${s.icon}</div>
            <div style="font-weight: 800; font-size: 0.9rem; margin-top: 4px;">${s.name}</div>
            <div style="font-size: 0.75rem; color: #888;">${s.type}</div>
            <div style="margin-top: 6px; font-size: 0.75rem; color: #ffeb3b;">ATK: ${s.attack} | DEF: ${s.defense}</div>
            <button class="pirate-hud-btn" data-ship-id="${s.id}" onclick="window.boardShip('${s.id}')" style="margin-top: 8px; width: 100%; justify-content: center; font-size: 0.72rem; ${isActive ? 'background: linear-gradient(135deg, #065f46 0%, #059669 100%); border-color: #38ef7d; color: #fff;' : ''}">
              ${isActive ? '✓ Active Flagship' : '⛵ Board Ship'}
            </button>
          </div>`;
    }).join('')}
      </div>

      <h4 style="color: #ffdf78; margin-top: 16px;">Shipyard (Commission New Vessels)</h4>
      <div class="pirate-grid" style="margin-top: 8px;">
        ${SHIPYARD_CATALOG.map(bp => {
      const owned = p.fleet.some(s => s.id === bp.id);
      return `
          <div class="pirate-fleet-card">
            <div style="font-size: 1.5rem;">${bp.icon}</div>
            <div style="font-weight: 800; font-size: 0.85rem;">${bp.name}</div>
            <div style="font-size: 0.72rem; color: #ffeb3b;">ATK: ${bp.attack} | DEF: ${bp.defense}</div>
            <button class="pirate-hud-btn" onclick="window.buyPirateShip('${bp.id}')" ${owned ? 'disabled' : ''} style="margin-top: 8px; width: 100%; justify-content: center; font-size: 0.72rem; ${owned ? 'opacity:0.5;' : ''}">
              ${owned ? '✓ In Fleet' : `Buy (${bp.cost} 💰)`}
            </button>
          </div>`;
    }).join('')}
      </div>

      <h4 style="color: #ffdf78; margin-top: 16px;">Arsenal & Cargo</h4>
      <div style="margin-top: 8px;">
        ${p.inventory.map(item => `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.06);">
            <div>
              <span>${item.icon} <strong>${item.name}</strong> (x${item.qty})</span>
              ${item.effect ? `<div style="font-size:0.72rem; color:#94a3b8;">${item.effect}</div>` : ''}
            </div>
            <button class="pirate-hud-btn" onclick="window.usePirateItem('${item.id}')" style="padding: 4px 10px; font-size: 0.72rem;">
              Use
            </button>
          </div>
        `).join('')}
      </div>

      <h4 style="color: #ffdf78; margin-top: 16px;">Crew Roster</h4>
      <div style="margin-top: 8px;">
        ${p.crew.map(c => `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.05);">
            <div>${c.avatar} <strong>${c.name}</strong> (${c.role})</div>
            <div style="font-size: 0.75rem; color: #38ef7d;">${c.buff}</div>
          </div>
        `).join('')}
      </div>

      <h4 style="color: #ffdf78; margin-top: 16px;">Self-Betterment Gear &amp; Ports</h4>
      <div class="pirate-grid" style="margin-top: 8px;">
        <div class="pirate-fleet-card">
          <div>${getPirateSvg('captainBarnaby', 40)}</div>
          <div style="font-weight: 800; font-size: 0.82rem; margin-top: 4px;">Capt. Barnaby Finch</div>
          <div style="font-size: 0.7rem; color: #94a3b8;">Daily Anchor Mentor</div>
        </div>
        <div class="pirate-fleet-card">
          <div>${getPirateSvg('sunlitDoubloon', 40)}</div>
          <div style="font-weight: 800; font-size: 0.82rem; margin-top: 4px;">Sunlit Doubloon</div>
          <div style="font-size: 0.7rem; color: #94a3b8;">2-Habit Streak Reward</div>
        </div>
        <div class="pirate-fleet-card">
          <div>${getPirateSvg('portSerenity', 40)}</div>
          <div style="font-weight: 800; font-size: 0.82rem; margin-top: 4px;">Port Serenity</div>
          <div style="font-size: 0.7rem; color: #94a3b8;">7-Day Rest Harbor</div>
        </div>
        <div class="pirate-fleet-card">
          <div>${getPirateSvg('stormSunSails', 40)}</div>
          <div style="font-weight: 800; font-size: 0.82rem; margin-top: 4px;">Storm Sun-Sails</div>
          <div style="font-size: 0.7rem; color: #94a3b8;">14-Day Resilience</div>
        </div>
        <div class="pirate-fleet-card">
          <div>${getPirateSvg('brassSpyglass', 40)}</div>
          <div style="font-weight: 800; font-size: 0.82rem; margin-top: 4px;">Brass Focus-Spyglass</div>
          <div style="font-size: 0.7rem; color: #94a3b8;">25m Deep Sea Focus</div>
        </div>
        <div class="pirate-fleet-card">
          <div>${getPirateSvg('whisperingReef', 40)}</div>
          <div style="font-weight: 800; font-size: 0.82rem; margin-top: 4px;">Whispering Reef</div>
          <div style="font-size: 0.7rem; color: #94a3b8;">Crewmate Beacon</div>
        </div>
        <div class="pirate-fleet-card">
          <div>${getPirateSvg('quartermasterPippa', 40)}</div>
          <div style="font-weight: 800; font-size: 0.82rem; margin-top: 4px;">Quartermaster Pippa</div>
          <div style="font-size: 0.7rem; color: #94a3b8;">5-Week Reflection</div>
        </div>
        <div class="pirate-fleet-card">
          <div>${getPirateSvg('gingerGrogFlask', 40)}</div>
          <div style="font-weight: 800; font-size: 0.82rem; margin-top: 4px;">Ginger-Grog Flask</div>
          <div style="font-size: 0.7rem; color: #94a3b8;">Morning Stamina</div>
        </div>
        <div class="pirate-fleet-card">
          <div>${getPirateSvg('sirensFog', 40)}</div>
          <div style="font-weight: 800; font-size: 0.82rem; margin-top: 4px;">Siren's Fog</div>
          <div style="font-size: 0.7rem; color: #94a3b8;">10m Quick-Win Clear</div>
        </div>
      </div>
    `;

    modal.classList.add('active');
    document.getElementById('btn-close-fleet').onclick = () => modal.classList.remove('active');
  }
  window.showFleetModal = showFleetModal;

  // Quests & Bounties Modal
  function showTasksModal() {
    const modal = document.getElementById('pirate-main-modal');
    const card = document.getElementById('pirate-modal-card');
    const tasks = window.pirateGame.tasks;

    card.innerHTML = `
      <div class="pirate-header">
        <div class="pirate-title">📜 Pirate Tasks & Bounties</div>
        <button class="pirate-close" id="btn-close-tasks">✕</button>
      </div>

      <div>
        ${tasks.map(t => {
      const ready = !t.completed && t.progress >= t.goal;
      return `
          <div style="background: rgba(255,255,255,0.03); border: 1px solid ${t.completed ? '#38ef7d' : (ready ? '#fbbf24' : 'rgba(212, 175, 55, 0.3)')}; border-radius: 12px; padding: 12px; margin-bottom: 10px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <strong style="color: #fff;">${t.title}</strong>
              <span style="color: #ffd700; font-size: 0.8rem; font-weight: 700;">+${t.reward} 💰</span>
            </div>
            <div style="font-size: 0.75rem; color: #bbb; margin: 4px 0;">${t.desc}</div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px;">
              <div style="font-size: 0.75rem; color: ${t.completed ? '#38ef7d' : '#ffeb3b'};">
                ${t.completed ? 'COMPLETED ✓' : `Progress: ${t.progress} / ${t.goal}`}
              </div>
              ${ready ? `<button class="pirate-hud-btn" onclick="window.claimTaskReward('${t.id}')" style="padding:4px 10px; font-size:0.72rem; background:#059669; border-color:#38ef7d; color:#fff;">Claim +${t.reward} 💰</button>` : (!t.completed ? `<button class="pirate-hud-btn" onclick="window.engageNearestShip()" style="padding:4px 10px; font-size:0.72rem;">⚔️ Hunt</button>` : '')}
            </div>
          </div>`;
    }).join('')}
      </div>
    `;

    modal.classList.add('active');
    document.getElementById('btn-close-tasks').onclick = () => modal.classList.remove('active');
  }
  window.showTasksModal = showTasksModal;

  // Live Active Fleet Markers Dictionary { [spawnId]: L.Marker }
  const activeFleetMarkers = {};
  let fleetTickerInterval = null;

  // Build high-detail directional SVG nautical vessel icon
  function createVesselHtml(spawn) {
    if (spawn.type !== 'ship') {
      return `
        <div class="pirate-poi-node ${spawn.type}">
          <div class="pirate-poi-beacon"></div>
          <div class="pirate-poi-glyph">${spawn.icon}</div>
        </div>
      `;
    }

    const factionColor = spawn.factionColor || '#ff4444';
    const heading = Math.round(spawn.heading || 0);

    return `
      <div class="pirate-ship-wrapper" style="transform: rotate(${heading}deg);">
        <!-- Ground Altitude Shadow -->
        <div class="pirate-ship-shadow"></div>
        <!-- Foamy Stern Wake / Aether Trail -->
        <div class="pirate-ship-wake"></div>
        <!-- Hull SVG -->
        <svg class="pirate-ship-svg" viewBox="0 0 40 40" width="38" height="38">
          <defs>
            <linearGradient id="hullGrad_${spawn.id}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#2d3748"/>
              <stop offset="50%" stop-color="#1a202c"/>
              <stop offset="100%" stop-color="#111827"/>
            </linearGradient>
            <filter id="glow_${spawn.id}" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="${factionColor}" flood-opacity="0.8"/>
            </filter>
          </defs>
          <!-- Ship Hull (Points Upwards / 0 deg) -->
          <path d="M 20 2 C 26 12 28 26 25 36 C 20 38 20 38 15 36 C 12 26 14 12 20 2 Z" 
                fill="url(#hullGrad_${spawn.id})" stroke="${factionColor}" stroke-width="1.8" filter="url(#glow_${spawn.id})"/>
          <!-- Main Deck Mast & Crossbeam -->
          <line x1="20" y1="8" x2="20" y2="30" stroke="#d4af37" stroke-width="1.5"/>
          <line x1="13" y1="18" x2="27" y2="18" stroke="#ffffff" stroke-width="1.2"/>
          <line x1="15" y1="26" x2="25" y2="26" stroke="#ffffff" stroke-width="1"/>
          <!-- Faction Crest Dot -->
          <circle cx="20" cy="18" r="2.5" fill="${factionColor}" stroke="#ffffff" stroke-width="0.8"/>
        </svg>
        <!-- Mini Floating Name & HP Tag -->
        <div class="pirate-vessel-tag" style="border-color:${factionColor};">
          <span style="color:${factionColor}; font-weight:700;">${spawn.name.split(' ')[0]}</span>
          <span class="hp-pip">${spawn.hp} HP</span>
        </div>
      </div>
    `;
  }

  // Hook into Leaflet Map to render & continuously animate live moving GPS pirate ships
  function injectMapSpawns(preserveSpawns = false) {
    if (!window.L || (!window.mapLibreMap && !window.leafletMap && !window.map)) {
      setTimeout(() => injectMapSpawns(preserveSpawns), 1000);
      return;
    }

    const currentMap = window.leafletMap || window.map;
    if (!currentMap || !currentMap.eachLayer) {
      setTimeout(() => injectMapSpawns(preserveSpawns), 1000);
      return;
    }

    // Acquire current GPS or Oakland fallback
    const pos = (window.appState && window.appState.userPos)
      ? window.appState.userPos
      : (typeof playerLat !== 'undefined' ? { lat: playerLat, lng: playerLon } : { lat: 37.8044, lng: -122.2712 });

    const spawns = (preserveSpawns && Array.isArray(window.pirateGame.spawns) && window.pirateGame.spawns.length)
      ? window.pirateGame.spawns
      : window.pirateGame.generateNearbySpawns(pos.lat, pos.lng);

    Object.values(activeFleetMarkers).forEach(m => {
      try { currentMap.removeLayer(m); } catch {}
    });
    Object.keys(activeFleetMarkers).forEach(k => delete activeFleetMarkers[k]);

    spawns.forEach(s => {
      const icon = window.L.divIcon({
        className: 'pirate-map-vessel-marker',
        html: createVesselHtml(s),
        iconSize: [44, 44],
        iconAnchor: [22, 22]
      });

      const marker = window.L.marker([s.lat, s.lng], { icon: icon }).addTo(currentMap);
      activeFleetMarkers[s.id] = marker;

      let actionButtons = '';
      if (s.type === 'ship') {
        const crewSnippet = (s.crew && s.crew.length)
          ? s.crew.map(c => `<span style="font-size:1.1rem;" title="${c.name} (${c.role}) - ${c.fbName || 'FB Pirate'}">${c.avatar}</span>`).join(' ')
          : '🧔🏻‍♂️ 🏴‍☠️ 👩🏻‍🦰';

        actionButtons = `
          <div style="background: rgba(24, 119, 242, 0.15); border: 1px solid rgba(24, 119, 242, 0.4); border-radius: 8px; padding: 6px; margin: 6px 0; text-align: left;">
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7rem; color:#60a5fa; font-weight:700;">
              <span>👥 Pirates & Avatars Aboard:</span>
              <button onclick="window.inspectShipAboard('${s.id}')" style="background:#1877f2; border:none; color:#fff; border-radius:8px; padding:2px 6px; font-size:0.65rem; cursor:pointer;">FB Crew</button>
            </div>
            <div style="display:flex; gap:6px; margin-top:4px; align-items:center;">
              ${crewSnippet}
              <span style="font-size:0.68rem; color:#cbd5e1; margin-left:4px;">${s.crew ? s.crew.length : 3} Pirates</span>
            </div>
          </div>
          <div class="vessel-actions-grid">
            <button class="vessel-act-btn crew-btn" onclick="window.inspectShipAboard('${s.id}')">
              👥 View Crew & FB
            </button>
            <button class="vessel-act-btn hail-btn" onclick="window.openHailModal('${s.id}', '${s.name.replace(/'/g, "\\'")}', '${(s.faction || 'Neutral').replace(/'/g, "\\'")}')">
              💬 Hail & Chat
            </button>
            <button class="vessel-act-btn loot-btn" onclick="window.attemptLootVessel('${s.id}', '${s.name.replace(/'/g, "\\'")}')">
              🏴‍☠️ Rob Cargo
            </button>
            <button class="vessel-act-btn duel-btn" onclick="window.startPirateBattle({ name: '${s.name.replace(/'/g, "\\'")}', hp: ${s.hp || 80}, loot: ${s.loot || 50} })">
              ⚔️ Broadside Duel
            </button>
          </div>
        `;
      } else if (s.type === 'sword') {
        actionButtons = `
          <div class="vessel-actions-grid" style="grid-template-columns: 1fr;">
            <button class="vessel-act-btn duel-btn" style="background: linear-gradient(135deg, #065f46 0%, #047857 100%);" onclick="window.claimPirateItem('${s.id}', '${s.name.replace(/'/g, "\\'")}', 'sword', ${s.attack || 25})">
              🗡️ Claim Weapon (+${s.attack} ATK)
            </button>
          </div>
        `;
      } else if (s.type === 'treasure') {
        actionButtons = `
          <div class="vessel-actions-grid" style="grid-template-columns: 1fr;">
            <button class="vessel-act-btn loot-btn" style="background: linear-gradient(135deg, #78350f 0%, #d97706 100%);" onclick="window.claimPirateItem('${s.id}', '${s.name.replace(/'/g, "\\'")}', 'treasure', ${s.loot || 150})">
              💎 Dig Up Treasure (+${s.loot} Doubloons)
            </button>
          </div>
        `;
      } else {
        actionButtons = `
          <div class="vessel-actions-grid" style="grid-template-columns: 1fr 1fr;">
            <button class="vessel-act-btn loot-btn" onclick="window.claimPirateItem('${s.id}', '${s.name.replace(/'/g, "\\'")}', 'relic', ${s.loot || 80})">
              🔱 Salvage Relic
            </button>
            <button class="vessel-act-btn hail-btn" onclick="window.inspectRelic('${s.id}')">
              📜 Inspect Lore
            </button>
          </div>
        `;
      }

      marker.bindPopup(`
        <div class="pirate-popup-card">
          <div class="popup-faction" style="color: ${s.factionColor || '#ffdf78'};">${s.faction || 'Neutral'}</div>
          <div class="popup-title">${s.name}</div>
          <div class="popup-stats">
            ${s.type === 'ship'
          ? `<span>⚔️ ATK: <b>${s.attack}</b></span> <span>❤️ HP: <b>${s.hp}/${s.maxHp}</b></span>`
          : (s.type === 'sword'
            ? `<span>⚔️ Weapon ATK: <b>+${s.attack}</b></span> <span>💰 Worth: <b>${s.loot} Dbl</b></span>`
            : `<span>💎 Value: <b>${s.loot} Doubloons</b></span>`)}
          </div>
          <div class="popup-desc">${s.description || 'Discovered in territorial waters.'}</div>
          ${actionButtons}
        </div>
      `);

      if (s.type === 'ship') {
        const crewNames = (s.crew && s.crew.length)
          ? s.crew.map(c => `${c.avatar} ${c.name} (${c.fbName || 'FB'})`).join('<br>')
          : '🏴‍☠️ Pirate Crew Aboard';

        marker.bindTooltip(`
          <div style="font-size:0.75rem; text-align:left; padding:4px 6px;">
            <strong style="color:#ffd700;">⛵ ${s.name}</strong><br>
            <span style="color:#60a5fa; font-weight:700;">👥 Crew & FB Avatars:</span><br>
            ${crewNames}<br>
            <em style="color:#4ade80;">❤️ HP: ${s.hp}/${s.maxHp} (Click ship for details)</em>
          </div>
        `, { direction: 'top', opacity: 0.95 });

        marker.on('mouseover', function (e) {
          this.openTooltip();
        });

        marker.on('click', function (e) {
          const el = this.getElement();
          if (el && window.triggerVisualExplosion) {
            window.triggerVisualExplosion(el, Math.floor(Math.random() * 8 + 4));
          }
        });
      }
    });

    // Start Real-Time 60fps/10Hz Kinematic Patrol Ticker
    if (fleetTickerInterval) clearInterval(fleetTickerInterval);
    fleetTickerInterval = setInterval(() => {
      const currentPos = (window.appState && window.appState.userPos)
        ? window.appState.userPos
        : (typeof playerLat !== 'undefined' ? { lat: playerLat, lng: playerLon } : { lat: 37.8044, lng: -122.2712 });

      // 1. Advance ship physics and nautical drift
      window.pirateGame.tickFleetKinematics(currentPos.lat, currentPos.lng);

      // 2. Update Leaflet marker coordinates & rotation smoothly
      window.pirateGame.spawns.forEach(s => {
        const marker = activeFleetMarkers[s.id];
        if (marker) {
          marker.setLatLng([s.lat, s.lng]);
          const el = marker.getElement();
          if (el) {
            const shipWrap = el.querySelector('.pirate-ship-wrapper');
            if (shipWrap) {
              shipWrap.style.transform = `rotate(${Math.round(s.heading)}deg)`;
            }
          }
        }
      });
    }, 100); // 10 updates per second for smooth map sailing
  }

  // Initialize once DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setupPirateUI();
      setTimeout(injectMapSpawns, 2000);
    });
  } else {
    setupPirateUI();
    setTimeout(injectMapSpawns, 2000);
  }
})();
