const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
console.log('Current index.html length:', html.length);

// -------------------------------------------------------------
// REPLACEMENT FOR 3D ENGINE SKY, MASQUERADE & BUILDINGS
// Target: from "createAtmosphericSkyTexture()" to "function setupBuildingRaycasting("
// -------------------------------------------------------------
const startMarker = `function createAtmosphericSkyTexture() {`;
const endMarker = `function setupBuildingRaycasting(canvas) {`;

const startIdx = html.indexOf(startMarker);
const endIdx = html.indexOf(endMarker);

if (startIdx === -1 || endIdx === -1) {
  console.error('Could not find start or end marker!', { startIdx, endIdx });
  process.exit(1);
}

console.log('Replacing chunk from', startIdx, 'to', endIdx, 'length:', endIdx - startIdx);

const replacementCode = `// ============================================================
  // REAL-TIME SKY, ATMOSPHERE, SUN/MOON & WEATHER SYSTEM
  // ============================================================
  let currentWeatherSkyMode = 'auto'; // 'auto' | 'noon' | 'sunset' | 'twilight' | 'night' | 'rain'
  let isCyberMasqueradeActive = true;  // Alternate reality mask for real world buildings & landmarks
  let skyDomeMesh = null;
  let sunLightMesh = null;
  let moonMesh = null;
  let starPointsMesh = null;
  let rainParticlesMesh = null;
  let cloudParticlesMesh = null;
  let threeSunLight = null;
  let threeFillLight = null;
  let threeAmbientLight = null;

  // Calculates solar altitude & azimuth based on actual local time (or forced mode)
  function getAtmosphericParameters() {
    let mode = currentWeatherSkyMode;
    let hour = new Date().getHours() + new Date().getMinutes() / 60;
    
    if (mode === 'noon') hour = 12.5;
    else if (mode === 'sunset') hour = 18.2;
    else if (mode === 'twilight') hour = 19.8;
    else if (mode === 'night') hour = 23.5;
    else if (mode === 'rain') hour = 20.5;

    // Determine phase from hour
    let isDay = hour >= 6.5 && hour < 17.5;
    let isGolden = (hour >= 5.5 && hour < 6.5) || (hour >= 17.5 && hour < 19.0);
    let isTwilight = (hour >= 19.0 && hour < 20.5) || (hour >= 4.5 && hour < 5.5);
    let isNight = hour >= 20.5 || hour < 4.5;
    let isRain = mode === 'rain';

    // Solar angle around city
    const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
    const sunElevation = Math.sin(((hour - 6) / 12) * Math.PI); // >0 when above horizon
    const sunX = Math.cos(sunAngle) * 450;
    const sunY = Math.max(-50, sunElevation * 380);
    const sunZ = Math.sin(sunAngle) * 450;

    // Moon is opposite to the sun
    const moonX = -sunX * 0.9;
    const moonY = Math.max(-50, -sunElevation * 360);
    const moonZ = -sunZ * 0.9;

    return {
      hour,
      isDay,
      isGolden,
      isTwilight,
      isNight,
      isRain,
      sunPos: { x: sunX, y: sunY, z: sunZ },
      moonPos: { x: moonX, y: moonY, z: moonZ },
      sunElevation
    };
  }

  // Generates dynamic atmospheric sky dome texture matching real-world time / weather
  function createAtmosphericSkyTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const W = 1024, H = 512;

    const atm = getAtmosphericParameters();
    const horizY = H * 0.70;

    let skyGrad = ctx.createLinearGradient(0, 0, 0, horizY);
    let glowGrad = ctx.createLinearGradient(0, horizY - 60, 0, horizY + 30);
    let fogColor = 0x101a2d;

    if (atm.isRain) {
      // Overcast stormy cyberpunk rain
      skyGrad.addColorStop(0, '#040810');
      skyGrad.addColorStop(0.5, '#0b1626');
      skyGrad.addColorStop(0.85, '#12253a');
      skyGrad.addColorStop(1.0, '#1c3650');
      glowGrad.addColorStop(0, 'rgba(0, 229, 255, 0)');
      glowGrad.addColorStop(0.5, 'rgba(0, 229, 255, 0.35)');
      glowGrad.addColorStop(0.8, 'rgba(121, 40, 202, 0.45)');
      glowGrad.addColorStop(1.0, 'rgba(10, 16, 28, 1)');
      fogColor = 0x0c1626;
    } else if (atm.isDay) {
      // Brilliant realistic blue day sky with soft atmospheric horizon haze
      skyGrad.addColorStop(0, '#1565c0');
      skyGrad.addColorStop(0.35, '#2196f3');
      skyGrad.addColorStop(0.70, '#64b5f6');
      skyGrad.addColorStop(0.92, '#bbdefb');
      skyGrad.addColorStop(1.0, '#e3f2fd');
      glowGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      glowGrad.addColorStop(0.5, 'rgba(255, 248, 225, 0.6)');
      glowGrad.addColorStop(0.8, 'rgba(255, 224, 130, 0.5)');
      glowGrad.addColorStop(1.0, 'rgba(180, 205, 225, 1)');
      fogColor = 0x8ab4f8;
    } else if (atm.isGolden) {
      // Golden hour sunset / sunrise with warm amber, peach & violet
      skyGrad.addColorStop(0, '#1a183d');
      skyGrad.addColorStop(0.35, '#3b2554');
      skyGrad.addColorStop(0.65, '#873260');
      skyGrad.addColorStop(0.88, '#d9534f');
      skyGrad.addColorStop(1.0, '#f39c12');
      glowGrad.addColorStop(0, 'rgba(255, 120, 50, 0)');
      glowGrad.addColorStop(0.4, 'rgba(255, 140, 50, 0.7)');
      glowGrad.addColorStop(0.75, 'rgba(255, 215, 0, 0.6)');
      glowGrad.addColorStop(1.0, 'rgba(25, 18, 38, 1)');
      fogColor = 0x3d2042;
    } else if (atm.isTwilight) {
      // Neon cyberpunk twilight (sapphire, indigo, cyan horizon glow)
      skyGrad.addColorStop(0, '#040714');
      skyGrad.addColorStop(0.30, '#0a152d');
      skyGrad.addColorStop(0.60, '#15294d');
      skyGrad.addColorStop(0.82, '#213d6c');
      skyGrad.addColorStop(0.94, '#2d5088');
      skyGrad.addColorStop(1.0, '#3f679e');
      glowGrad.addColorStop(0, 'rgba(0, 229, 255, 0)');
      glowGrad.addColorStop(0.45, 'rgba(0, 229, 255, 0.55)');
      glowGrad.addColorStop(0.70, 'rgba(255, 140, 50, 0.40)');
      glowGrad.addColorStop(1.0, 'rgba(12, 20, 36, 1)');
      fogColor = 0x101a2d;
    } else {
      // Deep midnight space sky with cosmic purple & star field
      skyGrad.addColorStop(0, '#010206');
      skyGrad.addColorStop(0.35, '#030712');
      skyGrad.addColorStop(0.70, '#070f20');
      skyGrad.addColorStop(0.90, '#0c152a');
      skyGrad.addColorStop(1.0, '#101d36');
      glowGrad.addColorStop(0, 'rgba(0, 229, 255, 0)');
      glowGrad.addColorStop(0.45, 'rgba(90, 40, 200, 0.35)');
      glowGrad.addColorStop(0.75, 'rgba(0, 229, 255, 0.25)');
      glowGrad.addColorStop(1.0, 'rgba(8, 12, 22, 1)');
      fogColor = 0x070c18;
    }

    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, horizY);

    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, horizY - 60, W, 90);

    // Ground plane base
    const groundGrad = ctx.createLinearGradient(0, horizY, 0, H);
    groundGrad.addColorStop(0, '#080d18');
    groundGrad.addColorStop(1, '#03050a');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizY, W, H - horizY);

    // Distant city skyline silhouettes along the horizon
    ctx.fillStyle = atm.isDay ? 'rgba(70, 100, 140, 0.85)' : '#08101e';
    for (let x = 0; x < W; x += 12) {
      const hSeed = Math.sin(x * 0.08) * 20 + Math.cos(x * 0.03) * 35 + 32;
      const bH = Math.max(14, hSeed);
      ctx.fillRect(x, horizY - bH, 10, bH);

      // Window lights on distant buildings
      if (bH > 22 && !atm.isDay) {
        for (let wy = horizY - bH + 4; wy < horizY - 4; wy += 8) {
          if (Math.sin(wy * 13 + x * 7) > 0.15) {
            const isCyan = (x + wy) % 5 === 0;
            ctx.fillStyle = isCyan ? 'rgba(0, 229, 255, 0.85)' : 'rgba(255, 220, 120, 0.9)';
            ctx.fillRect(x + 2, wy, 2.5, 3);
            ctx.fillStyle = atm.isDay ? 'rgba(70, 100, 140, 0.85)' : '#08101e';
          }
        }
      }
    }

    // Stars in twilight / night
    if (!atm.isDay) {
      const starCount = atm.isNight ? 550 : atm.isRain ? 80 : 300;
      for (let s = 0; s < starCount; s++) {
        const sx = (Math.sin(s * 91) * 0.5 + 0.5) * W;
        const sy = Math.random() * (horizY - 50);
        const r = 0.5 + Math.random() * 1.3;
        const starAlpha = 0.4 + Math.random() * 0.6;
        ctx.fillStyle = 'rgba(255, 255, 255, ' + starAlpha + ')';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Procedural soft cumulus clouds in daytime
    if (atm.isDay || atm.isGolden) {
      ctx.fillStyle = atm.isGolden ? 'rgba(255, 200, 160, 0.4)' : 'rgba(255, 255, 255, 0.55)';
      for (let c = 0; c < 8; c++) {
        const cx = (c * 130 + 40) % W;
        const cy = 60 + Math.sin(c * 2) * 35;
        ctx.beginPath();
        ctx.arc(cx, cy, 38, 0, Math.PI * 2);
        ctx.arc(cx + 25, cy - 10, 48, 0, Math.PI * 2);
        ctx.arc(cx + 55, cy + 5, 36, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.userData = { fogColor };
    return tex;
  }

  // Switch weather / sky mode dynamically
  function setWeatherSkyMode(mode) {
    currentWeatherSkyMode = mode;
    document.querySelectorAll('.weather-chip').forEach(chip => {
      chip.classList.toggle('active', chip.id === 'weather-chip-' + mode);
    });

    if (threeScene) {
      const skyTex = createAtmosphericSkyTexture();
      if (skyDomeMesh && skyDomeMesh.material) {
        skyDomeMesh.material.map = skyTex;
        skyDomeMesh.material.needsUpdate = true;
      }
      if (skyTex.userData && skyTex.userData.fogColor && threeScene.fog) {
        threeScene.fog.color.setHex(skyTex.userData.fogColor);
      }
      updateAtmosphericLighting();
    }

    // Also update MapLibre sky / light if realmap is active
    if (realMap3DInstance && isRealMap3DInit) {
      syncMapLibreAtmosphere();
    }
  }

  // Toggle Alternate Reality Masquerade
  function toggleCyberMasquerade() {
    isCyberMasqueradeActive = !isCyberMasqueradeActive;
    const btn = document.getElementById('btn-toggle-mask');
    const txt = document.getElementById('mask-mode-txt');
    if (btn) btn.classList.toggle('active', isCyberMasqueradeActive);
    if (txt) txt.textContent = isCyberMasqueradeActive ? 'Cyber Masquerade: ON' : 'Cyber Masquerade: OFF';

    // Rebuild 3D buildings with or without masks
    if (threeBuildingsGroup) {
      buildRealGeographicBuildings(activeBuildingsData);
    }
  }

  // Synchronize dynamic sun & moon lighting in Three.js
  function updateAtmosphericLighting() {
    if (!threeScene) return;
    const atm = getAtmosphericParameters();

    if (threeSunLight) {
      threeSunLight.position.set(atm.sunPos.x, Math.max(10, atm.sunPos.y), atm.sunPos.z);
      if (atm.isDay) {
        threeSunLight.color.setHex(0xfff7e6);
        threeSunLight.intensity = 1.35;
      } else if (atm.isGolden) {
        threeSunLight.color.setHex(0xff7733);
        threeSunLight.intensity = 1.45;
      } else if (atm.isTwilight) {
        threeSunLight.color.setHex(0x00e5ff);
        threeSunLight.intensity = 0.95;
      } else if (atm.isRain) {
        threeSunLight.color.setHex(0x4facfe);
        threeSunLight.intensity = 0.70;
      } else {
        threeSunLight.color.setHex(0x224488);
        threeSunLight.intensity = 0.35;
      }
    }

    if (sunLightMesh) {
      sunLightMesh.position.set(atm.sunPos.x, atm.sunPos.y, atm.sunPos.z);
      sunLightMesh.visible = atm.sunPos.y > -10;
    }

    if (moonMesh) {
      moonMesh.position.set(atm.moonPos.x, Math.max(20, atm.moonPos.y), atm.moonPos.z);
      moonMesh.visible = atm.moonPos.y > 0 || !atm.isDay;
    }

    if (threeFillLight) {
      if (atm.isDay) {
        threeFillLight.color.setHex(0x90caf9);
        threeFillLight.intensity = 0.65;
      } else if (atm.isGolden) {
        threeFillLight.color.setHex(0x9c27b0);
        threeFillLight.intensity = 0.85;
      } else {
        threeFillLight.color.setHex(0xa855f7);
        threeFillLight.intensity = 0.75;
      }
    }

    if (threeAmbientLight) {
      threeAmbientLight.intensity = atm.isDay ? 0.95 : atm.isGolden ? 0.80 : 0.65;
    }

    if (starPointsMesh) {
      starPointsMesh.visible = !atm.isDay && !atm.isRain;
    }

    if (rainParticlesMesh) {
      rainParticlesMesh.visible = atm.isRain;
    }
  }

  // Update MapLibre sky & lighting for Daylight/Satellite modes
  function syncMapLibreAtmosphere() {
    if (!realMap3DInstance) return;
    const atm = getAtmosphericParameters();
    try {
      let lightColor = '#ffffff';
      let lightIntensity = 0.85;
      if (atm.isGolden) { lightColor = '#ffaa55'; lightIntensity = 1.0; }
      else if (atm.isTwilight) { lightColor = '#00e5ff'; lightIntensity = 0.75; }
      else if (atm.isNight) { lightColor = '#4466aa'; lightIntensity = 0.45; }
      else if (atm.isRain) { lightColor = '#6688aa'; lightIntensity = 0.60; }

      realMap3DInstance.setLight({
        anchor: 'viewport',
        color: lightColor,
        intensity: lightIntensity,
        position: [1.15, 210, Math.max(10, atm.sunElevation * 60)]
      });
    } catch(e) {}
  }

  // ============================================================
  // ALTERNATE REALITY "MASQUERADE" CATALOG & PROCEDURAL GENERATOR
  // Maps real world buildings/streets to TwoWords lore & in-game names
  // ============================================================
  const REAL_WORLD_MASKS = {
    // Exact Oakland Landmarks
    'Oakland City Hall': {
      maskName: 'The Citadel of Accord',
      category: 'GOVERNMENT / ARCHIVE',
      lore: 'Seat of the City Concordat. Central terminal where high-level civic algorithms and territory accords are ratified.',
      badgeColor: '#00e5ff',
      icon: '🏛️',
      perks: ['+50 Ambition XP', 'Council Key Access', 'Territory Beacon']
    },
    '1 Frank H. Ogawa Plaza': {
      maskName: 'The Nexus Plaza',
      category: 'SOCIAL CONCOURSE',
      lore: 'The open-air agora of TwoWords. Nomads congregate here to barter ambition words and link companion networks.',
      badgeColor: '#00ff99',
      icon: '⛲',
      perks: ['+25 Exploration XP', 'Word Market', 'Regen Zone']
    },
    '300 Frank H. Ogawa Plaza': {
      maskName: 'Aero-Transit Command',
      category: 'MOBILITY HUB',
      lore: 'Coordinates high-altitude drone transit, autonomous shuttles, and underground metro networks.',
      badgeColor: '#ff007f',
      icon: '🚊',
      perks: ['Transit Link', '+30 Speed XP']
    },
    '1001 Broadway': {
      maskName: 'The Lumina Megatower',
      category: 'HIGH-RISE SANCTUARY',
      lore: 'Towering 83-meter prismatic haven for travelers, digital nomads, and visiting guild ambassadors.',
      badgeColor: '#a855f7',
      icon: '🏨',
      perks: ['Rest & Recharge', '+40 Mind XP']
    },
    '1314 Franklin Street': {
      maskName: 'Apex Habitat Spire',
      category: 'MEGABLOCK',
      lore: 'A 40-story residential arcology buzzing with creative squads and cyberneticians.',
      badgeColor: '#3b82f6',
      icon: '🏢',
      perks: ['Squad Matching', '+20 Social XP']
    },
    'Fox Theater': {
      maskName: 'The Neo-Baroque Oracle',
      category: 'CULTURAL MATRIX',
      lore: 'Historic sound sanctuary echoing with holographic performances and rhythmic energy conduits.',
      badgeColor: '#ffd700',
      icon: '🎭',
      perks: ['Aura Boost', '+60 Creativity XP']
    },
    'Paramount Theatre': {
      maskName: 'The Golden Art-Deco Bastion',
      category: 'HERITAGE NEXUS',
      lore: 'Immense golden sanctuary preserving centuries of pre-singularity acoustic art and architectural elegance.',
      badgeColor: '#ffaa00',
      icon: '✨',
      perks: ['Art Inspiration', '+50 XP']
    }
  };

  // Procedural mask resolver for any real building across any city
  function getBuildingMask(b) {
    const realName = b.name || '';
    
    // 1. Direct landmark match
    for (const [k, v] of Object.entries(REAL_WORLD_MASKS)) {
      if (realName.toLowerCase().includes(k.toLowerCase())) {
        return {
          ...v,
          realName: realName || k,
          isExplicit: true
        };
      }
    }

    // 2. Derive algorithmic cyber mask based on OSM building type and ID seed
    const id = b.id || Math.round((b.lat + b.lon) * 10000);
    const type = (b.type || 'commercial').toLowerCase();
    const height = b.height || (b.levels ? b.levels * 3.6 : 24);

    const prefixes = ['Hyperion', 'Vertex', 'Synthetix', 'Aegis', 'Chronos', 'Aether', 'Omni', 'Vanguard', 'Prism', 'Kairo'];
    const p = prefixes[Math.abs(id) % prefixes.length];

    if (type.includes('hotel') || type.includes('hostel')) {
      return {
        maskName: p + ' Wayfarer Oasis',
        category: 'TRAVEL HAVEN',
        lore: 'A neon-sheltered sanctuary where travelers synchronize journeys and replenish vitality.',
        badgeColor: '#00e5ff',
        icon: '🛏️',
        perks: ['Rest Bonus', '+20 Vitality'],
        realName
      };
    } else if (type.includes('theatre') || type.includes('cinema') || type.includes('arts')) {
      return {
        maskName: p + ' Holo-Sphere',
        category: 'CREATIVE AMPLIFIER',
        lore: 'Resonant acoustic laboratory projecting cinematic illusions and ambition broadcasts.',
        badgeColor: '#ffd700',
        icon: '🎭',
        perks: ['Creativity Surge', '+40 XP'],
        realName
      };
    } else if (type.includes('retail') || type.includes('shop') || type.includes('mall') || type.includes('supermarket')) {
      return {
        maskName: p + ' Exchange Bazaar',
        category: 'CYBER OUTPOST',
        lore: 'A bustling multi-tier concourse trading modular tech, energy tonics, and rare word shards.',
        badgeColor: '#00ff99',
        icon: '🛍️',
        perks: ['Supply Drop', '+15 Credits'],
        realName
      };
    } else if (type.includes('cafe') || type.includes('restaurant') || type.includes('bar')) {
      return {
        maskName: p + ' Synapse Parlor',
        category: 'ENERGY RECHARGER',
        lore: 'Warm infusion bar dispensing neural tonics, roasted caffeine beans, and quiet creative tables.',
        badgeColor: '#ff7043',
        icon: '☕',
        perks: ['Stamina Recharge', '+15 XP'],
        realName
      };
    } else if (type.includes('apartments') || type.includes('residential')) {
      return {
        maskName: p + ' Arcology Unit ' + (id % 900 + 100),
        category: 'HABITAT CELL',
        lore: 'High-density vertical community housing creative developers and self-betterment seekers.',
        badgeColor: '#3b82f6',
        icon: '🏙️',
        perks: ['Neighbor Ping', '+10 XP'],
        realName
      };
    } else if (type.includes('public') || type.includes('civic') || type.includes('government')) {
      return {
        maskName: p + ' District Guildhall',
        category: 'CIVIC PROTOCOL',
        lore: 'Official administrative hub governing local zone protocols and infrastructure stability.',
        badgeColor: '#a855f7',
        icon: '🏛️',
        perks: ['Civic Access', '+30 XP'],
        realName
      };
    } else {
      // Tall office / commercial tower
      if (height > 50) {
        return {
          maskName: p + ' Megacorp Spire',
          category: 'CORPORATE TOWER',
          lore: 'Gleaming corporate monolithic tower reaching toward the sky with satellite uplink arrays.',
          badgeColor: '#ff007f',
          icon: '🏢',
          perks: ['Corporate Data Drop', '+35 Ambition XP'],
          realName
        };
      } else {
        return {
          maskName: p + ' Tech Bastion',
          category: 'INNOVATION HUB',
          lore: 'Mid-rise fabrication node housing algorithmic studios and independent hardware hackers.',
          badgeColor: '#00e5ff',
          icon: '⚡',
          perks: ['Data Synthesis', '+20 XP'],
          realName
        };
      }
    }
  }

  // Window grid with per-building color variant and glowing illuminated glass
  function createWindowGridTexture(variant = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Modern architectural spandrel & mullion frame background
    const facadeBases = ['#152030', '#1c222b', '#261e1a', '#181b2a', '#19242b'];
    ctx.fillStyle = facadeBases[variant % facadeBases.length];
    ctx.fillRect(0, 0, 512, 512);

    const rows = 16, cols = 10;
    const cellW = 512 / cols, cellH = 512 / rows;
    const winW = cellW * 0.72, winH = cellH * 0.68;
    const padX = (cellW - winW) / 2, padY = (cellH - winH) / 2;

    const warmLight  = ['#ffe599', '#ffcc00', '#fff2cc', '#ffb74d'];
    const cyberLight = ['#00e5ff', '#80deea', '#00f0ff', '#4fc3f7'];
    const techPurple = ['#d1c4e9', '#b388ff', '#ea80fc', '#ce93d8'];
    const darkGlass  = ['#0e1520', '#121b28', '#0b111a', '#101620'];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cellW + padX;
        const y = r * cellH + padY;
        const seed = (r * 19 + c * 23 + variant * 7) % 24;

        let col, isLit = false;
        if (seed >= 16) {
          col = warmLight[seed % warmLight.length];
          isLit = true;
        } else if (seed >= 11) {
          col = cyberLight[seed % cyberLight.length];
          isLit = true;
        } else if (seed >= 9) {
          col = techPurple[seed % techPurple.length];
          isLit = true;
        } else {
          col = darkGlass[seed % darkGlass.length];
        }

        // Window Glass with Emissive Warmth
        ctx.fillStyle = col;
        if (isLit) {
          ctx.shadowColor = col;
          ctx.shadowBlur = 8;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fillRect(x, y, winW, winH);

        // Internal mullion divider
        if (winW > 18) {
          ctx.strokeStyle = 'rgba(10, 16, 26, 0.55)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + winW / 2, y);
          ctx.lineTo(x + winW / 2, y + winH);
          ctx.stroke();
        }
      }
    }
    ctx.shadowBlur = 0;

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 8);
    return tex;
  }

  // Grass ground texture (green, varied)
  function createGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1a3a0a';
    ctx.fillRect(0, 0, 256, 256);
    // Random grass tufts
    for (let i = 0; i < 800; i++) {
      const x = Math.random() * 256, y = Math.random() * 256;
      const hue = 90 + Math.random() * 40;
      const light = 15 + Math.random() * 20;
      ctx.fillStyle = 'hsl(' + hue + ',60%,' + light + '%)';
      ctx.beginPath();
      ctx.ellipse(x, y, 1.5 + Math.random() * 2, 4 + Math.random() * 5, (Math.random() - 0.5) * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 12);
    return tex;
  }

  // Concrete/asphalt sidewalk texture
  function createSidewalkTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2a2e36';
    ctx.fillRect(0, 0, 128, 128);
    // Tile cracks
    ctx.strokeStyle = '#1a1e26';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * 32, 0); ctx.lineTo(i * 32, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * 32); ctx.lineTo(128, i * 32); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 60);
    return tex;
  }

  // 3D Holographic Billboard Sprite for Landmark Names & POIs
  function createBillboardSprite(text, subtext, color = '#00e5ff', icon = '🏢') {
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');

    // Rounded Glass Card
    roundRect(ctx, 4, 4, 352, 88, 18);
    ctx.fillStyle = 'rgba(8, 14, 28, 0.94)';
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Icon Circle
    ctx.beginPath();
    ctx.arc(42, 48, 26, 0, Math.PI * 2);
    ctx.fillStyle = color + '33';
    ctx.fill();
    ctx.font = '26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, 42, 48);

    // Text Labels
    ctx.textAlign = 'left';
    ctx.font = '900 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#ffffff';
    // Truncate if long
    let displayText = text;
    if (displayText.length > 22) displayText = displayText.substring(0, 20) + '...';
    ctx.fillText(displayText, 80, 38);

    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(subtext, 80, 64);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(18, 4.8, 1);
    return sprite;
  }

  // Initialize Three.js AR Scene with Real Atmosphere, Sun, Moon & Weather
  function initThreeAR() {
    if (isThreeInitialized) return;
    const canvas = document.getElementById('three-ar-canvas');
    if (!canvas) return;

    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;

    threeScene = new THREE.Scene();
    threeScene.fog = new THREE.FogExp2(0x101a2d, 0.00075);

    // 1. Dynamic Atmospheric Sky Dome (Twinkle stars, real clouds, time-based horizon)
    const skyTex = createAtmosphericSkyTexture();
    const skyGeo = new THREE.SphereGeometry(950, 32, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false
    });
    skyDomeMesh = new THREE.Mesh(skyGeo, skyMat);
    threeScene.add(skyDomeMesh);

    // 2. Realistic Sun Mesh & Solar Corona
    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 128; sunCanvas.height = 128;
    const sCtx = sunCanvas.getContext('2d');
    const sGrad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
    sGrad.addColorStop(0, '#ffffff');
    sGrad.addColorStop(0.2, '#fff7c2');
    sGrad.addColorStop(0.5, '#ffa726');
    sGrad.addColorStop(1, 'rgba(255, 167, 38, 0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 128, 128);
    const sunTex = new THREE.CanvasTexture(sunCanvas);
    const sunMat = new THREE.SpriteMaterial({ map: sunTex, blending: THREE.AdditiveBlending, transparent: true });
    sunLightMesh = new THREE.Sprite(sunMat);
    sunLightMesh.scale.set(55, 55, 1);
    threeScene.add(sunLightMesh);

    // 3. Realistic Moon Mesh & Silver Glow
    const moonCanvas = document.createElement('canvas');
    moonCanvas.width = 128; moonCanvas.height = 128;
    const mCtx = moonCanvas.getContext('2d');
    const mGrad = mCtx.createRadialGradient(64, 64, 6, 64, 64, 55);
    mGrad.addColorStop(0, '#ffffff');
    mGrad.addColorStop(0.35, '#dbeafe');
    mGrad.addColorStop(0.7, '#60a5fa');
    mGrad.addColorStop(1, 'rgba(96, 165, 250, 0)');
    mCtx.fillStyle = mGrad;
    mCtx.fillRect(0, 0, 128, 128);
    const moonTex = new THREE.CanvasTexture(moonCanvas);
    const moonMat = new THREE.SpriteMaterial({ map: moonTex, blending: THREE.AdditiveBlending, transparent: true });
    moonMesh = new THREE.Sprite(moonMat);
    moonMesh.scale.set(38, 38, 1);
    threeScene.add(moonMesh);

    // 4. Night & Twilight Constellation Stars
    const starGeo = new THREE.BufferGeometry();
    const starVerts = [];
    for (let i = 0; i < 1500; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45; // upper hemisphere
      starVerts.push(
        Math.sin(phi) * Math.cos(theta) * 750,
        Math.cos(phi) * 750,
        Math.sin(phi) * Math.sin(theta) * 750
      );
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.1, transparent: true, opacity: 0.85 });
    starPointsMesh = new THREE.Points(starGeo, starMat);
    threeScene.add(starPointsMesh);

    // 5. Dynamic Cyber Rain System
    const rainGeo = new THREE.BufferGeometry();
    const rainVerts = [];
    for (let i = 0; i < 1800; i++) {
      rainVerts.push(
        (Math.random() - 0.5) * 400,
        Math.random() * 120,
        (Math.random() - 0.5) * 400
      );
    }
    rainGeo.setAttribute('position', new THREE.Float32BufferAttribute(rainVerts, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0x00e5ff,
      size: 0.8,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending
    });
    rainParticlesMesh = new THREE.Points(rainGeo, rainMat);
    rainParticlesMesh.visible = false;
    threeScene.add(rainParticlesMesh);

    // Camera setup
    threeCamera = new THREE.PerspectiveCamera(65, width / height, 0.2, 1600);
    const pPos = gpsToWorld(playerLat, playerLon);
    threeCamera.position.set(pPos.x, 1.6, pPos.z);
    threeCamera.rotation.order = 'YXZ';

    threeRenderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    threeRenderer.setSize(width, height);
    threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    threeRaycaster = new THREE.Raycaster();
    threeMouse = new THREE.Vector2();

    // Atmospheric dynamic lighting
    threeAmbientLight = new THREE.AmbientLight(0xffffff, 0.85);
    threeScene.add(threeAmbientLight);

    threeSunLight = new THREE.DirectionalLight(0x00e5ff, 1.2);
    threeSunLight.position.set(60, 150, 80);
    threeScene.add(threeSunLight);

    threeFillLight = new THREE.DirectionalLight(0xa855f7, 0.7);
    threeFillLight.position.set(-80, 100, -60);
    threeScene.add(threeFillLight);

    updateAtmosphericLighting();

    threeObjectsGroup = new THREE.Group();
    threeScene.add(threeObjectsGroup);

    // 1. Asphalt Ground Plane & Street Grid
    threeGroundGroup = new THREE.Group();
    build3DGroundSystem();
    threeObjectsGroup.add(threeGroundGroup);

    // 2. Real Geographic 3D Buildings with Cyber Masquerade
    threeBuildingsGroup = new THREE.Group();
    buildRealGeographicBuildings(activeBuildingsData);
    threeObjectsGroup.add(threeBuildingsGroup);

    // 3. Active Destination Beacon (Alex M. - PLAY GOLF)
    threeDestinationGroup = new THREE.Group();
    build3DDestinationBeacon();
    threeObjectsGroup.add(threeDestinationGroup);

    // 4. Real Oakland POI Pins
    threePoiPinsGroup = new THREE.Group();
    build3DPoiPins();
    threeObjectsGroup.add(threePoiPinsGroup);

    // 5. Dynamic Ground Runway Chevrons
    threeChevronsGroup = new THREE.Group();
    build3DRunwayChevrons();
    threeObjectsGroup.add(threeChevronsGroup);

    // Setup Canvas Click Listener for Building Raycasting
    setupBuildingRaycasting(canvas);

    // Fetch live updated buildings from backend / Overpass
    fetchLiveBuildings();

    isThreeInitialized = true;
  }

  // 1. Ground, Grass, Streets, Sidewalks & Street Furniture
  function build3DGroundSystem() {
    const grassTex = createGrassTexture();
    const sidewalkTex = createSidewalkTexture();
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x0d1018, roughness: 0.98, metalness: 0.05 });
    const swMat   = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.88, color: 0x1e2230 });
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xffdd00, transparent: true, opacity: 0.7 });
    const cwMat   = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });

    // Base ground plane (full city block, dark asphalt)
    const groundGeo = new THREE.PlaneGeometry(3200, 3200);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x080c12, roughness: 0.99, metalness: 0.0 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    threeGroundGroup.add(ground);

    // Subtle GPS-scale cyber grid
    const grid = new THREE.GridHelper(2200, 220, 0x00e5ff, 0x050a14);
    grid.position.y = 0.01;
    grid.material.opacity = 0.12;
    grid.material.transparent = true;
    threeGroundGroup.add(grid);

    // GPS-referenced Oakland streets
    const anchorLat = playerLat || 37.804456;
    const anchorLon = playerLon || -122.271356;
    const mLon = 111139 * Math.cos(anchorLat * Math.PI / 180);

    const northSouthStreets = [
      { lon: -122.2715, name: 'Broadway',       w: 22 },
      { lon: -122.2696, name: 'Telegraph',      w: 18 },
      { lon: -122.2684, name: 'Webster',        w: 16 },
      { lon: -122.2676, name: 'Harrison',       w: 15 },
      { lon: -122.2730, name: 'San Pablo',      w: 20 },
      { lon: -122.2745, name: 'Franklin',       w: 16 },
      { lon: -122.2760, name: 'Valdez',         w: 14 },
    ];
    northSouthStreets.forEach(({ lon, w }) => {
      const x = (lon - anchorLon) * mLon;
      const road = new THREE.Mesh(new THREE.PlaneGeometry(w, 2400), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(x, 0.02, 0);
      threeGroundGroup.add(road);
      [-w/2 - 4, w/2 + 4].forEach(ox => {
        const sw = new THREE.Mesh(new THREE.PlaneGeometry(5, 2400), swMat);
        sw.rotation.x = -Math.PI / 2;
        sw.position.set(x + ox, 0.025, 0);
        threeGroundGroup.add(sw);
      });
      if (w >= 20) {
        for (let z = -1100; z <= 1100; z += 18) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 8), dashMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.04, z);
          threeGroundGroup.add(dash);
        }
      }
    });

    const ewStreets = [
      { lat: 37.8010, name: '10th St',   w: 16 },
      { lat: 37.8019, name: '11th St',   w: 16 },
      { lat: 37.8028, name: '12th St',   w: 18 },
      { lat: 37.8037, name: '13th St',   w: 16 },
      { lat: 37.8046, name: '14th St',   w: 18 },
      { lat: 37.8055, name: '15th St',   w: 16 },
      { lat: 37.8064, name: '16th St',   w: 16 },
      { lat: 37.8073, name: '17th St',   w: 16 },
      { lat: 37.8083, name: '18th St',   w: 16 },
      { lat: 37.8092, name: '19th St',   w: 18 },
      { lat: 37.8001, name: '9th St',    w: 14 },
      { lat: 37.7992, name: '8th St',    w: 14 },
    ];
    ewStreets.forEach(({ lat, w }) => {
      const z = -(lat - anchorLat) * 111139;
      const road = new THREE.Mesh(new THREE.PlaneGeometry(2400, w), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.02, z);
      threeGroundGroup.add(road);
      [-w/2 - 3.5, w/2 + 3.5].forEach(oz => {
        const sw = new THREE.Mesh(new THREE.PlaneGeometry(2400, 4), swMat);
        sw.rotation.x = -Math.PI / 2;
        sw.position.set(0, 0.025, z + oz);
        threeGroundGroup.add(sw);
      });
      northSouthStreets.forEach(({ lon }) => {
        const ix = (lon - anchorLon) * mLon;
        for (let stripe = -7; stripe <= 7; stripe += 2.5) {
          const cw = new THREE.Mesh(new THREE.PlaneGeometry(0.85, w + 6), cwMat);
          cw.rotation.x = -Math.PI / 2;
          cw.position.set(ix + stripe, 0.045, z);
          threeGroundGroup.add(cw);
        }
      });
    });

    // Street Corner Lamp Posts
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 5.5, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a5568, metalness: 0.85, roughness: 0.2 });
    const headGeo = new THREE.BoxGeometry(0.35, 0.2, 0.8);
    const headMat = new THREE.MeshStandardMaterial({ color: 0x2d3748, metalness: 0.9, roughness: 0.1 });
    const glowGeo = new THREE.SphereGeometry(0.22, 6, 6);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff4cc });

    const avenueXs = northSouthStreets.map(s => (s.lon - anchorLon) * mLon);
    const streetZs = [37.8010, 37.8019, 37.8028, 37.8037, 37.8046, 37.8055, 37.8064, 37.8073, 37.8083].map(lat => -(lat - anchorLat) * 111139);

    avenueXs.forEach(ax => {
      streetZs.forEach(sz => {
        [[ax+13, sz-10], [ax-13, sz+10]].forEach(([lx, lz]) => {
          const pole = new THREE.Mesh(poleGeo, poleMat);
          pole.position.set(lx, 2.75, lz);
          threeGroundGroup.add(pole);
          const head = new THREE.Mesh(headGeo, headMat);
          head.position.set(lx, 5.7, lz);
          threeGroundGroup.add(head);
          const glow = new THREE.Mesh(glowGeo, glowMat);
          glow.position.copy(head.position);
          threeGroundGroup.add(glow);
        });
      });
    });
  }

  // 2. Real Geographic Buildings Construction with Cyber Masquerade
  function buildRealGeographicBuildings(data) {
    if (!threeBuildingsGroup) return;
    while (threeBuildingsGroup.children.length > 0) {
      const obj = threeBuildingsGroup.children[0];
      threeBuildingsGroup.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
    }

    const neonColors  = [0x00e5ff, 0x00ff99, 0xa855f7, 0x3b82f6, 0xff007f, 0xffd700];
    const facadePalette = [
      { color: 0x223652, metal: 0.75, rough: 0.25 }, // glass tower – azure
      { color: 0x3d281e, metal: 0.20, rough: 0.75 }, // brick/terracotta – warm
      { color: 0x2a3340, metal: 0.50, rough: 0.55 }, // architectural steel – grey
      { color: 0x19333d, metal: 0.70, rough: 0.30 }, // curtain wall – teal
      { color: 0x282038, metal: 0.65, rough: 0.35 }, // cyber obsidian – purple
      { color: 0x203045, metal: 0.85, rough: 0.20 }, // mirrored high-rise – blue
    ];

    data.forEach((b, idx) => {
      if (!b.lat || !b.lon) return;

      const mask = getBuildingMask(b);
      const bPos = gpsToWorld(b.lat, b.lon);
      const height = b.height || (b.levels ? b.levels * 3.6 : 24);
      const levels = b.levels || Math.max(1, Math.round(height / 3.5));
      const edgeColor = neonColors[idx % neonColors.length];
      const edgeOpacity = 0.55 + (idx % 3) * 0.15;

      const fIdx = height > 60 ? 0 : height > 35 ? 3 : height > 20 ? (idx % 2 === 0 ? 1 : 2) : 4;
      const { color: facadeColor, metal: buildingMetal, rough: buildingRough } = facadePalette[fIdx % facadePalette.length];
      const windowTex = createWindowGridTexture(fIdx);

      let bMesh = null;

      // Real polygon geometry footprint from OSM
      if (b.geometry && b.geometry.length >= 3) {
        try {
          const rawPts = b.geometry.slice();
          if (rawPts.length > 3 && rawPts[0].lat === rawPts[rawPts.length - 1].lat && rawPts[0].lon === rawPts[rawPts.length - 1].lon) {
            rawPts.pop();
          }

          const shape = new THREE.Shape();
          const p0 = gpsToWorld(rawPts[0].lat, rawPts[0].lon);
          shape.moveTo(p0.x - bPos.x, -(p0.z - bPos.z));
          for (let i = 1; i < rawPts.length; i++) {
            const pi = gpsToWorld(rawPts[i].lat, rawPts[i].lon);
            shape.lineTo(pi.x - bPos.x, -(pi.z - bPos.z));
          }
          shape.closePath();

          const extrudeSettings = { depth: height, bevelEnabled: false };
          const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
          geom.rotateX(-Math.PI / 2);
          const mat = new THREE.MeshStandardMaterial({
            map: windowTex,
            emissiveMap: windowTex,
            emissive: new THREE.Color(isCyberMasqueradeActive ? 0x00e5ff : 0xffffff),
            emissiveIntensity: isCyberMasqueradeActive ? 0.85 : 0.65,
            roughness: buildingRough,
            metalness: buildingMetal,
            color: facadeColor,
            side: THREE.DoubleSide
          });
          bMesh = new THREE.Mesh(geom, mat);
          bMesh.position.set(bPos.x, 0, bPos.z);

          // Glowing rooftop perimeter outline
          const roofPts = rawPts.map(pt => {
            const p = gpsToWorld(pt.lat, pt.lon);
            return new THREE.Vector3(p.x, height + 0.35, p.z);
          });
          const roofGeom = new THREE.BufferGeometry().setFromPoints(roofPts);
          const roofOutline = new THREE.LineLoop(roofGeom, new THREE.LineBasicMaterial({
            color: isCyberMasqueradeActive ? parseInt(mask.badgeColor.replace('#', '0x')) || edgeColor : edgeColor,
            transparent: true,
            opacity: 0.95
          }));
          threeBuildingsGroup.add(roofOutline);
        } catch(e) { 
          bMesh = null; 
        }
      }

      // Architectural box fallback
      if (!bMesh) {
        const w = 22 + Math.min(28, levels * 1.4);
        const d = 20 + Math.min(26, levels * 1.2);
        const boxGeo = new THREE.BoxGeometry(w, height, d);
        const mat = new THREE.MeshStandardMaterial({
          map: windowTex,
          emissiveMap: windowTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.70,
          roughness: 0.28,
          metalness: buildingMetal,
          color: facadeColor,
          side: THREE.DoubleSide
        });
        bMesh = new THREE.Mesh(boxGeo, mat);
        bMesh.position.set(bPos.x, height / 2, bPos.z);
      }

      // Attach data with both Real World and Masquerade Identity
      const displayName = isCyberMasqueradeActive ? mask.maskName : (b.name || ('Building #' + b.id));
      bMesh.userData = {
        name: displayName,
        realName: b.name || ('Real GPS Landmark #' + b.id),
        maskName: mask.maskName,
        category: mask.category,
        lore: mask.lore,
        perks: mask.perks,
        badgeColor: mask.badgeColor,
        icon: mask.icon,
        type: b.type || 'Commercial',
        height: height,
        levels: levels,
        lat: b.lat,
        lon: b.lon
      };
      threeBuildingsGroup.add(bMesh);

      // Glowing edge wireframe
      const edges = new THREE.EdgesGeometry(bMesh.geometry);
      const wire = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({
          color: isCyberMasqueradeActive ? parseInt(mask.badgeColor.replace('#', '0x')) || edgeColor : edgeColor,
          transparent: true,
          opacity: edgeOpacity
        })
      );
      wire.position.copy(bMesh.position);
      wire.rotation.copy(bMesh.rotation);
      wire.userData = bMesh.userData;
      threeBuildingsGroup.add(wire);

      // Rooftop Aviation beacon
      if (height > 20) {
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xff2244 })
        );
        beacon.position.set(bPos.x, height + 1.1, bPos.z);
        threeBuildingsGroup.add(beacon);
      }

      // Floating Holographic Tag over Key Landmarks
      const isProminent = (b.name && (height >= 38 || mask.isExplicit || b.type === 'theatre' || b.name.includes('Plaza') || b.name.includes('Broadway') || idx % 7 === 0));
      if (isProminent) {
        const tagTitle = isCyberMasqueradeActive ? mask.maskName : (b.name || 'Landmark');
        const tagSub = isCyberMasqueradeActive ? (mask.category + ' · ' + Math.round(height) + 'm') : (Math.round(height) + 'm · ' + (b.type || 'Structure'));
        const tag = createBillboardSprite(
          tagTitle,
          tagSub,
          mask.badgeColor || '#00e5ff',
          mask.icon || '🏢'
        );
        tag.position.set(bPos.x, height + 11, bPos.z);
        threeBuildingsGroup.add(tag);
      }

      // Spire on tall towers
      if (height >= 45) {
        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.18, height * 0.22, 5),
          new THREE.MeshStandardMaterial({ color: 0x8899bb, metalness: 0.9, roughness: 0.15 })
        );
        spire.position.set(bPos.x, height + height * 0.11, bPos.z);
        threeBuildingsGroup.add(spire);
      }
    });
  }

  `;

html = html.substring(0, startIdx) + replacementCode + html.substring(endIdx);

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Stage 2 (3D Sky, Atmosphere, Sun, Moon & Masquerade) successfully applied! New length:', html.length);
