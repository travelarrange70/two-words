// ============================================================
// MMORPG GAMEVIEW & VISUAL FRAMEWORK ENGINE FOR TWOWORDS
// High-density functional HUD, Diegetic combat feedback, Living Lore Journal,
// and Curated MMORPG Video & Visual Style Guides Template Engine
// TWOWORDS AR-RPG ENGINE
// Unifies:
// 1. Overworld Resource Nodes & Territory Beacons (Pokémon GO / Ingress / Orna)
// 2. Real-Time Action-RPG Monster Encounters & Camera AR Battle (MH Now / JW Alive)
// 3. Persistent Gear Forge, Inventory, Faction Control & Combat Hotbar
// ============================================================

window.MMORPGGameView = (function () {
  const STORAGE_KEY = 'tw_rpg_state_v2';

  let isGameViewActive = false;
  let cameraPerspective = 'third'; // 'third', 'first', 'isometric'
  let activeTarget = null;
  let isCombatMode = false;
  let combatTimer = null;
  let currentJournalTab = 'quests';
  let currentForgeTab = 'gear';
  let activeEncounter = null;
  let encounterTimerInterval = null;
  let telegraphInterval = null;
  let isEnemyTelegraphing = false;
  let isBattleARCamera = false;

  // Cooldown timers (seconds)
  const cooldowns = {
    skill1: 0,
    skill2: 0,
    skill3: 0,
    skill4: 0,
    ult: 0
  };

  // Skill definitions
  const skills = {
    skill1: { name: 'Arcane Slash', icon: '⚔️', mp: 8, cd: 1.2, type: 'attack', mult: 1.0 },
    skill2: { name: 'Wind Dash', icon: '💨', mp: 12, cd: 3.5, type: 'mobility' },
    skill3: { name: 'Tide Restoration', icon: '🌊', mp: 22, cd: 7.0, type: 'heal', heal: [32, 52] },
    skill4: { name: 'Lightning Ward', icon: '⚡', mp: 18, cd: 5.5, type: 'buff', mult: 1.35 },
    ult: { name: 'Abyssal Cataclysm', icon: '💥', mp: 35, cd: 14.0, type: 'ultimate', mult: 3.1 }
  };

  // Curated MMORPG Gameplay Showcase Videos & Aesthetic Template References
  const mmoShowcaseData = [
    {
      id: 'showcase_1',
      title: 'Top 15 BEST MMORPG Games (No-Auto & Action Combat)',
      channel: 'Tekkan',
      duration: '11:30',
      views: '103K views',
      tag: 'Combat & Controls Template',
      url: 'https://www.youtube.com/watch?v=dL152bMdK0k',
      thumb: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=600&q=80',
      desc: 'Showcases manual action combat, hotbar skill chaining, responsive dodge mechanics, and tactical boss encounter telegraphs.'
    },
    {
      id: 'showcase_2',
      title: '10 INSANE Anime MMORPG Games on Mobile',
      channel: 'GameMobile HDgraphic',
      duration: '8:42',
      views: '3.3K views',
      tag: 'Anime / Aesthetic Visuals',
      url: 'https://www.youtube.com/watch?v=Z3ih6r58CAQ',
      thumb: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=600&q=80',
      desc: 'Vibrant cel-shaded environments, glowing crystal hubs, floating sky islands, and anime stylized character customizers.'
    },
    {
      id: 'showcase_3',
      title: '10 MMORPG Games on Android & PC Are TOO GOOD',
      channel: 'GameMobile HDgraphic',
      duration: '8:00',
      views: '6K views',
      tag: 'Cross-Platform UI Framework',
      url: 'https://www.youtube.com/watch?v=wr5637',
      thumb: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=600&q=80',
      desc: 'Dual-thumb mobile touch layouts, radial contextual wheels, and seamless PC mouse/keyboard action rotations.'
    },
    {
      id: 'showcase_4',
      title: 'MMORPG HUD & UX Evolution (Spatial vs Diegetic)',
      channel: 'MMORPG Deep Dive',
      duration: '14:20',
      views: '45K views',
      tag: 'HUD Hierarchy Template',
      url: 'https://www.youtube.com/watch?v=1lo1m84',
      thumb: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=600&q=80',
      desc: 'Study of clear 70% viewport sightlines, peripheral unit anchors, liquid resource orbs, and smart fade exploration transitions.'
    }
  ];

  // Dynamic Overworld Entities around player GPS
  let overworldEntities = [];

  function defaultState() {
    return {
      level: 1,
      xp: 0,
      xpNext: 100,
      hp: 120,
      maxHp: 120,
      mp: 80,
      maxMp: 80,
      gold: 150,
      faction: 'Vanguard',
      territoriesClaimed: 0,
      monstersSlain: 0,
      nodesGathered: 0,
      materials: {
        sunstone: 2,
        ironOre: 3,
        aetherHerb: 2,
        wyvernScale: 0
      },
      gear: {
        weapon: { name: 'Pathfinder Blade', level: 1, baseAtk: 24, icon: '🗡️' },
        armor: { name: 'Scout Brigandine', level: 1, baseHp: 20, icon: '🛡️' },
        charm: { name: 'Resonance Astrolabe', level: 1, baseCrit: 12, icon: '🧭' }
      }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Object.assign(defaultState(), parsed);
      }
    } catch (e) { }
    return defaultState();
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { }
  }

  function getAttackPower() {
    return state.gear.weapon.baseAtk + (state.gear.weapon.level - 1) * 11 + (state.level - 1) * 4;
  }

  function getCritChance() {
    return Math.min(60, state.gear.charm.baseCrit + (state.gear.charm.level - 1) * 5);
  }

  function getTotalMaxHp() {
    return 100 + state.gear.armor.baseHp + (state.gear.armor.level - 1) * 25 + (state.level - 1) * 12;
  }

  function playSound(type) {
    if (!window.AudioManager) return;
    try {
      if (type === 'slash') {
        window.AudioManager.playTone(340, 0.08, 'sawtooth', 0.14);
        setTimeout(() => window.AudioManager.playTone(190, 0.11, 'triangle', 0.1), 40);
      } else if (type === 'heal') {
        [440, 554, 659, 880].forEach((f, i) => {
          setTimeout(() => window.AudioManager.playTone(f, 0.18, 'sine', 0.09), i * 55);
        });
      } else if (type === 'dash') {
        window.AudioManager.playTone(240, 0.14, 'sine', 0.12);
      } else if (type === 'ult') {
        [150, 120, 95, 260, 520].forEach((f, i) => {
          setTimeout(() => window.AudioManager.playTone(f, 0.22, 'sawtooth', 0.18), i * 65);
        });
      } else if (type === 'click') {
        window.AudioManager.playTone(700, 0.04, 'sine', 0.08);
      } else if (type === 'loot') {
        [523, 659, 784].forEach((f, i) => {
          setTimeout(() => window.AudioManager.playTone(f, 0.14, 'triangle', 0.12), i * 50);
        });
      }
    } catch (e) { }
  }

  function flashVignette(type) {
    const v = document.getElementById('mmo-vignette');
    if (!v) return;
    v.className = type;
    setTimeout(() => { v.className = ''; }, 420);
  }

  function spawnFloatingNumber(text, type = 'damage', x, y) {
    const el = document.createElement('div');
    el.className = `mmo-dmg-popup ${type}`;
    el.textContent = text;
    const posX = x !== undefined ? x : window.innerWidth * (0.42 + Math.random() * 0.16);
    const posY = y !== undefined ? y : window.innerHeight * (0.36 + Math.random() * 0.14);
    el.style.left = posX + 'px';
    el.style.top = posY + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  function showZoneBanner(title, subtitle, crest = '⚔️') {
    const banner = document.getElementById('mmo-zone-banner');
    if (!banner) return;
    const crestEl = banner.querySelector('.mmo-zone-crest');
    const titleEl = banner.querySelector('.mmo-zone-title');
    const subEl = banner.querySelector('.mmo-zone-subtitle');
    if (crestEl) crestEl.textContent = crest;
    if (titleEl) titleEl.textContent = title;
    if (subEl) subEl.textContent = subtitle;
    banner.classList.add('show');
    playSound('heal');
    if (navigator.vibrate) navigator.vibrate([40, 30, 60]);
    setTimeout(() => banner.classList.remove('show'), 3200);
  }

  function grantXP(amount, reason) {
    state.xp += amount;
    while (state.xp >= state.xpNext) {
      state.xp -= state.xpNext;
      state.level += 1;
      state.xpNext = Math.round(state.xpNext * 1.35);
      state.maxHp = getTotalMaxHp();
      state.hp = state.maxHp;
      state.mp = state.maxMp;
      flashVignette('level-up');
      showZoneBanner(`LEVEL ${state.level} REACHED`, reason || 'Combat Power & Max HP Increased', '🌟');
    }
    saveState();
    updateVitalsUI();
  }

  function getDistanceMeters(lat1, lon1, lat2, lon2) {
    if (typeof window.haversineDistance === 'function') {
      return Math.round(window.haversineDistance(lat1, lon1, lat2, lon2));
    }
    const dLat = (lat2 - lat1) * 111320;
    const dLon = (lon2 - lon1) * 111320 * Math.cos(lat1 * Math.PI / 180);
    return Math.round(Math.sqrt(dLat * dLat + dLon * dLon));
  }

  function renderNearbyList() {
    const list = document.getElementById('mmo-nearby-list');
    if (!list) return;
    const pLat = window.playerLat || 37.8044;
    const pLon = window.playerLon || -122.2714;
    const now = Date.now();

    list.innerHTML = overworldEntities.map(ent => {
      const dist = getDistanceMeters(pLat, pLon, ent.lat, ent.lon);
      const onCd = ent.cooldownUntil > now;
      let sub = `${dist}m`;
      if (ent.kind === 'monster') sub += ` · ${'★'.repeat(ent.stars)}`;
      else if (ent.kind === 'node') sub += onCd ? ' · Respawning' : ' · Tap to Gather';
      else if (ent.kind === 'beacon') sub += ` · ${ent.owner}`;

      return `
        <div class="mmo-nearby-item" onclick="window.MMORPGGameView.interactEntity('${ent.id}')">
          <div class="mmo-nearby-icon">${ent.icon}</div>
          <div class="mmo-nearby-info">
            <div class="mmo-nearby-name">${ent.name}</div>
            <div class="mmo-nearby-meta">${sub}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function generateOverworldEntities(lat, lon) {
    const baseLat = lat || 37.8044;
    const baseLon = lon || -122.2714;

    const templates = [
      { id: 'mon_wyvern', kind: 'monster', name: 'Ironcrest Wyvern', icon: '🐉', stars: 3, hp: 220, maxHp: 220, atk: 18, weak: 'Lightning', drop: 'wyvernScale', dLat: 0.00055, dLon: 0.00045 },
      { id: 'mon_stalker', kind: 'monster', name: 'Volt Stalker', icon: '🐺', stars: 2, hp: 140, maxHp: 140, atk: 14, weak: 'Arcane', drop: 'sunstone', dLat: -0.00042, dLon: 0.00062 },
      { id: 'mon_crab', kind: 'monster', name: 'Abyssal Bastion', icon: '🦀', stars: 4, hp: 310, maxHp: 310, atk: 24, weak: 'Abyssal', drop: 'wyvernScale', dLat: 0.00072, dLon: -0.00055 },
      { id: 'node_ore', kind: 'node', name: 'Sunstone Vein', icon: '💎', mat: 'sunstone', label: 'Sunstone Shard', dLat: -0.00028, dLon: -0.00038 },
      { id: 'node_iron', kind: 'node', name: 'Ironbound Outcrop', icon: '⛏️', mat: 'ironOre', label: 'Iron Ore', dLat: 0.00034, dLon: -0.00022 },
      { id: 'node_herb', kind: 'node', name: 'Aether Bloom', icon: '🌿', mat: 'aetherHerb', label: 'Aether Herb', dLat: -0.00052, dLon: 0.00018 },
      { id: 'beacon_plaza', kind: 'beacon', name: 'Port Bay Obelisk', icon: '🗼', owner: 'Neutral', dLat: 0.00018, dLon: 0.00075 },
      { id: 'beacon_spire', kind: 'beacon', name: 'Civic Spire Keep', icon: '🏰', owner: 'Neutral', dLat: -0.00068, dLon: -0.00065 }
    ];

    overworldEntities = templates.map(t => ({
      ...t,
      lat: baseLat + t.dLat,
      lon: baseLon + t.dLon,
      cooldownUntil: 0
    }));

    renderNearbyList();
    if (typeof window.syncRPGEntitiesTo3D === 'function') {
      window.syncRPGEntitiesTo3D(overworldEntities);
    }
  }

  function triggerCombatState() {
    const hud = document.getElementById('mmo-gameview-hud');
    if (hud) hud.classList.add('combat-active');
    isCombatMode = true;
    clearTimeout(combatTimer);
    combatTimer = setTimeout(() => {
      isCombatMode = false;
      if (hud) hud.classList.remove('combat-active');
    }, 6000);
  }

  function interactEntity(entityId) {
    const ent = overworldEntities.find(e => e.id === entityId);
    if (!ent) return;
    const now = Date.now();

    if (ent.kind === 'node') {
      if (ent.cooldownUntil > now) {
        spawnFloatingNumber('Respawning...', 'loot');
        return;
      }
      const qty = 1 + Math.floor(Math.random() * 2);
      state.materials[ent.mat] = (state.materials[ent.mat] || 0) + qty;
      state.nodesGathered += 1;
      ent.cooldownUntil = now + 20000;
      playSound('loot');
      flashVignette('mana-burst');
      spawnFloatingNumber(`+${qty} ${ent.label}`, 'loot');
      grantXP(25, 'Resource Gathered');
      renderNearbyList();
      return;
    }

    if (ent.kind === 'beacon') {
      if (ent.owner === state.faction) {
        spawnFloatingNumber(`${state.faction} Fortified!`, 'heal');
        return;
      }
      ent.owner = state.faction;
      state.territoriesClaimed += 1;
      state.gold += 60;
      playSound('ult');
      flashVignette('level-up');
      showZoneBanner('TERRITORY CLAIMED', `${ent.name} now flies the ${state.faction} banner! (+60g)`, '🚩');
      grantXP(65, 'Territory Captured');
      renderNearbyList();
      return;
    }

    if (ent.kind === 'monster') {
      startEncounter(ent);
    }
  }

  function updateEncounterUI() {
    if (!activeEncounter) return;
    const nameEl = document.getElementById('mmo-boss-name');
    const starsEl = document.getElementById('mmo-boss-stars');
    const hpFill = document.getElementById('mmo-boss-hp-fill');
    const hpTxt = document.getElementById('mmo-boss-hp-text');
    const timerEl = document.getElementById('mmo-boss-timer');
    const emojiEl = document.getElementById('mmo-monster-emoji');

    if (nameEl) nameEl.textContent = activeEncounter.name;
    if (starsEl) starsEl.textContent = '★'.repeat(activeEncounter.stars) + '☆'.repeat(5 - activeEncounter.stars);
    const pct = Math.max(0, (activeEncounter.hp / activeEncounter.maxHp) * 100);
    if (hpFill) hpFill.style.width = pct + '%';
    if (hpTxt) hpTxt.textContent = `${activeEncounter.hp} / ${activeEncounter.maxHp}`;
    if (timerEl) timerEl.textContent = `⏱ ${activeEncounter.timeLeft}s · Weak: ${activeEncounter.weak}`;
    if (emojiEl) emojiEl.textContent = activeEncounter.icon;
  }

  function startEncounter(monster) {
    activeEncounter = {
      ...monster,
      hp: monster.maxHp,
      timeLeft: 75
    };
    isEnemyTelegraphing = false;
    triggerCombatState();
    const overlay = document.getElementById('mmo-encounter-overlay');
    if (overlay) overlay.classList.add('active');
    updateEncounterUI();
    playSound('slash');

    clearInterval(encounterTimerInterval);
    clearInterval(telegraphInterval);

    encounterTimerInterval = setInterval(() => {
      if (!activeEncounter) return;
      activeEncounter.timeLeft -= 1;
      updateEncounterUI();
      if (activeEncounter.timeLeft <= 0) {
        endEncounter(false, 'Hunt Timer Expired');
      }
    }, 1000);

    telegraphInterval = setInterval(() => {
      if (!activeEncounter) return;
      isEnemyTelegraphing = true;
      const warn = document.getElementById('mmo-telegraph-banner');
      if (warn) warn.classList.add('show');

      setTimeout(() => {
        if (!activeEncounter) return;
        if (isEnemyTelegraphing) {
          isEnemyTelegraphing = false;
          if (warn) warn.classList.remove('show');
          const dmg = activeEncounter.atk;
          state.hp = Math.max(0, state.hp - dmg);
          flashVignette('damage');
          spawnFloatingNumber(`-${dmg} HP`, 'damage', window.innerWidth * 0.25, window.innerHeight * 0.22);
          updateVitalsUI();
          if (state.hp <= 0) {
            state.hp = Math.round(getTotalMaxHp() * 0.5);
            endEncounter(false, 'Knocked Out — Retreated to Camp');
          }
        }
      }, 1500);
    }, 4500);
  }

  function strikeEncounter(mult = 1.0, labelPrefix = '') {
    if (!activeEncounter) return;
    const base = getAttackPower() * mult;
    const isCrit = Math.random() * 100 < getCritChance();
    const dmg = Math.round(base * (isCrit ? 1.65 : 0.9 + Math.random() * 0.2));
    activeEncounter.hp = Math.max(0, activeEncounter.hp - dmg);
    playSound('slash');
    spawnFloatingNumber(`${labelPrefix}${isCrit ? 'CRIT ' : ''}-${dmg}`, isCrit ? 'crit' : 'damage');
    updateEncounterUI();

    if (activeEncounter.hp <= 0) {
      endEncounter(true);
    }
  }

  function dodgeEncounter() {
    if (!activeEncounter) return;
    playSound('dash');
    flashVignette('mana-burst');
    const warn = document.getElementById('mmo-telegraph-banner');
    if (isEnemyTelegraphing) {
      isEnemyTelegraphing = false;
      if (warn) warn.classList.remove('show');
      spawnFloatingNumber('PERFECT DODGE!', 'heal');
      strikeEncounter(1.5, 'COUNTER ');
    } else {
      spawnFloatingNumber('DODGE ROLL', 'loot');
    }
  }

  function toggleBattleARCamera() {
    isBattleARCamera = !isBattleARCamera;
    const btn = document.getElementById('btn-battle-ar-cam');
    if (isBattleARCamera && typeof window.startCamera === 'function') {
      window.startCamera();
      const video = document.getElementById('ar-bg-video');
      if (video) video.style.display = 'block';
      if (btn) btn.textContent = '🗺️ Map Arena';
    } else {
      if (typeof window.stopCamera === 'function') window.stopCamera();
      const video = document.getElementById('ar-bg-video');
      if (video) video.style.display = 'none';
      if (btn) btn.textContent = '📷 AR Camera';
    }
  }

  function endEncounter(victory, reason) {
    clearInterval(encounterTimerInterval);
    clearInterval(telegraphInterval);
    const warn = document.getElementById('mmo-telegraph-banner');
    if (warn) warn.classList.remove('show');
    const overlay = document.getElementById('mmo-encounter-overlay');
    if (overlay) overlay.classList.remove('active');

    if (isBattleARCamera) toggleBattleARCamera();

    if (victory && activeEncounter) {
      const goldGain = 45 + activeEncounter.stars * 25;
      const dropMat = activeEncounter.drop || 'wyvernScale';
      state.gold += goldGain;
      state.monstersSlain += 1;
      state.materials[dropMat] = (state.materials[dropMat] || 0) + 1;
      playSound('loot');
      flashVignette('level-up');
      if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
      showZoneBanner('HUNT COMPLETE', `${activeEncounter.name} Slain! +${goldGain}g · +1 ${dropMat}`, '🏆');
      grantXP(80 + activeEncounter.stars * 30, 'Monster Slain');
    } else if (reason) {
      showZoneBanner('ENCOUNTER ENDED', reason, '💨');
    }

    activeEncounter = null;
    saveState();
    updateVitalsUI();
  }

  function startCooldownLoop(skillKey, duration) {
    const overlay = document.getElementById(`cd-${skillKey}`);
    if (!overlay) return;
    overlay.classList.add('active');
    const start = Date.now();
    const interval = setInterval(() => {
      const rem = duration - (Date.now() - start) / 1000;
      if (rem <= 0) {
        cooldowns[skillKey] = 0;
        overlay.classList.remove('active');
        overlay.textContent = '';
        clearInterval(interval);
      } else {
        cooldowns[skillKey] = rem;
        overlay.textContent = rem.toFixed(1);
      }
    }, 100);
  }

  function castSkill(skillKey) {
    const skill = skills[skillKey];
    if (!skill) return;

    if (cooldowns[skillKey] > 0) {
      spawnFloatingNumber('Recharging', 'loot');
      return;
    }
    if (state.mp < skill.mp) {
      spawnFloatingNumber('Low MP', 'damage');
      return;
    }

    state.mp -= skill.mp;
    cooldowns[skillKey] = skill.cd;
    triggerCombatState();
    startCooldownLoop(skillKey, skill.cd);

    if (skill.type === 'attack' || skill.type === 'ultimate' || skill.type === 'buff') {
      playSound(skill.type === 'ultimate' ? 'ult' : 'slash');
      if (skill.type === 'ultimate') flashVignette('level-up');
      if (activeEncounter) {
        strikeEncounter(skill.mult || 1.0, skill.type === 'ultimate' ? 'ULTIMATE ' : '');
      } else {
        const nearestMonster = overworldEntities.find(e => e.kind === 'monster');
        if (nearestMonster) {
          startEncounter(nearestMonster);
        } else {
          spawnFloatingNumber(skill.name, 'crit');
        }
      }
    } else if (skill.type === 'mobility') {
      dodgeEncounter();
    } else if (skill.type === 'heal') {
      const healAmt = skill.heal[0] + Math.floor(Math.random() * (skill.heal[1] - skill.heal[0]));
      state.hp = Math.min(getTotalMaxHp(), state.hp + healAmt);
      playSound('heal');
      flashVignette('heal-pulse');
      spawnFloatingNumber(`+${healAmt} HP`, 'heal');
    }

    saveState();
    updateVitalsUI();
  }

  function setTarget(name, type, icon, level = 'Lv.15') {
    const frame = document.getElementById('mmo-target-frame');
    if (!frame) return;
    activeTarget = { name, type, icon, level };
    const nameEl = document.getElementById('mmo-target-name');
    const typeEl = document.getElementById('mmo-target-type');
    const portraitEl = document.getElementById('mmo-target-portrait');
    if (nameEl) nameEl.textContent = `${name} (${level})`;
    if (typeEl) typeEl.textContent = type.toUpperCase();
    if (portraitEl) portraitEl.textContent = icon;
    frame.style.display = 'flex';
    playSound('click');
  }

  function clearTarget() {
    activeTarget = null;
    const frame = document.getElementById('mmo-target-frame');
    if (frame) frame.style.display = 'none';
  }

  function openForgeModal(tab = 'gear') {
    const modal = document.getElementById('mmo-forge-modal');
    if (modal) modal.classList.add('open');
    switchForgeTab(tab);
  }

  function closeForgeModal() {
    const modal = document.getElementById('mmo-forge-modal');
    if (modal) modal.classList.remove('open');
  }

  function switchForgeTab(tab) {
    currentForgeTab = tab;
    document.querySelectorAll('#mmo-forge-modal .mmo-journal-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    renderForgeBody();
  }

  function upgradeGear(slot) {
    const item = state.gear[slot];
    if (!item) return;
    const goldCost = item.level * 50;
    const matKey = slot === 'weapon' ? 'ironOre' : (slot === 'armor' ? 'wyvernScale' : 'sunstone');
    const matCost = item.level;

    if (state.gold < goldCost || (state.materials[matKey] || 0) < matCost) {
      spawnFloatingNumber('Need Materials/Gold', 'damage');
      return;
    }

    state.gold -= goldCost;
    state.materials[matKey] -= matCost;
    item.level += 1;
    state.maxHp = getTotalMaxHp();
    state.hp = state.maxHp;

    playSound('ult');
    flashVignette('level-up');
    spawnFloatingNumber(`${item.name} Lv.${item.level}!`, 'crit');
    saveState();
    updateVitalsUI();
    renderForgeBody();
  }

  function renderForgeBody() {
    const body = document.getElementById('mmo-forge-body');
    if (!body) return;

    if (currentForgeTab === 'gear') {
      const slots = [
        { key: 'weapon', stat: `ATK +${getAttackPower()}`, mat: 'ironOre', matLabel: 'Iron Ore' },
        { key: 'armor', stat: `Max HP ${getTotalMaxHp()}`, mat: 'wyvernScale', matLabel: 'Wyvern Scale' },
        { key: 'charm', stat: `Crit ${getCritChance()}%`, mat: 'sunstone', matLabel: 'Sunstone' }
      ];

      body.innerHTML = `
        <div class="mmo-lore-card" style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div class="mmo-lore-title">Combat Rating: ${getAttackPower() * 4 + getTotalMaxHp()}</div>
            <div class="mmo-lore-meta">ATK ${getAttackPower()} · Max HP ${getTotalMaxHp()} · Crit ${getCritChance()}%</div>
          </div>
          <div style="font-weight:900;color:#fbbf24;">🪙 ${state.gold} Gold</div>
        </div>
        <div class="mmo-gear-grid">
          ${slots.map(s => {
            const g = state.gear[s.key];
            const gCost = g.level * 50;
            const mCost = g.level;
            const haveMat = state.materials[s.mat] || 0;
            const canAfford = state.gold >= gCost && haveMat >= mCost;
            return `
              <div class="mmo-gear-card">
                <div style="font-size:1.8rem;">${g.icon}</div>
                <div style="font-weight:800;color:#fff;">${g.name} <span style="color:#fbbf24;">Lv.${g.level}</span></div>
                <div style="font-size:0.74rem;color:#34d399;font-weight:700;">${s.stat}</div>
                <div style="font-size:0.7rem;color:#94a3b8;">Cost: 🪙 ${gCost} · ${mCost} ${s.matLabel} (Have ${haveMat})</div>
                <button class="mmo-upgrade-btn" ${canAfford ? '' : 'disabled'} onclick="window.MMORPGGameView.upgradeGear('${s.key}')">
                  🔨 Forge Upgrade
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      body.innerHTML = `
        <div class="mmo-gear-grid">
          <div class="mmo-gear-card"><div style="font-size:1.5rem;">💎</div><strong>Sunstone Shards</strong><div>${state.materials.sunstone || 0}</div></div>
          <div class="mmo-gear-card"><div style="font-size:1.5rem;">⛏️</div><strong>Iron Ore</strong><div>${state.materials.ironOre || 0}</div></div>
          <div class="mmo-gear-card"><div style="font-size:1.5rem;">🌿</div><strong>Aether Herbs</strong><div>${state.materials.aetherHerb || 0}</div></div>
          <div class="mmo-gear-card"><div style="font-size:1.5rem;">🐉</div><strong>Wyvern Scales</strong><div>${state.materials.wyvernScale || 0}</div></div>
        </div>
        <div class="mmo-lore-card">
          <div class="mmo-lore-title">Field Records</div>
          <div class="mmo-lore-meta">Monsters Slain: ${state.monstersSlain} · Nodes Gathered: ${state.nodesGathered} · Territories Claimed: ${state.territoriesClaimed}</div>
        </div>
      `;
    }
  }

  function openLoreJournal(tab = 'quests') {
    const modal = document.getElementById('mmo-lore-modal');
    if (modal) modal.classList.add('open');
    switchJournalTab(tab);
  }

  function closeLoreJournal() {
    const modal = document.getElementById('mmo-lore-modal');
    if (modal) modal.classList.remove('open');
    playSound('click');
  }

  function switchJournalTab(tab) {
    currentJournalTab = tab;
    document.querySelectorAll('#mmo-lore-modal .mmo-journal-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    renderJournalContent(tab);
    playSound('click');
  }

  function renderJournalContent(tab) {
    const container = document.getElementById('mmo-journal-body');
    if (!container) return;

    if (tab === 'quests') {
      container.innerHTML = `
        <div class="mmo-lore-card">
          <div class="mmo-lore-title">Main Storyline: The Pathfinder's Oath</div>
          <div class="mmo-lore-meta">Chapter II · District of Port Bay · Issued by Kaelen Voss</div>
          <p>The ancient shipping channels of Oakland whisper forgotten coordinate truths. Explore the waterfront waterways to recover the Dead Man's Golden Astrolabe and align your Two Words with the horizon.</p>
          <div class="mmo-lore-title">Hunt: Purify the District</div>
          <div class="mmo-lore-meta">Progress: ${state.monstersSlain} / 3 Monsters Slain</div>
          <p>Track down wild guardians on the overworld map, dodge their telegraphed strikes, and forge stronger gear from their drops.</p>
        </div>
        <div class="mmo-lore-card">
          <div class="mmo-lore-title">Alchemist's Whispers: Pulse of the Tide</div>
          <div class="mmo-lore-meta">Side Quest · Issued by Lyra Chen</div>
          <p>Every step across these streets vibrates the atmospheric sky dome. Collect 3 sunlit orbs to empower the Tide Restoration incantation.</p>
          <div class="mmo-lore-title">Gatherer's Path</div>
          <div class="mmo-lore-meta">Progress: ${state.nodesGathered} / 3 Resource Nodes</div>
          <p>Tap glowing Sunstone Veins, Ironbound Outcrops, and Aether Blooms around your real-world GPS location.</p>
        </div>
      `;
    } else if (tab === 'showcase') {
      const cardsHtml = mmoShowcaseData.map(item => `
        <a class="mmo-media-card" href="${item.url}" target="_blank" rel="noopener">
          <div class="mmo-media-thumb-wrap">
            <img class="mmo-media-thumb" src="${item.thumb}" alt="${item.title}" />
            <div class="mmo-media-play">
              <div class="mmo-media-play-icon">▶</div>
            </div>
            <div class="mmo-media-badge">${item.duration} · ${item.views}</div>
          </div>
          <div class="mmo-media-body">
            <div class="mmo-media-title">${item.title}</div>
            <div class="mmo-media-desc">${item.desc}</div>
            <span class="mmo-media-tag">${item.tag}</span>
          </div>
        </a>
      `).join('');

      container.innerHTML = `
        <div style="margin-bottom: 12px;">
          <h3 style="font-family: var(--mmo-font-serif); color: #fbbf24; font-size: 1.05rem; margin-bottom: 4px;">🎬 MMORPG Gameplay Showcase & Visual Reference Templates</h3>
          <p style="font-size: 0.78rem; color: #94a3b8; line-height: 1.4;">
            Study these curated video templates and visual archetypes for inspiration on camera perspectives, action combat rotations, cel-shaded anime worlds, and high-density mobile touch HUD layouts.
          </p>
        </div>
        <div class="mmo-lore-card">
          <div class="mmo-lore-title">Faction Banner</div>
          <div class="mmo-lore-meta">Territories Claimed: ${state.territoriesClaimed}</div>
          <p>Capture Neutral Obelisks and Keeps to expand ${state.faction} control across the city.</p>
        </div>
        <div class="mmo-showcase-grid">
          ${cardsHtml}
        </div>
      `;
    } else if (tab === 'factions') {
      container.innerHTML = `
        <div class="mmo-lore-card">
          <div class="mmo-lore-title">Active Faction: ${state.faction}</div>
          <div class="mmo-lore-meta">District Control: ${state.territoriesClaimed} Beacons Held</div>
          <p>Switch faction allegiance anytime to contest neighborhood landmarks.</p>
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button class="mmo-upgrade-btn" onclick="window.MMORPGGameView.setFaction('Vanguard')">🛡️ Vanguard</button>
            <button class="mmo-upgrade-btn" onclick="window.MMORPGGameView.setFaction('Aether')">💠 Aether</button>
            <button class="mmo-upgrade-btn" onclick="window.MMORPGGameView.setFaction('Syndicate')">🔥 Syndicate</button>
          </div>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div class="mmo-lore-card">
          <div class="mmo-lore-title">Genesis of the Two Words</div>
          <div class="mmo-lore-meta">Ancient Cartography Archive · Entry #01</div>
          <p>Long before GPS satellites illuminated the exosphere, captains declared their intention in two sacred words. Here at the boundary of reality and augmented space, declaring your ambition transforms physical city grids into navigable pirate waterways.</p>
          <div class="mmo-lore-title">Chronicle of the Two Words</div>
          <div class="mmo-lore-meta">World Codex · GPS Overworld</div>
          <p>Your declared Two Words shape the resonance of the city around you—turning real streets into an interactive action-RPG overworld of monsters, resource veins, and contested beacons.</p>
        </div>
      `;
    }
  }

  function setFaction(name) {
    state.faction = name;
    saveState();
    updateVitalsUI();
    switchJournalTab('factions');
    showZoneBanner(`${name.toUpperCase()} ALLEGIANCE`, 'Your banner now flies over claimed beacons', '🚩');
  }

  function setCameraPerspective(mode) {
    cameraPerspective = mode;
    document.querySelectorAll('.mmo-cam-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cam === mode);
    });
    if (window.realMap3DInstance) {
      if (mode === 'third') window.realMap3DInstance.easeTo({ pitch: 62, zoom: 17.5, duration: 500 });
      else if (mode === 'first') window.realMap3DInstance.easeTo({ pitch: 78, zoom: 18.4, duration: 500 });
      else if (mode === 'isometric') window.realMap3DInstance.easeTo({ pitch: 42, zoom: 16.5, duration: 500 });
    }
  }

  function updateVitalsUI() {
    const maxHp = getTotalMaxHp();
    state.maxHp = maxHp;
    const hpPct = Math.max(0, Math.min(100, (state.hp / maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (state.mp / state.maxMp) * 100));

    const hpBar = document.getElementById('mmo-hp-bar');
    const mpBar = document.getElementById('mmo-mp-bar');
    const hpTxt = document.getElementById('mmo-hp-text');
    const mpTxt = document.getElementById('mmo-mp-text');
    const lvlEl = document.getElementById('mmo-lvl-badge');
    const pwrEl = document.getElementById('mmo-power-badge');
    const goldEl = document.getElementById('mmo-gold-count');
    const matEl = document.getElementById('mmo-mat-count');
    const terrEl = document.getElementById('mmo-terr-count');
    const orbHp = document.getElementById('mmo-orb-hp-fill');
    const orbMp = document.getElementById('mmo-orb-mp-fill');
    const orbHpTxt = document.getElementById('mmo-orb-hp-txt');
    const orbMpTxt = document.getElementById('mmo-orb-mp-txt');
    const qText = document.getElementById('mmo-quest-summary');
    const qBar = document.getElementById('mmo-quest-prog-fill');

    if (hpBar) hpBar.style.width = hpPct + '%';
    if (mpBar) mpBar.style.width = mpPct + '%';
    if (hpTxt) hpTxt.textContent = `${state.hp} / ${maxHp}`;
    if (mpTxt) mpTxt.textContent = `${state.mp} / ${state.maxMp}`;
    if (lvlEl) lvlEl.textContent = state.level;
    if (pwrEl) pwrEl.textContent = `⚔️ ${getAttackPower()}`;
    if (goldEl) goldEl.textContent = state.gold;
    const totalMats = Object.values(state.materials).reduce((a, b) => a + b, 0);
    if (matEl) matEl.textContent = totalMats;
    if (terrEl) terrEl.textContent = `${state.territoriesClaimed} 🚩`;
    if (orbHp) orbHp.style.height = hpPct + '%';
    if (orbMp) orbMp.style.height = mpPct + '%';
    if (orbHpTxt) orbHpTxt.textContent = `${Math.round(hpPct)}%`;
    if (orbMpTxt) orbMpTxt.textContent = `${Math.round(mpPct)}%`;

    if (qText) {
      qText.textContent = `Hunt: ${state.monstersSlain}/3 · Gather: ${state.nodesGathered}/3`;
    }
    if (qBar) {
      const prog = Math.min(100, ((state.monstersSlain + state.nodesGathered) / 6) * 100);
      qBar.style.width = prog + '%';
    }
  }

  function toggleGameView(forceState) {
    isGameViewActive = (forceState !== undefined) ? forceState : !isGameViewActive;
    const hud = document.getElementById('mmo-gameview-hud');
    const arSection = document.getElementById('gmaps-live-ar');
    const dock = document.getElementById('bottom-nav');

    if (isGameViewActive) {
      document.body.classList.add('mmo-overworld-active');
      if (hud) hud.classList.add('active');
      if (arSection && !arSection.classList.contains('active')) {
        if (typeof toggleLiveARMode === 'function') toggleLiveARMode();
      }
      if (overworldEntities.length === 0) {
        generateOverworldEntities(window.playerLat, window.playerLon);
      }
      if (dock) dock.style.display = 'none';
      updateVitalsUI();
      showZoneBanner('OVERWORLD ACTIVE', 'Hunt Monsters · Gather Nodes · Claim Territory', '⚔️');
    } else {
      document.body.classList.remove('mmo-overworld-active');
      if (hud) hud.classList.remove('active');
      if (dock) dock.style.display = 'flex';
    }
  }

  function init() {
    setInterval(() => {
      let changed = false;
      if (state.mp < state.maxMp) {
        state.mp = Math.min(state.maxMp, state.mp + 2);
        changed = true;
      }
      if (!activeEncounter && state.hp < getTotalMaxHp()) {
        state.hp = Math.min(getTotalMaxHp(), state.hp + 1);
        changed = true;
      }
      if (changed && isGameViewActive) updateVitalsUI();
    }, 1500);

    window.addEventListener('keydown', (e) => {
      if (!isGameViewActive) return;
      if (e.key === '1') castSkill('skill1');
      if (e.key === '2') castSkill('skill2');
      if (e.key === '3') castSkill('skill3');
      if (e.key === '4') castSkill('skill4');
      if (e.key === ' ' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        castSkill('ult');
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        if (window.gameStoryNpcs && window.gameStoryNpcs.length > 0) {
          const randNpc = window.gameStoryNpcs[Math.floor(Math.random() * window.gameStoryNpcs.length)];
          setTarget(randNpc.name, 'Story Ally', randNpc.avatar || '🛡️', 'NPC');
        }
      }
    });
  }

  return {
    init,
    toggleGameView,
    castSkill,
    setCameraPerspective,
    setTarget,
    clearTarget,
    showZoneBanner,
    openLoreJournal,
    closeLoreJournal,
    switchJournalTab,
    openForgeModal,
    closeForgeModal,
    switchForgeTab,
    upgradeGear,
    setFaction,
    interactEntity,
    strikeEncounter,
    dodgeEncounter,
    endEncounter,
    toggleBattleARCamera,
    generateOverworldEntities,
    getEntities: () => overworldEntities,
    spawnFloatingNumber,
    flashVignette
  };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => window.MMORPGGameView.init());
} else {
  window.MMORPGGameView.init();
}
