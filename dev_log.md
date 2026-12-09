# Autonomous Dev Log
- [INIT] Created persistent memory files for local and cloud agents.

- [MODULARIZE] Extracted ship rendering (`src/engine/shipRenderer.ts`), combat VFX (`src/engine/combatVfx.ts`), and player/camera state machine (`src/engine/playerController.ts`) from `src/engine/gameEngine.ts`. Verified with `npm run check`.
- [SOCIAL] Added Fleet Social Panel (`src/ui/socialPanel.ts`) with live fleet chat, quick emotes/flares, unread badge, and leaderboard tab; extended `FleetSocketClient` (`src/services/pirateApi.ts`) and wired into `src/main.ts`. Verified with `npm run check`.
- [SOCIAL] Added Crew/Party invites and shared 3D Treasure Beacons (`EntityManager.upsertBeacon`, `GameEngine.spawnBeacon`, `FleetSocketClient.sendBeacon`/`sendCrewInvite`, and `socialPanel.ts` buttons). Verified with `npm run check`.
- [FACTION-WARS] Added Territory Capture (`EntityManager.captureNearestNode`, `GameEngine.captureNearestTerritory`), `FleetSocketClient.sendTerritoryCapture`/`onTerritoryCapture`, and **⚔️ Capture** button in `socialPanel.ts`. Verified with `npm run check`.
- [SOCIAL] Added Live Player Profile Popovers with Direct Whisper and Duel Challenges (`pirateApi.ts`, `socialPanel.ts`, `main.ts`). Verified with `npm run check`.
- [BOUNTIES-RAID] Added Daily Bounty Quests (Treasure Hunter, Territory Raider) and Fleet Co-op Raid Boss (Abyssal Kraken) in `socialPanel.ts`, `pirateApi.ts`, and `main.ts`. Verified with `npm run check`.
- [GAMEPLAY] Added Disembark / On-Foot Pirate Avatar mode (press `G` to step off the ship and walk/jump around, press `G` again to board). Implemented `createPlayerAvatar` (`shipRenderer.ts`), `PlayerController.toggleDisembark` (`playerController.ts`), and `G` keybinding (`gameEngine.ts`). Verified with `npm run check`.
- [SHOP] Added Ship Upgrades & Cosmetic Skins Shop (`🛒 Shop` tab in `socialPanel.ts`, `GameEngine.applyUpgrade`, `PlayerController` speed/cannon modifiers, wired in `main.ts`). Verified with `npm run check`.
- [AUDIO] Added zero-dependency Web Audio SFX (`src/engine/audioSfx.ts`) for Cannon, Wind Dash, Loot Chime, and Sea Shanty Ambient toggle (`M` key) in `gameEngine.ts`. Verified with `npm run check`.
- [ENVIRONMENT] Added Dynamic Day/Night Ocean Lighting Cycle (`gameEngine.ts`, press `T` to shift time-of-day/lighting). Verified with `npm run check`.
- [RADAR] Added Live Minimap Radar Overlay (`src/ui/minimapRadar.ts`, wired into `gameEngine.ts`) showing nearby peers, beacons/harbors, and loot within 100m. Verified with `npm run check`.
- [SAVE-LOAD] Added Offline-First Persistent Local Save/Load (`src/services/localSave.ts`, wired into `src/main.ts`) for doubloons and ship upgrades. Verified with `npm run check`.
- [UX] Added Keyboard Controls Legend Overlay (`src/ui/controlsLegend.ts`, toggled via `H` key in `gameEngine.ts`) following `CONSCIENCE.md` and `AGENTS.md` lock protocol. Verified with `npm run check`.
- [PARTNERS] Added TwoWords Partner Treasure caches (`☕ Starbucks Reserve Chest`, `🎯 Target Bullseye Cache`, `🛒 Costco Bulk Vault`) in `src/engine/entityManager.ts`. Verified with `npm run check`.
- [SOCIAL-FB] Added privacy-safe Facebook Share integration (`src/services/facebookBridge.ts` + `📘 FB` button in `socialPanel.ts`) without third-party tracking SDKs, per `CONSCIENCE.md`. Verified with `npm run check`.
- [PARTNERS] Added McDonald's Golden Arches Gift, elevated Starbucks Reserve Chest (`alt: 4m`), and Partner Venue Achievement Unlocked alerts in `entityManager.ts` and `main.ts`. Verified with `npm run check`.
- [ART] Created `JAPANESE_ANIME_ART.md` in project root defining cel-shaded 3D, ink outlines, original character roster, and continuous agent art pipeline.
