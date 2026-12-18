import { GameEngine } from './engine/gameEngine';
import { loadLocalSave, saveLocalState, type UpgradeId } from './services/localSave';
import { FleetSocketClient, pirateApi } from './services/pirateApi';
import { mountAnimeHud, type AnimeHudController } from './ui/animeHud';
import { mountPlayerSetup } from './ui/playerSetup';
import { mountSocialPanel, type SocialPanelController } from './ui/socialPanel';
import { TwoWordsQuestHud } from './ui/twoWordsQuestHud';

const appRoot = document.getElementById('app') || document.body;
const hudBar = document.getElementById('hud-bar');

let activeEngine: GameEngine | null = null;
let activeHud: AnimeHudController | null = null;
let activeSocial: SocialPanelController | null = null;
let activeQuestHud: TwoWordsQuestHud | null = null;
let fleetSocket: FleetSocketClient | null = null;
let syncTimer: number | null = null;

mountPlayerSetup(appRoot, (profile) => {
  const saved = loadLocalSave();
  const ownedUpgrades: UpgradeId[] = saved?.upgrades ?? [];
  if (saved && saved.doubloons > profile.doubloons) {
    profile.doubloons = saved.doubloons;
  }

  const twoWords = (profile as typeof profile & { twoWords?: string }).twoWords ?? 'crimson tide';
  if (hudBar) hudBar.style.display = 'none';
  activeHud?.destroy();
  activeHud = mountAnimeHud(
    appRoot,
    profile,
    () => {
      const mode = activeEngine?.cycleViewMode();
      if (mode) activeHud?.setViewMode?.(mode);
    },
    (mode) => {
      const next = activeEngine?.setViewMode(mode);
      if (next) activeHud?.setViewMode?.(next);
    },
    () => {
      const mode = activeEngine?.toggleDisembark();
      if (mode) activeHud?.setDisembarkMode?.(mode);
    }
  );
  activeHud.updateStatus(`🌍 "${twoWords}" — Eyes up, explore IRL!`);

  activeQuestHud?.dispose();
  activeQuestHud = new TwoWordsQuestHud(
    appRoot,
    (wordA, wordB) => {
      activeHud?.updateStatus(`🧭 Compass tuned to "${wordA} ${wordB}"`);
      activeEngine?.spawnPlayerPopup(`🧭 ${wordA} + ${wordB}`, '#7dd3fc');
      activeEngine?.spawnBeacon(
        profile.geoCoordinates.latitude + 0.0008,
        profile.geoCoordinates.longitude + 0.0008,
        `🧭 ${wordA} + ${wordB}`,
        'twowords_active_quest'
      );
    },
    (quest) => {
      profile.doubloons += 25;
      activeHud?.updateDoubloons(profile.doubloons);
      activeHud?.updateStatus(`🏆 Quest Claimed: "${quest.title}" (+25 Doubloons)`);
      activeEngine?.spawnPlayerPopup('🏆 +25 Doubloons!', '#fde047');
      saveLocalState({ doubloons: profile.doubloons, upgrades: ownedUpgrades });
    }
  );

  activeSocial?.destroy();
  activeSocial = mountSocialPanel(appRoot, profile, {
    onSendChat: (text) => fleetSocket?.sendChat(text),
    onSendEmote: (emote) => {
      fleetSocket?.sendEmote(emote);
      activeHud?.updateStatus(`📣 ${profile.displayName}: ${emote}`);
    },
    onDropBeacon: () => {
      const { latitude, longitude } = profile.geoCoordinates;
      const label = `${profile.displayName}'s Beacon`;
      activeEngine?.spawnBeacon(latitude, longitude, label);
      fleetSocket?.sendBeacon(latitude, longitude, label);
      activeHud?.updateStatus(`📍 Shared Treasure Beacon dropped!`);
    },
    onSendCrewInvite: () => {
      fleetSocket?.sendCrewInvite(`${profile.displayName}'s Crew`);
      activeHud?.updateStatus(`🤝 Crew Invite broadcast to fleet!`);
    },
    onCaptureTerritory: () => {
      const res = activeEngine?.captureNearestTerritory(profile.faction);
      if (!res) {
        activeSocial?.appendSystemNotice('⚓ Sail within 26m of a Harbor or Beacon to capture!');
        activeHud?.updateStatus('⚓ No territory in range (26m)');
        return;
      }
      fleetSocket?.sendTerritoryCapture(res.nodeId, res.nodeName, profile.faction, res.progress);
      const msg = res.captured
        ? `🏴‍☠️ ${res.nodeName} CAPTURED for ${profile.faction}!`
        : `⚔️ Capturing ${res.nodeName} (${res.progress}%)`;
      activeSocial?.appendSystemNotice(msg);
      activeSocial?.recordCapture();
      activeHud?.updateStatus(msg);
    },
    onSendWhisper: (targetName, text) => {
      fleetSocket?.sendWhisper(targetName, text);
    },
    onSendDuel: (targetName) => {
      fleetSocket?.sendDuelChallenge(targetName);
      activeHud?.updateStatus(`⚔️ Duel challenge sent to ${targetName}!`);
    },
    onSendRaidDamage: (bossName, damage) => {
      fleetSocket?.sendRaidDamage(bossName, damage);
    },
    onBountyReward: (rewardDoubloons, questName) => {
      profile.doubloons += rewardDoubloons;
      saveLocalState({ doubloons: profile.doubloons, upgrades: ownedUpgrades });
      activeHud?.updateDoubloons(profile.doubloons);
      activeHud?.updateStatus(`📜 ${questName} (+${rewardDoubloons} Doubloons)`);
    },
    onPurchaseUpgrade: (upgradeId, cost, label) => {
      profile.doubloons = Math.max(0, profile.doubloons - cost);
      if (!ownedUpgrades.includes(upgradeId)) ownedUpgrades.push(upgradeId);
      saveLocalState({ doubloons: profile.doubloons, upgrades: ownedUpgrades });
      activeHud?.updateDoubloons(profile.doubloons);
      activeEngine?.applyUpgrade(upgradeId);
      activeHud?.updateStatus(`🛒 Equipped ${label}!`);
    },
  });

  const unlockedPartners = new Set<string>();

  activeEngine = new GameEngine(appRoot, profile, {
    onDoubloonsChanged: (doubloons, collected) => {
      saveLocalState({ doubloons, upgrades: ownedUpgrades });
      activeHud?.updateDoubloons(doubloons, collected);
      activeSocial?.recordLoot();
      if (collected) {
        if (collected.metadata?.partner && !unlockedPartners.has(collected.id)) {
          unlockedPartners.add(collected.id);
          const alertMsg = `🏆 ACHIEVEMENT UNLOCKED! ${collected.name} (+${collected.valueDoubloons}🪙 Gift)`;
          activeHud?.updateStatus(alertMsg);
          activeSocial?.appendSystemNotice(alertMsg);
        }
        pirateApi.reportLoot(profile.id, collected.id, collected.valueDoubloons).catch(() => {
          // Offline / local-only mode
        });
      }
    },
    onStatusChanged: (statusText) => {
      activeHud?.updateStatus(statusText);
    },
    onViewModeChanged: (mode) => {
      activeHud?.setViewMode?.(mode);
    },
    onDisembarkChanged: (mode) => {
      activeHud?.setDisembarkMode?.(mode);
    }
  });
  activeEngine.start();
  ownedUpgrades.forEach((u) => activeEngine?.applyUpgrade(u));

  pirateApi
    .getBuildings()
    .then((res) => {
      res.buildings?.slice(0, 40).forEach((b) => activeEngine?.upsertBuilding(b));
    })
    .catch(() => {
      // Offline / local-only mode
    });

  const initialPayload = {
    playerId: profile.id,
    name: profile.displayName,
    lat: profile.geoCoordinates.latitude,
    lng: profile.geoCoordinates.longitude,
    altitude: profile.geoCoordinates.altitudeMeters ?? 0,
    heading: 0,
    ship: profile.avatarModelType,
    faction: profile.faction,
    platform: 'web',
  };

  fleetSocket?.disconnect();
  fleetSocket = new FleetSocketClient();
  fleetSocket.connect(initialPayload, {
    onRoster: (peers) => peers.forEach((p) => activeEngine?.upsertPeer(p)),
    onPeerJoined: (peer) => activeEngine?.upsertPeer(peer),
    onPeerMoved: (playerId, lat, lng, heading) =>
      activeEngine?.upsertPeer({ id: playerId, name: playerId, lat, lng, heading }),
    onPeerLeft: (playerId) => activeEngine?.removePeer(playerId),
    onChat: (msg) => activeSocial?.appendChat(msg),
    onEmote: (evt) => {
      activeSocial?.appendSystemNotice(`${evt.name} signaled ${evt.emote}`);
      activeHud?.updateStatus(`📣 ${evt.name}: ${evt.emote}`);
    },
    onBeacon: (evt) => {
      activeEngine?.spawnBeacon(evt.lat, evt.lng, evt.label, evt.id);
      activeSocial?.appendSystemNotice(`📍 ${evt.name} dropped a Treasure Beacon!`);
      activeHud?.updateStatus(`📍 ${evt.name} dropped a Treasure Beacon!`);
    },
    onCrewInvite: (evt) => {
      activeSocial?.appendSystemNotice(`🤝 ${evt.fromName} invited you to join ${evt.crewName}!`);
      activeHud?.updateStatus(`🤝 Crew Invite from ${evt.fromName}`);
    },
    onTerritoryCapture: (evt) => {
      activeSocial?.appendSystemNotice(`⚔️ ${evt.playerName} (${evt.faction}) ${evt.progress >= 100 ? 'CAPTURED' : `contested (${evt.progress}%)`} ${evt.nodeName}!`);
    },
    onWhisper: (evt) => {
      activeSocial?.appendSystemNotice(`🤫 [Whisper from ${evt.fromName}]: ${evt.text}`);
    },
    onDuelChallenge: (evt) => {
      activeSocial?.appendSystemNotice(`⚔️ ${evt.fromName} challenged you to a Duel!`);
      activeHud?.updateStatus(`⚔️ Duel Challenge from ${evt.fromName}!`);
    },
    onRaidDamage: (evt) => {
      activeSocial?.applyRaidDamage(evt.damage, evt.playerName);
    },
  });

  if (syncTimer !== null) window.clearInterval(syncTimer);
  syncTimer = window.setInterval(() => {
    const lat = profile.geoCoordinates.latitude;
    const lng = profile.geoCoordinates.longitude;
    fleetSocket?.sendPosition(lat, lng, 0);
    pirateApi
      .syncFleet({
        playerId: profile.id,
        name: profile.displayName,
        lat,
        lng,
        altitude: profile.geoCoordinates.altitudeMeters ?? 0,
        heading: 0,
        ship: profile.avatarModelType,
        faction: profile.faction,
        platform: 'web',
      })
      .then((res) => {
        res.peers?.forEach((p) => {
          if (p.id !== profile.id) activeEngine?.upsertPeer(p);
        });
      })
      .catch(() => {
        // Offline / local-only mode
      });
  }, 3000);
});
