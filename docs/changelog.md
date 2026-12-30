# Changelog

## [1.5.0 - 3D Anime Mode Parity, See-Through Submerged City, Islands & Permanent Tunnel] - 2026-12-17
- **See-Through Anime Water & Submerged City**: Fixed `THREE.ShaderMaterial` ignoring `.opacity` by adding `uOpacity` uniform in `src/engine/shaders/animeWater.ts` (`0.22` in chase/FPS, `0.12` in Sea Chart 3D). Made `src/engine/submergedWorld.ts` seabed and buildings opaque with glowing cyan trims, roof beacons, bright street lines, and a procedural submerged skyline fallback.
- **3D Anime HUD View Toggles & Disembark**: Replaced the view-mode `<select>` in `src/ui/animeHud.ts` with direct toggle buttons (`3D Chase`, `Sea Chart`, `First Person`, `2D Map`, `Street View`, `AR View`), added a `Disembark (G)` / `Board Ship (G)` button, and centered the bottom controls bar so it does not overlap `TwoWordsQuestHud`.
- **More Tokens, 3D Islands & Island Exploration View**: Expanded `src/engine/entityManager.ts` to 28 procedural items/tokens, 7 themed interactables (including Tetsuo/Kaneda/Kei spots), and 4 named 3D Islands with docks and floating nameplates. Disembarking near an island or entering a venue opens the upgraded Island Exploration Game View in `src/ui/locationScreenModal.ts`.
- **2D Map Pins & Permanent Tunnel**: Added live Island/Store/Token pins to `src/ui/viewModeLayers.ts` (`2dmap`) and created `Start-PermanentTunnel.ps1` for permanent Tailscale Serve/Funnel hosting on port `3001`.

## [1.4.2 - Audit Cleanup: MMORPG Engine, First Person AR, Pickups, FleetSync & Stripe Guards] - 2026-12-02
- **Fixed `js/mmoGameViewEngine.js`**: Cleaned interleaved duplicate IIFE/functions and resolved `SyntaxError` at line 58.
- **Fixed `index.html` AR & HUD Controls**: Corrected `#bottom-nav` toggle order in `toggleLiveARMode()`, added `firstperson` dropdown highlight + eye-level 3D AR overlay, preserved `▼` caret in `#ar-gmaps-badge-txt`, fixed `#ar-joystick-wrap` visibility override, fixed 3D pickup rotation and doubloon/heal/attack rewards, added `reapplyRadarMask()`, and synced MapLibre in `satellite` / `streetview` fallback.
- **Fixed `js/pirateFleetSync.js` & `server/pirateServer.js`**: Added Vite `5173 -> 3001` WebSocket routing, `#fleet-online-chip` click handler, and `503` Stripe null guards.

## [1.4.1 - AR View Modes, 3D Themes, Ship Camera & Street View Fixes] - 2026-12-02
- **Fixed AR Loading Spinners**: Added default `hidden` state to `#ar-scanning-overlay`, decoupled `triggerVPSCalibration()` from `requestOrientationPermission()`, removed duplicate `selectARMode()` race, and added a 6s `getUserMedia` timeout with clean 3D backdrop fallback when no camera is available.
- **Distinct 3D Map Themes (`applyThreeARTheme`)**: `Daylight 3D Map` now reveals MapLibre's bright daylight 3D buildings/streets; `Pirate Sea Chart` uses a warm parchment/nautical gold palette; `Tactical Night Radar` uses an emerald tactical scanner grid; `Cyber 3D City` retains the deep cyber-blue palette.
- **Pirate Ship & Follow Camera**: Fixed hull/sail/lantern/wake alignment (`-Z` bow), corrected ship yaw rotation (`headingRad`), scaled flagship to `0.75`, and pulled follow camera to `16.5m` / `y=9.5m` so the ship sits cleanly in the lower foreground.
- **Street View AR**: Enforced `StreetViewSource.OUTDOOR` in `checkAndActivateStreetView()` and skipped hidden Three.js frame renders.

## [1.4.0 - MMORPG GameView Mode & Visual Media Framework] - 2026-11-24
- **MMORPG GameView Architecture**: Complete overhaul of the HUD and gameplay hierarchy for mobile touch and PC hotbar controls following modern MMORPG visual archetypes.
- **Created `css/mmo-gameview.css`**: Master MMORPG design tokens, ornate gold-trimmed unit frames, health/mana liquid orbs, 4-skill action hotbar, center ultimate strike button, collapsible quest tracker, target lock-on frames, and zone transition banners.
- **Created `js/mmoGameViewEngine.js`**:
  - Full combat action engine (`Arcane Slash`, `Wind Dash`, `Tide Restoration`, `Lightning Ward`, `Abyssal Cataclysm`).
  - Active cooldown sweeps, mana depletion and natural regeneration.
  - Camera perspective switcher (3rd-Person Chase Cam, First-Person FPV Action, Tactical Isometric).
  - Diegetic state indicators (vignette flashes for damage, healing, and dash bursts).
  - World-space floating numbers (+EXP, damage, critical hits).
  - Target lock-on synchronized with 3D NPC raycasting (`Kaelen Voss`, `Lyra Chen`).
  - Raycasted loot pickup synchronization (`collectPickupItem`) with EXP popup triggers.
- **Living Lore Journal Modal (`📜 Chronicle of the Two Words`)**:
  - Added physical tome modal with tabs for Active Quests, District Lore, Faction Bounties, and Artifact Relics.
  - Added **"MMORPG Visual Showcase & Guides 🎬"** tab embedding curated video templates (Tekkan, GameMobile HDgraphic) illustrating manual action combat, anime aesthetic environments, cross-platform UI, and spatial HUD hierarchy.
- **Updated `index.html`**: Integrated MMORPG GameView containers, stylesheets, and engine hooks into the main navigation flow.
- **Normalized `package.json`**: Restored valid JSON configuration.
- **Updated Sync Documentation**: Fully documented project state in `GEMINI.md` and `CLAUDE.md` for seamless multi-agent continuity.

## [1.3.0 - Google ARCore Geospatial API & Visual Positioning System (VPS)] - 2026-09-05
- Added `GeospatialLiveViewManager.cs`: Google VPS localization engine matching camera frames against Street View for centimeter-accurate positioning.
- Added `Google3DTilesMapController.cs`: Streaming Google Photorealistic 3D Tiles via Map Tiles API and Cesium for Unity.
- Added `GeospatialStatusHUD.cs`: Live VPS accuracy HUD displaying centimeter tracking quality, heading accuracy, and visual confidence.
- Updated `Packages/manifest.json`: Integrated Google ARCore Extensions and Cesium for Unity scoped registries.
- Added `BackendNetworkManager.cs`: Real-time WebSocket and REST client syncing with Node.js backend.
- Added `GPSRouteRenderer.cs`: Glowing 3D navigation route line with flowing UV animation.
- Added `DynamicWorldLighting.cs`: Real-time day, golden-hour sunset, night, and cyberpunk lighting presets.
- Added `FloatingTextManager.cs`: 3D world-space floating text popups (+100 XP, Discovery).
- Added `AudioManager.cs`: Procedural audio synthesis (chimes, whooshes) and mobile haptic feedback.
- Added `LocationItemSpawner.cs` & `CollectibleItem`: Dynamic GPS loot and collectible spawner with proximity pickup.
- Added `RadarMinimapOverlay.cs`: GTA V / Pokémon GO circular radar HUD with player heading and real-time item blips.
- Added `PlaceSearchController.cs`: Global address search and city teleportation for instant testing anywhere on Earth.
- Upgraded `GameManager.cs`: Player XP progression, discovery tracking, and score events.
- Added `UnityAgentBridge.cs` & `unity_mcp_bridge.js`: Automated bridge linking Unity with Antigravity / Claude agents.
- Created `GeoCoordinateUtils.cs`: Math engine for WGS84 GPS, Web Mercator projection, Haversine distance, and Unity world space conversion.
- Upgraded `GPSLocationProvider.cs`: High precision GPS location provider, compass heading, accuracy filter, and built-in Editor simulator (WASD controls).
- Created `PlayerAvatarController.cs`: Smooth player avatar controller with position lerping, rotation smoothing, speed tracking, and animator hooks.
- Created `MapTileManager.cs`: 3D world map overlay streaming OpenStreetMap, Mapbox, or Google Maps tiles with procedural 3D building generation.
- Created `ThirdPersonMapCameraController.cs`: GTA V / Pokémon GO third-person chase camera with follow damping, pinch-to-zoom, and 360° orbit rotation.
- Created `ARWaypointMarker.cs`: 3D floating POI pins with dynamic distance calculation and billboarding for Live View mode.
- Created `ARLiveViewManager.cs`: Live View AR manager with camera orientation (gyroscope/compass), 3D ground direction arrows (chevrons), and destination waypoint tracking.
- Upgraded `ViewModeManager.cs`: View switcher managing active mode (Google Maps Live View vs Pokémon GO / GTA V), camera rigs, and UI canvases.
- Created `MapPOIController.cs`: Spawns interactive 3D POI pins across the GPS map and syncs navigation targets to Live View.
- Created `MapHUDController.cs`: Complete UI HUD controller for mode switching, GPS coordinates display, and dynamic rotating compass needle.
