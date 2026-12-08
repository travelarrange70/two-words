/**
 * pirateState.js - Pirate Fleet GPS & Facebook Social Layer
 * Links into TwoWords GPS Map and AR Engine.
 */

window.pirateGame = {
  // Player Pirate Profile & Stats
  player: {
    name: 'Captain Dread',
    faction: 'Black Flag Corsairs', // 'Black Flag Corsairs', 'Kraken Syndicate', 'Royal Armada'
    level: 1,
    doubloons: 250,
    unsecuredCargo: 0,
    voyageStreak: 0,
    cannons: 4,
    hullHp: 80,
    maxHullHp: 100,
    activeShip: {
      name: 'The Sea Sparrow',
      type: 'Sloop',
      speed: 14,
      attack: 25,
      defense: 10,
      icon: '⛵',
      hullCondition: 'Fair'
    },
    fleet: [
      { id: 's1', name: 'The Sea Sparrow', type: 'Sloop', attack: 25, defense: 10, icon: '⛵', hp: 80, maxHp: 100, hullCondition: 'Needs Planking' },
      { id: 's2', name: 'Kraken Hunter', type: 'Brigantine', attack: 45, defense: 25, icon: '🏴‍☠️', hp: 120, maxHp: 150, hullCondition: 'Sturdy' }
    ],
    crew: [
      { id: 'c1', name: 'Barnaby Barnacles', role: 'First Mate', buff: '+10% Reload Speed', avatar: '🦜', hp: 85, maxHp: 100, injury: 'Splinter Wound', fbProfile: 'fb.com/barnaby.pirate', status: 'Wounded' },
      { id: 'c2', name: 'Red-Eyed Morgan', role: 'Master Gunner', buff: '+15% Critical Cannon Damage', avatar: '💥', hp: 60, maxHp: 100, injury: 'Powder Burns', fbProfile: 'fb.com/morgan.gunner', status: 'Needs Medic' },
      { id: 'c3', name: 'Doc Sawbones McPhee', role: 'Ship Surgeon', buff: 'Faster Crew Medical Recovery', avatar: '💉', hp: 95, maxHp: 100, injury: 'None (Healthy)', fbProfile: 'fb.com/doc.sawbones', status: 'Ready' },
      { id: 'c4', name: 'Swashbucklin\' Sally', role: 'Quartermaster & Boarder', buff: '+20% Boarding Slash', avatar: '⚔️', hp: 70, maxHp: 100, injury: 'Grapple Sprain', fbProfile: 'fb.com/sally.swash', status: 'Wounded' }
    ],
    inventory: [
      { id: 'cannonball_iron', name: 'Heavy Iron Balls', qty: 25, icon: '💣' },
      { id: 'rum_cask', name: 'Cask of Aged Rum', qty: 5, icon: '🍺', effect: 'Restores 40 Hull HP & Morale' },
      { id: 'medical_kit', name: 'Field Surgeon Bandages & Splints', qty: 3, icon: '🩹', effect: 'Treats crew injuries & restores 50 Crew HP' },
      { id: 'timber_planks', name: 'Oak Hull Timber & Tar', qty: 4, icon: '🪵', effect: 'Repairs 40 Ship Hull HP at sea' },
      { id: 'gold_compass', name: 'Sunken Relic Compass', qty: 1, icon: '🧭', effect: 'Reveals hidden treasure locations' }
    ]
  },

  // Active Quests / Tasks
  tasks: [
    { id: 't1', title: 'Scourge of the Local Boulevard', desc: 'Defeat 2 rogue pirate skiffs near your GPS location.', reward: 100, progress: 0, goal: 2, completed: false },
    { id: 't2', title: 'Buried Booty', desc: 'Walk within 50m of the Golden Anchor waypoint and dig.', reward: 250, progress: 0, goal: 1, completed: false },
    { id: 't3', title: 'Social Armada Call', desc: 'Invite or challenge a Facebook friend to a high-seas duel.', reward: 150, progress: 0, goal: 1, completed: false }
  ],

  // Facebook Social Integration State
  facebook: {
    connected: false,
    appId: '109283749281726', // Configurable FB App ID
    user: null,
    friends: [
      { id: 'fb_1', name: 'Cap\'n Dave', status: 'Online', ship: 'Ghost Galleon', lvl: 5, avatar: '💀', rank: 'Bounty Hunter' },
      { id: 'fb_2', name: 'Anne Bonny Jr', status: 'In Battle', ship: 'Crimson Cutter', lvl: 7, avatar: '⚔️', rank: 'Buccaneer Queen' },
      { id: 'fb_3', name: 'Blackbeard Sam', status: 'At Sea', ship: 'Iron Leviathan', lvl: 4, avatar: '⚓', rank: 'Privateer' }
    ],
    pendingChallenges: [
      { challengerId: 'fb_1', name: 'Cap\'n Dave', bounty: 200, time: '10m ago' }
    ]
  },

  // Real-time GPS Fleet & Spawns
  spawns: [],

  // Generate dynamic roaming ships & point encounters relative to player's GPS
  generateNearbySpawns: function(lat, lng) {
    const itemTemplates = [
      // ── Ships ──
      {
        type: 'ship',
        name: 'Crimson Cutter',
        faction: 'Black Flag Corsairs',
        factionColor: '#ff4444',
        icon: '⛵',
        hp: 75,
        maxHp: 75,
        attack: 18,
        loot: 65,
        speed: 0.000015,
        heading: Math.random() * 360,
        turnRate: (Math.random() - 0.5) * 4,
        patrolRadius: 0.004,
        description: 'Swift pirate sloop prowling the harbor.',
        crew: [
          { name: 'Cap\'n Bloodbead', role: 'Captain', avatar: '🧔🏻‍♂️', fbName: 'Marcus Bloodbead', fbUrl: 'https://facebook.com', hp: 90, injury: 'Eye Patch' },
          { name: 'Pegleg Pete', role: 'Navigator', avatar: '🏴‍☠️', fbName: 'Peter Pegleg', fbUrl: 'https://facebook.com', hp: 75, injury: 'Wooden Leg Squeak' },
          { name: 'Cutlass Kate', role: 'Gunner', avatar: '👩🏻‍🦰', fbName: 'Kate Cutlass', fbUrl: 'https://facebook.com', hp: 80, injury: 'None' }
        ]
      },
      {
        type: 'ship',
        name: 'HMS Sovereign (Royal Navy)',
        faction: 'Royal Armada',
        factionColor: '#4488ff',
        icon: '🚢',
        hp: 140,
        maxHp: 140,
        attack: 32,
        loot: 150,
        speed: 0.000010,
        heading: Math.random() * 360,
        turnRate: (Math.random() - 0.5) * 2,
        patrolRadius: 0.005,
        description: 'Heavily armed Crown frigate hunting bounties.',
        crew: [
          { name: 'Admiral Sterling', role: 'Fleet Commander', avatar: '👨🏼‍✈️', fbName: 'Lord Sterling', fbUrl: 'https://facebook.com', hp: 100, injury: 'None' },
          { name: 'Lieut. Higgins', role: 'First Lieutenant', avatar: '🧑🏼‍✈️', fbName: 'Thomas Higgins', fbUrl: 'https://facebook.com', hp: 95, injury: 'Scurvy Symptoms' },
          { name: 'Surgeon Bell', role: 'Royal Physician', avatar: '👨🏻‍⚕️', fbName: 'Dr. Arthur Bell', fbUrl: 'https://facebook.com', hp: 85, injury: 'None' },
          { name: 'Midshipman Cole', role: 'Deck Hand', avatar: '👱🏻‍♂️', fbName: 'Cole Waters', fbUrl: 'https://facebook.com', hp: 70, injury: 'Cannon Shock' }
        ]
      },
      {
        type: 'ship',
        name: 'Leviathan Ghost Galleon',
        faction: 'Kraken Syndicate',
        factionColor: '#00e5a3',
        icon: '🏴‍☠️',
        hp: 110,
        maxHp: 110,
        attack: 26,
        loot: 120,
        speed: 0.000018,
        heading: Math.random() * 360,
        turnRate: (Math.random() - 0.5) * 5,
        patrolRadius: 0.0035,
        description: 'Spectral galleon cloaked in cursed green fog.',
        crew: [
          { name: 'Ghost Captain Van Der Decken', role: 'Undead Captain', avatar: '💀', fbName: 'Davy Specter', fbUrl: 'https://facebook.com', hp: 110, injury: 'Phantom Curse' },
          { name: 'Abyssal Siren', role: 'Sorceress', avatar: '🧜‍♀️', fbName: 'Nerida Deeps', fbUrl: 'https://facebook.com', hp: 80, injury: 'Brine Rot' },
          { name: 'Skeleton Helmsman', role: 'Quartermaster', avatar: '☠️', fbName: 'Barnaby Bones', fbUrl: 'https://facebook.com', hp: 65, injury: 'Cracked Ribs' }
        ]
      },
      {
        type: 'ship',
        name: 'Tortuga Smuggler Skiff',
        faction: 'Smuggler Cartel',
        factionColor: '#ffd700',
        icon: '🛶',
        hp: 50,
        maxHp: 50,
        attack: 12,
        loot: 50,
        speed: 0.000022,
        heading: Math.random() * 360,
        turnRate: (Math.random() - 0.5) * 6,
        patrolRadius: 0.003,
        description: 'Shifty contraband runner carrying black powder.',
        crew: [
          { name: 'Sly Diego', role: 'Smuggler Boss', avatar: '🤠', fbName: 'Diego Del Mar', fbUrl: 'https://facebook.com', hp: 70, injury: 'Broken Nose' },
          { name: 'Whiskey Jack', role: 'Lookout', avatar: '🧔🏽', fbName: 'Jack Barrel', fbUrl: 'https://facebook.com', hp: 55, injury: 'Rum Hangover' }
        ]
      },
      {
        type: 'ship',
        name: 'Iron Corsair Brigantine',
        faction: 'Black Flag Corsairs',
        factionColor: '#ff4444',
        icon: '⚓',
        hp: 95,
        maxHp: 95,
        attack: 22,
        loot: 90,
        speed: 0.000014,
        heading: Math.random() * 360,
        turnRate: (Math.random() - 0.5) * 3,
        patrolRadius: 0.004,
        description: 'Reinforced ironclad brigantine raiding trade lines.',
        crew: [
          { name: 'Ironhead Boris', role: 'Ironclad Captain', avatar: '🦹🏻‍♂️', fbName: 'Boris Ironclad', fbUrl: 'https://facebook.com', hp: 95, injury: 'Shrapnel Scars' },
          { name: 'Scarface Clara', role: 'Master Gunner', avatar: '🦹🏼‍♀️', fbName: 'Clara Scars', fbUrl: 'https://facebook.com', hp: 85, injury: 'Singed Eyebrows' },
          { name: 'Powder Monkey Tim', role: 'Runner', avatar: '👦🏽', fbName: 'Timmy Gunpowder', fbUrl: 'https://facebook.com', hp: 60, injury: 'Bruised Shin' }
        ]
      },
      {
        type: 'ship',
        name: 'Kraken Spawn',
        faction: 'Kraken Syndicate',
        factionColor: '#a855f7',
        icon: '🐙',
        hp: 160,
        maxHp: 160,
        attack: 34,
        loot: 185,
        speed: 0.000012,
        heading: Math.random() * 360,
        turnRate: (Math.random() - 0.5) * 6,
        patrolRadius: 0.0045,
        description: 'Abyssal tentacle horror surfacing near coastal waters.'
      },
      {
        type: 'ship',
        name: 'Royal Gold Convoy',
        faction: 'Royal Armada',
        factionColor: '#fbbf24',
        icon: '👑',
        hp: 120,
        maxHp: 120,
        attack: 20,
        loot: 220,
        speed: 0.000009,
        heading: Math.random() * 360,
        turnRate: (Math.random() - 0.5) * 1.5,
        patrolRadius: 0.005,
        description: 'Treasure-laden galleon ripe for a daring broadside.'
      },
      {
        type: 'treasure',
        name: 'Floating Rum Flotsam',
        faction: 'Salvage',
        factionColor: '#38ef7d',
        icon: '🛢️',
        loot: 45,
        description: 'Drifting supply barrel packed with provisions and coin.'
      },
      {
        type: 'treasure',
        name: 'Message in a Bottle',
        faction: 'Rumor',
        factionColor: '#00e5ff',
        icon: '🍾',
        loot: 75,
        description: 'A sealed chart revealing a nearby smuggler stash.'
      },
      {
        type: 'relic',
        name: 'Harbor Lighthouse Beacon',
        faction: 'Navigation',
        factionColor: '#ffd700',
        icon: '🗼',
        loot: 110,
        description: 'Ancient coastal beacon guiding corsairs to safe harbor.'
      },

      // ── Legendary Weapons & Swords ──
      {
        type: 'sword',
        name: 'Cursed Cutlass of Davy Jones',
        faction: 'Relic',
        factionColor: '#00ffcc',
        icon: '⚔️',
        hp: 0,
        maxHp: 0,
        attack: 35,
        loot: 85,
        itemType: 'weapon',
        description: 'Ancient glowing steel infused with brine and dark curses. Adds +35 ATK!'
      },
      {
        type: 'sword',
        name: 'Blackbeard Obsidian Rapier',
        faction: 'Relic',
        factionColor: '#ff0055',
        icon: '🗡️',
        hp: 0,
        maxHp: 0,
        attack: 28,
        loot: 70,
        itemType: 'weapon',
        description: 'Razor-sharp obsidian blade found plunged into a ship deck.'
      },
      {
        type: 'sword',
        name: 'Golden Spanish Saber',
        faction: 'Conquistador Relic',
        factionColor: '#fbbf24',
        icon: '⚔️',
        hp: 0,
        maxHp: 0,
        attack: 24,
        loot: 60,
        itemType: 'weapon',
        description: 'Gilded officer saber carried by Spanish Armada captains.'
      },
      {
        type: 'sword',
        name: 'Kraken Spine Scimitar',
        faction: 'Sea Beast Relic',
        factionColor: '#38bdf8',
        icon: '🗡️',
        hp: 0,
        maxHp: 0,
        attack: 30,
        loot: 95,
        itemType: 'weapon',
        description: 'Carved from the cartilage of an abyssal sea leviathan.'
      },

      // ── Hidden Treasures & Chests ──
      {
        type: 'treasure',
        name: 'Blackbeard Stash Chest',
        faction: 'Buried Cache',
        factionColor: '#fbbf24',
        icon: '💎',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 250,
        itemType: 'treasure',
        description: 'Iron-banded oak chest brimming with pure gold doubloons.'
      },
      {
        type: 'treasure',
        name: 'Royal Armada Gold Strongbox',
        faction: 'Crown Spoils',
        factionColor: '#eab308',
        icon: '👑',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 320,
        itemType: 'treasure',
        description: 'Heavy military payroll vault seized from a navy transport.'
      },
      {
        type: 'treasure',
        name: 'Aztec Emerald Urn',
        faction: 'Ancient Spoils',
        factionColor: '#10b981',
        icon: '🏺',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 180,
        itemType: 'treasure',
        description: 'Jeweled urn packed with uncut Colombian emeralds.'
      },
      {
        type: 'treasure',
        name: 'Smuggler Ruby Cache',
        faction: 'Contraband',
        factionColor: '#ef4444',
        icon: '💍',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 160,
        itemType: 'treasure',
        description: 'Velvet satchel containing stolen blood rubies and jewels.'
      },
      {
        type: 'treasure',
        name: 'Ghost Pirate Pearl Chest',
        faction: 'Abyssal Bounty',
        factionColor: '#a855f7',
        icon: '🦪',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 220,
        itemType: 'treasure',
        description: 'Luminescent black pearls harvested from the ocean trench.'
      },

      // ── Wrecks & Relics ──
      {
        type: 'wreck',
        name: 'Sunken Spanish Galleon',
        faction: 'Deep Wreck',
        factionColor: '#a78bfa',
        icon: '🔱',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 140,
        itemType: 'wreck',
        description: 'Sunken vessel laden with Aztec gold doubloons.'
      },
      {
        type: 'wreck',
        name: 'HMS Vanguard Shattered Hull',
        faction: 'Naval Wreck',
        factionColor: '#60a5fa',
        icon: '⚓',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 175,
        itemType: 'wreck',
        description: 'Cannons and cargo scattered across the sea floor.'
      },

      // ── Nautical Relics & Skulls ──
      {
        type: 'relic',
        name: 'Enchanted Astrolabe of Magellan',
        faction: 'Navigator Relic',
        factionColor: '#f97316',
        icon: '🧭',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 110,
        itemType: 'relic',
        description: 'Brass navigational relic that reveals secret map winds.'
      },
      {
        type: 'relic',
        name: 'Golden Skull of Captain Kidd',
        faction: 'Legendary Skull',
        factionColor: '#facc15',
        icon: '💀',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 290,
        itemType: 'relic',
        description: 'Golden gilded pirate skull whispering coordinates of lost treasure.'
      },
      {
        type: 'relic',
        name: 'Bottle of 100-Year Spiced Rum',
        faction: 'Pirate Provisions',
        factionColor: '#b45309',
        icon: '🍾',
        hp: 0,
        maxHp: 0,
        attack: 0,
        loot: 45,
        itemType: 'relic',
        description: 'Potent barrel-aged grog that restores crew morale and hull vigor.'
      },
      {
        type: 'relic',
        name: 'Broadside Brass Cannonball',
        faction: 'Armory',
        factionColor: '#94a3b8',
        icon: '💣',
        hp: 0,
        maxHp: 0,
        attack: 15,
        loot: 55,
        itemType: 'weapon',
        description: 'Explosive chained shot ready to load into your ship cannons.'
      }
    ];

    const spawns = [];
    // Generate an expansive grid of pirate encounters across the entire map (~100m to 1.2km radius)
    itemTemplates.forEach((t, i) => {
      // Golden spiral distribution for natural organic spreading across city & harbor
      const angle = (i * 2.39996) + (Math.random() * 0.3); // golden angle approximation
      const dist = 0.001 + Math.sqrt((i + 1) / itemTemplates.length) * 0.007; // ~100m to 850m
      const sLat = lat + Math.sin(angle) * dist;
      const sLng = lng + Math.cos(angle) * dist;

      spawns.push({
        id: 'spawn_' + i + '_' + Date.now(),
        lat: sLat,
        lng: sLng,
        originLat: sLat,
        originLng: sLng,
        ...JSON.parse(JSON.stringify(t)),
        distance: 0
      });
    });

    this.spawns = spawns;
    return spawns;
  },

  // Kinematics tick: smoothly updates live ship coordinates, headings, and turn maneuvers
  tickFleetKinematics: function(playerLat, playerLng) {
    if (!this.spawns || !this.spawns.length) return;

    this.spawns.forEach(s => {
      if (s.type !== 'ship') return; // Wrecks and static chests do not sail

      // Gentle random course corrections
      s.heading = (s.heading + s.turnRate + 360) % 360;

      // Keep ships anchored within patrol zone of player or origin
      const centerLat = playerLat || s.originLat;
      const centerLng = playerLng || s.originLng;
      const dLat = s.lat - centerLat;
      const dLng = s.lng - centerLng;
      const distFromCenter = Math.sqrt(dLat * dLat + dLng * dLng);

      // If drifted too far, steer back toward center
      if (distFromCenter > (s.patrolRadius || 0.004)) {
        const targetAngle = Math.atan2(-dLat, -dLng) * (180 / Math.PI);
        const desiredHeading = (targetAngle + 360) % 360;
        const diff = (desiredHeading - s.heading + 540) % 360 - 180;
        s.heading += Math.sign(diff) * Math.min(Math.abs(diff), 4);
      }

      // Obstacle deflection & street raycasting:
      // If landmarks/buildings exist in memory, steer ships away from tight obstacle clusters
      if (window.arPOIs && window.arPOIs.length) {
        for (let p = 0; p < window.arPOIs.length; p++) {
          const poi = window.arPOIs[p];
          const dpLat = (s.lat - poi.lat);
          const dpLng = (s.lng - (poi.lon || poi.lng));
          const poiDist = Math.sqrt(dpLat * dpLat + dpLng * dpLng);
          // Within ~75 meters of a building/landmark: steer away smoothly
          if (poiDist < 0.00075) {
            const avoidHeading = Math.atan2(dpLat, dpLng) * (180 / Math.PI);
            const avoidDiff = (avoidHeading - s.heading + 540) % 360 - 180;
            s.heading += Math.sign(avoidDiff) * 8; // Sharp deflection away from obstacle
            break;
          }
        }
      }

      // Convert nautical heading (0° = North, clockwise) to radians
      const rad = (90 - s.heading) * (Math.PI / 180);
      s.lat += Math.sin(rad) * s.speed;
      s.lng += Math.cos(rad) * (s.speed / Math.cos((s.lat * Math.PI) / 180));
    });
  },

  // Update distance to spawns based on player coordinates
  updateDistances: function(playerLat, playerLng) {
    if (!window.haversineDistance) return;
    this.spawns.forEach(s => {
      s.distance = Math.round(window.haversineDistance(playerLat, playerLng, s.lat, s.lng));
    });
    this.spawns.sort((a, b) => a.distance - b.distance);
  },

  // ── Shipyard Repairs & Medical Clinic Systems ─────────────────────────
  repairShipAtDocks: function(amount = 50, cost = 30) {
    const p = this.player;
    if (p.doubloons < cost) {
      return { success: false, msg: `Not enough doubloons! Need ${cost} 💰 to repair hull.` };
    }
    if (p.hullHp >= p.maxHullHp) {
      return { success: false, msg: 'Ship hull is already at maximum structural integrity!' };
    }
    p.doubloons -= cost;
    p.hullHp = Math.min(p.maxHullHp, p.hullHp + amount);
    if (p.activeShip) p.activeShip.hullCondition = p.hullHp > 80 ? 'Pristine' : (p.hullHp > 40 ? 'Fair' : 'Damaged');
    return { success: true, hp: p.hullHp, maxHp: p.maxHullHp, doubloons: p.doubloons, msg: `Ship repaired! Hull at ${p.hullHp}/${p.maxHullHp} HP (-${cost} 💰)` };
  },

  treatCrewInjury: function(crewIndex = null, cost = 25) {
    const p = this.player;
    if (p.doubloons < cost) {
      return { success: false, msg: `Need ${cost} 💰 for medical supplies and surgical care!` };
    }
    let treatedCount = 0;
    if (crewIndex !== null && p.crew[crewIndex]) {
      const c = p.crew[crewIndex];
      c.hp = c.maxHp || 100;
      c.injury = 'Treated & Recovered';
      c.status = 'Ready for Action';
      treatedCount++;
    } else {
      p.crew.forEach(c => {
        c.hp = c.maxHp || 100;
        c.injury = 'Healthy & Fit';
        c.status = 'Ready for Action';
        treatedCount++;
      });
    }
    p.doubloons -= cost;
    return { success: true, msg: `Sawbones treated ${treatedCount} pirate crew members! All wounds bandaged and morale restored (-${cost} 💰).` };
  },

  /**
   * Roll a loot rarity tier for salvaged/plundered cargo.
   * @returns {{ tier: 'Common'|'Rare'|'Mythic', multiplier: 1|1.5|2.5, color: '#94a3b8'|'#38bdf8'|'#f59e0b' }}
   */
  rollLootRarity() {
    const roll = Math.random();
    if (roll < 0.12) {
      return { tier: 'Mythic', multiplier: 2.5, color: '#f59e0b' };
    }
    if (roll < 0.42) {
      return { tier: 'Rare', multiplier: 1.5, color: '#38bdf8' };
    }
    return { tier: 'Common', multiplier: 1, color: '#94a3b8' };
  },

  /**
   * Bank unsecuredCargo into doubloons with a voyageStreak bonus and reset unsecuredCargo to 0.
   * @returns {{ success: boolean, banked: number, bonus: number, totalAdded: number, streak: number, doubloons: number, msg: string }}
   */
  bankUnsecuredCargo() {
    const p = this.player;
    const cargo = Math.max(0, Number(p.unsecuredCargo) || 0);
    if (cargo <= 0) {
      return {
        success: false,
        banked: 0,
        bonus: 0,
        totalAdded: 0,
        streak: p.voyageStreak || 0,
        doubloons: p.doubloons,
        msg: 'No unsecured cargo to bank!'
      };
    }
    const streak = Math.max(0, Number(p.voyageStreak) || 0);
    const bonusRate = Math.min(0.5, streak * 0.1);
    const bonus = Math.round(cargo * bonusRate);
    const totalAdded = cargo + bonus;
    p.doubloons += totalAdded;
    p.unsecuredCargo = 0;
    p.voyageStreak = streak + 1;
    return {
      success: true,
      banked: cargo,
      bonus,
      totalAdded,
      streak: p.voyageStreak,
      doubloons: p.doubloons,
      msg: `Banked ${cargo} 💰${bonus > 0 ? ` (+${bonus} streak bonus)` : ''}! Voyage streak: ${p.voyageStreak}.`
    };
  }
};
