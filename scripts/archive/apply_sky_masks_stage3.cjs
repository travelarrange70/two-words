const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
console.log('Current index.html length:', html.length);

// -------------------------------------------------------------
// REPLACEMENT FOR setupBuildingRaycasting & closeBldgCard & renderThreeARFrame
// -------------------------------------------------------------
const raycastStart = `function setupBuildingRaycasting(canvas) {`;
const raycastEnd = `// Dynamic Real-Time Building Streaming from Server / Overpass API`;

const rSIdx = html.indexOf(raycastStart);
const rEIdx = html.indexOf(raycastEnd);

if (rSIdx === -1 || rEIdx === -1) {
  console.error('Could not find raycast markers!', { rSIdx, rEIdx });
  process.exit(1);
}

const newRaycastCode = `function setupBuildingRaycasting(canvas) {
    const liveAr = document.getElementById('gmaps-live-ar') || canvas;
    if (!liveAr) return;

    liveAr.addEventListener('click', (e) => {
      // Don't raycast if user clicked UI buttons, modals, cards, chips or minimap
      if (e.target.closest('button') || e.target.closest('.ar-minimap-wrap') || 
          e.target.closest('#ar-bldg-card') || e.target.closest('#ar-sheet') || 
          e.target.closest('#gmaps-key-modal') || e.target.closest('.ar-mode-dropdown') ||
          e.target.closest('.ar-heading-chip') || e.target.closest('.ar-gps-pill') ||
          e.target.closest('.ar-weather-strip') || e.target.closest('.ar-mode-strip')) {
        return;
      }
      if (!threeBuildingsGroup || !threeCamera) return;

      threeMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      threeMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

      threeRaycaster.setFromCamera(threeMouse, threeCamera);
      const intersects = threeRaycaster.intersectObjects(threeBuildingsGroup.children);

      if (intersects.length > 0) {
        const hit = intersects.find(i => i.object.userData && i.object.userData.name);
        if (hit) {
          const u = hit.object.userData;
          const pPos = gpsToWorld(playerLat, playerLon);
          const bDist = Math.round(Math.hypot(hit.object.position.x - pPos.x, hit.object.position.z - pPos.z));

          selectedBuildingMesh = hit.object;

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
            if (isCyberMasqueradeActive) {
              title.innerHTML = \`\${u.icon || '🏢'} \${u.maskName || u.name}\`;
              desc.innerHTML = \`<span style="opacity:0.85; color:#a0aec0;">Real Location:</span> <strong>\${u.realName || u.name}</strong><br>Height: <strong>\${u.height}m</strong> (\${u.levels} floors) · Distance: <strong>\${bDist}m</strong>\`;
              
              if (maskBadge && maskCat) {
                maskBadge.style.display = 'inline-flex';
                maskCat.textContent = u.category || 'CYBER PROTOCOL';
                maskBadge.style.borderColor = u.badgeColor || '#ff007f';
                maskBadge.style.color = u.badgeColor || '#ff66cc';
              }
              if (loreEl) {
                loreEl.style.display = 'block';
                loreEl.textContent = \`"\${u.lore || 'An encrypted data node connected to the TwoWords alternate neural grid.'}"\`;
              }
              if (perksEl) {
                perksEl.style.display = 'flex';
                perksEl.innerHTML = (u.perks || ['+25 Exploration XP', 'Territory Ping']).map(p => 
                  \`<span class="bldg-card-perk-pill">\${p}</span>\`
                ).join('');
              }
              if (actionBtn && actionTxt) {
                actionBtn.style.display = 'flex';
                actionTxt.textContent = \`Claim \${u.maskName || 'Node'} Beacon (+25 XP)\`;
              }
            } else {
              title.innerHTML = \`🏢 \${u.realName || u.name}\`;
              desc.innerHTML = \`Height: <strong>\${u.height}m</strong> (\${u.levels} floors) · \${u.type}<br>Distance: <strong>\${bDist}m</strong> · \${u.lat.toFixed(5)}, \${u.lon.toFixed(5)}\`;
              if (maskBadge) maskBadge.style.display = 'none';
              if (loreEl) loreEl.style.display = 'none';
              if (perksEl) perksEl.style.display = 'none';
              if (actionBtn) actionBtn.style.display = 'none';
            }
            card.style.display = 'block';
          }

          // Visual Holographic Pulse on the selected building
          if (hit.object.material && hit.object.material.emissive) {
            const origEmissive = hit.object.material.emissive.getHex();
            hit.object.material.emissive.setHex(0x00e5ff);
            setTimeout(() => {
              if (hit.object && hit.object.material && hit.object.material.emissive) {
                hit.object.material.emissive.setHex(origEmissive);
              }
            }, 1200);
          }
        }
      } else {
        closeBldgCard();
      }
    });
  }

  function closeBldgCard() {
    const card = document.getElementById('ar-bldg-card');
    if (card) card.style.display = 'none';
    selectedBuildingMesh = null;
  }

  // Claim XP from selected landmark in TwoWords
  function checkInAtBuilding() {
    if (!selectedBuildingMesh || !selectedBuildingMesh.userData) return;
    const u = selectedBuildingMesh.userData;
    if (typeof showXPToast === 'function') {
      showXPToast(\`+25 XP: Synchronized with \${u.maskName || u.name}!\`);
    }
    if (typeof addXP === 'function') {
      addXP(25);
    }
    closeBldgCard();
  }

  `;

html = html.substring(0, rSIdx) + newRaycastCode + html.substring(rEIdx);
console.log('Replaced raycast and building card interaction code. Length:', html.length);

// -------------------------------------------------------------
// ENHANCE renderThreeARFrame TO ANIMATE SKY, SUN, MOON & WEATHER
// -------------------------------------------------------------
const renderStart = `function renderThreeARFrame(heading) {`;
const renderEnd = `// Update AR Telemetry HUD`;

const rnSIdx = html.indexOf(renderStart);
const rnEIdx = html.indexOf(renderEnd);

if (rnSIdx === -1 || rnEIdx === -1) {
  console.error('Could not find renderThreeARFrame markers!', { rnSIdx, rnEIdx });
  process.exit(1);
}

const newRenderCode = `function renderThreeARFrame(heading) {
    if (!isThreeInitialized) initThreeAR();
    if (!threeScene || !threeCamera || !threeRenderer) return;

    // 1. Synchronize 3D Camera Position with Player's Live GPS Coordinates
    const pPos = gpsToWorld(playerLat, playerLon);
    threeCamera.position.x = pPos.x;
    threeCamera.position.z = pPos.z;
    threeCamera.position.y = 1.6; // Human eye height

    // Keep sky dome centered on player
    if (skyDomeMesh) {
      skyDomeMesh.position.x = pPos.x;
      skyDomeMesh.position.z = pPos.z;
      skyDomeMesh.position.y = 0;
    }

    // 2. Camera Orientation (Yaw + Pitch)
    const headingRad = (heading * Math.PI) / 180;
    const pitchRad = (smoothedPitch * Math.PI) / 180;
    threeCamera.rotation.order = 'YXZ';
    threeCamera.rotation.y = -headingRad;
    threeCamera.rotation.x = pitchRad;

    // 3. Animate Rain particles if in rain mode
    if (rainParticlesMesh && rainParticlesMesh.visible) {
      const positions = rainParticlesMesh.geometry.attributes.position.array;
      for (let i = 1; i < positions.length; i += 3) {
        positions[i] -= 2.8;
        if (positions[i] < 0) {
          positions[i] = 110;
        }
      }
      rainParticlesMesh.position.x = pPos.x;
      rainParticlesMesh.position.z = pPos.z;
      rainParticlesMesh.geometry.attributes.position.needsUpdate = true;
    }

    // 4. Subtle rotation on stars for celestial realism
    if (starPointsMesh && starPointsMesh.visible) {
      starPointsMesh.rotation.y += 0.00015;
      starPointsMesh.position.x = pPos.x;
      starPointsMesh.position.z = pPos.z;
    }

    // 5. Animate Destination Beacon
    const dPos = gpsToWorld(destLat, destLon);
    if (destDiamondMesh) {
      destDiamondMesh.rotation.y += 0.025;
      destDiamondMesh.rotation.x += 0.012;
    }
    if (destPulseRingMesh) {
      const pTime = (Date.now() * 0.0018) % 1.0;
      const s = 1.0 + pTime * 2.5;
      destPulseRingMesh.scale.set(s, s, s);
      destPulseRingMesh.material.opacity = Math.max(0, 0.85 - pTime);
    }

    // 6. Update Ground Runway Chevrons
    update3DRunwayChevrons(pPos, dPos, Date.now());

    // 7. Render & Telemetry
    threeRenderer.render(threeScene, threeCamera);
    updateTelemetryHUD();
  }

  `;

html = html.substring(0, rnSIdx) + newRenderCode + html.substring(rnEIdx);
console.log('Replaced renderThreeARFrame. Length:', html.length);

// -------------------------------------------------------------
// EXPOSE WINDOW FUNCTIONS AT THE END OF THE SCRIPT
// -------------------------------------------------------------
const windowExportMarker = `if (typeof renderThreeARFrame !== 'undefined') window.renderThreeARFrame = renderThreeARFrame;`;
const windowExportsNew = `if (typeof renderThreeARFrame !== 'undefined') window.renderThreeARFrame = renderThreeARFrame;
if (typeof setWeatherSkyMode !== 'undefined') window.setWeatherSkyMode = setWeatherSkyMode;
if (typeof toggleCyberMasquerade !== 'undefined') window.toggleCyberMasquerade = toggleCyberMasquerade;
if (typeof checkInAtBuilding !== 'undefined') window.checkInAtBuilding = checkInAtBuilding;
if (typeof closeBldgCard !== 'undefined') window.closeBldgCard = closeBldgCard;`;

if (html.includes(windowExportMarker)) {
  html = html.replace(windowExportMarker, windowExportsNew);
  console.log('Added window exports for weather & masquerade functions.');
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Stage 3 (Raycast, Masquerade Interactions, Render Loop & Window Exports) successfully applied! New length:', html.length);
