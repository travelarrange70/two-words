# 🧠 TwoWords — Project Memory

> **This is the shared brain for all AI agent sessions.**
> Every agent (Antigravity, Claude Code, Gemini CLI, Cursor, etc.) should read this file
> at the start of every session and update it before ending work.
>
> **Last updated**: 2026-11-12 by Antigravity (initial memory snapshot)
>
> **Snapshot warning:** the Current Status table and file inventory below are a 2026-11-12 view and are
> **stale in places** (root `index.html` is a 1 KB Vite entry, not a 10,500-line monolith; `src/` is the live
> 74-module frontend, not a stub; Unity runtime/Editor verification is blocked by the Cesium package error).
> For current state read `docs/STATE.md` and the 2026-12-30 session log at the bottom of this file.

---

## 📋 Current Status

| Aspect | Status | Details |
|--------|--------|---------|
| Root `index.html` | ✅ Production-ready | 10,500+ line monolithic client — GPS, 3D map, AR, pirate battles |
| `server/server.js` | ✅ Working | Express + HTTPS + WebSocket, ports 3000/3443 |
| `server/pirateServer.js` | ✅ Working | ESM server, port 3001, Stripe, leaderboard, fleet sync |
| `src/` Vite app | 🟡 Stub only | Basic two-word pair lookup with static data, not connected to servers |
| Unity AR project | ✅ Active & Compiling | ARCore Geospatial + Cesium 3D Tiles + WorldSpriteObjectManager |
| `WorldSpriteObjectManager.cs` | ✅ Complete | Dynamic 2D billboard sprites & 3D world objects (ships, chests, relics, mines, clinics) |
| TypeScript types | ✅ Complete | `types/gameEntities.ts` — full interfaces for all game entities |
| WebXR/Three.js engine | 🔴 Not started | Planned modular rewrite in `src/` using Vite + TypeScript |

---

## 🏗️ Architecture Decisions

### Decision Log

| # | Date | Decision | Rationale |
|---|------|----------|-----------|
| 1 | 2026-09 | Root `index.html` is a single monolithic file | Rapid prototyping, no build step needed for mobile testing |
| 2 | 2026-09 | Two separate servers (`server.js` CJS + `pirateServer.js` ESM) | `server.js` is the original full server; `pirateServer.js` added for Vite proxy + Stripe |
| 3 | 2026-09 | MapLibre GL for 3D maps (not Google Maps JS API) | Free, open-source, no API key needed for basic tiles |
| 4 | 2026-09 | VERA AI agent supports 5 providers | Flexibility — local proxy, xAI Grok, Google Gemini, OpenAI, built-in algorithmic fallback |
| 5 | 2026-11 | Vite + TypeScript rewrite planned in `src/` | Modularize the monolith — types already defined in `types/gameEntities.ts` |
| 6 | 2026-11 | Shared project memory system (`PROJECT_MEMORY.md`) | Cross-session, cross-agent continuity |

### Key Technical Facts

- **Default GPS origin**: Oakland, CA — `37.804456, -122.271356`
- **GPS → 3D conversion**: Flat-earth approximation (1° lat ≈ 111,320m, 1° lng ≈ 111,320m × cos(lat))
- **Three.js coordinate system**: X = East, Y = Up, Z = South (right-handed, Y-up)
- **Render radius**: 100m for entity spawning, 500m for map POIs
- **Entity states**: `active`, `cooldown`, `interacted`, `despawned`
- **Player factions**: `black_flag_corsairs`, `kraken_syndicate`, `royal_armada`, `neutral`
- **Pirate ship types**: `corsair_frigate`, `kraken_brigantine`, `royal_galleon`, `skiff_scout`

---

## 🗂️ File Inventory (Key Files Only)

### Frontend
| File | Purpose | State |
|------|---------|-------|
| `index.html` | Production monolithic client | ✅ Active |
| `MASTER_index.html` | Master template backup | ✅ Reference |
| `manifest.json` | PWA manifest | ✅ Active |
| `sw.js` | Service worker for offline caching | ✅ Active |
| `css/pirate.css` | Pirate HUD & battle UI styles | ✅ Active |
| `src/index.html` | Vite dev entry point | 🟡 Stub |
| `src/main.js` | Vite dev main script | 🟡 Stub (static data only) |

### Backend
| File | Purpose | State |
|------|---------|-------|
| `server/server.js` | Main Express server (CJS) | ✅ Active |
| `server/pirateServer.js` | Pirate game server (ESM) | ✅ Active |
| `server/services/aiAgentService.js` | VERA AI multi-provider agent | ✅ Active |
| `server/services/wordEngineService.js` | Procedural world gen from 2 words | ✅ Active |
| `server/services/gisService.js` | GIS/geospatial queries | ✅ Active |
| `server/services/matchmakerService.js` | Player matchmaking | ✅ Active |
| `server/services/algorithmicEngine.js` | Algorithmic computation engine | ✅ Active |
| `server/websocket/wsServer.js` | WebSocket server module | ✅ Active |

### Types & Config
| File | Purpose | State |
|------|---------|-------|
| `types/gameEntities.ts` | All TypeScript game entity interfaces | ✅ Complete |
| `vite.config.js` | Vite config (proxy to :3001) | ✅ Active |
| `package.json` | Root package (Vite + server deps) | ✅ Active |
| `.env` | PORT=3001, STRIPE_SECRET_KEY | ✅ Active |

### Unity
| File | Purpose | State |
|------|---------|-------|
| `Assets/Scripts/` | Main Unity C# game scripts | 🟡 Written, not integrated |
| `UnityGPSMapOverlay/Scripts/` | ARCore Geospatial + Cesium scripts | 🟡 Written, not integrated |

### Standalone JS Modules
| File | Purpose | State |
|------|---------|-------|
| `js/pirateEngine.js` | Core pirate battle game engine | ✅ Active |
| `js/pirateState.js` | Pirate game state manager | ✅ Active |
| `js/pirateAudio.js` | Procedural pirate audio | ✅ Active |
| `js/pirateFleetSync.js` | Fleet WebSocket sync client | ✅ Active |
| `js/arEntityEngine.js` | AR entity spawning engine | ✅ Active |
| `js/stateStore.js` | Centralized state store | ✅ Active |

---

## 🎯 Active Tasks & Backlog

### In Progress
- [ ] **WebXR/Three.js modular engine** — Build in `src/` with Vite + TypeScript
  - [ ] Spatial indexing system (grid-based, GPS-driven)
  - [ ] Entity spawning & lifecycle management
  - [ ] Player selection / character customization UI
  - [ ] GPS controller with drift detection & error handling
  - [ ] Game engine orchestrator

### Backlog
- [ ] Unify the two servers (`server.js` + `pirateServer.js`) into one
- [ ] Break `index.html` monolith into Vite components
- [ ] Add multiplayer lobby / room system
- [ ] Implement proper authentication (currently no auth)
- [ ] Add map tile caching for offline play
- [ ] Unity → WebXR bridge for native AR fallback
- [ ] CI/CD pipeline
- [ ] Production deployment (cloud hosting)

### Completed
- [x] Root `index.html` with full GPS + 3D map + AR + pirate game
- [x] Two Express servers with WebSocket fleet sync
- [x] VERA AI agent with multi-provider support
- [x] Word engine with 40+ semantic categories
- [x] TypeScript entity interfaces
- [x] PWA manifest + service worker
- [x] Self-signed TLS for mobile camera/GPS access
- [x] Stripe payment integration
- [x] Unity ARCore Geospatial scripts
- [x] Shared project memory system (this file)

---

## 🐛 Known Issues

| # | Severity | Issue | Notes |
|---|----------|-------|-------|
| 1 | Medium | `src/` Vite app is disconnected from servers | Stub data only, needs API integration |
| 2 | Low | Two competing servers with overlapping features | `server.js` (CJS) vs `pirateServer.js` (ESM) |
| 3 | Low | Root has many orphaned utility scripts | `*.cjs`, `*.ps1` files from dev iterations |
| 4 | Info | Stripe key is a test key hardcoded in `pirateServer.js` | Move to `.env` only |
| 5 | Info | No `tsconfig.json` exists | Needed before TypeScript build works |

---

## 📝 Session Log

> Agents: append a brief entry here after each work session.

### 2026-12-30 — Hermes (solo takeover: data-driven Unity submerged city)
- **Action:** Replaced the procedural 24-building grid in `UnitySubmergedWorldParity.cs` with the same 80 OSM buildings the web layer renders. Added `scripts/gen-submerged-buildings.cjs` (fetches `GET /api/buildings`, emits `Assets/Scripts/Generated/SubmergedBuildingTable.g.cs`) and `scripts/check-submerged-parity.cjs` (table<->API and formula parity gate). The Unity side applies the web formulas (`min(110, max(12, rawH*0.85))`, 18/12 footprint) with GPS anchoring via `GeoCoordinateUtils.GPSToUnityPosition` and a centroid fallback when no anchor is locked. Procedural grid retained only as a fallback.
- **Verified:** generator -> 80 buildings, height 12.0..103.7, footprint 18: 4 / 12: 76; parity gate -> PARITY OK (ids, coords, heights, levels match the API; formulas mirrored); stubbed `dotnet build` of the edited script + real `GeoCoordinateUtils.cs` + generated table -> 0 errors; `npm run check` (tsc + vite build) -> exit 0.
- **Blockers:** Unity Editor not installed, so runtime/editor verification and the full-project build remain blocked by the pre-existing `CesiumCameraController.cs` CS1061 error.

### 2026-12-08 (Antigravity)
- Fixed `vite.config.js` proxy targets from `:3000` to `:3001` to match `server/pirateServer.js`.
- Added `src/services/pirateApi.ts` with typed REST endpoints (`/fleet/sync`, `/fleet/loot`, `/save`, `/load`, `/leaderboard`) and `FleetSocketClient` (`/ws/fleet`).
- Added `world3DToGeo` in `src/engine/spatialIndex.ts` and wired GPS/world sync in `src/engine/gameEngine.ts`.
- Wired `mountAnimeHud` in `src/main.ts` and added `upsertAvatar` / `removeEntity` peer ship rendering in `src/engine/entityManager.ts`.
- Installed `.claude/rules/anime-mmorpg-animation.md` and updated `CLAUDE.md`.
- Verified `npx tsc --noEmit` and `npm run build` pass with 0 errors.

### 2026-12-02 — Antigravity (Audit Cleanup: MMORPG Engine, First Person AR, Pickups, FleetSync & Stripe Guards)
- **Action**: Resolved critical bugs surfaced by the parallel 3-agent audit:
  1. **`js/mmoGameViewEngine.js`**: Reconstructed clean IIFE module, fixing `SyntaxError: Unexpected identifier 'skill1'` (line 58) and interleaved duplicate functions.
  2. **`index.html`**: Fixed inverted `#bottom-nav` visibility in `toggleLiveARMode()`, added `firstperson` dropdown highlight + transparent eye-level 3D AR overlay, added `setARBadgeText()` to preserve the `▼` caret, removed `display:none!important;` on `#ar-joystick-wrap`, fixed `update3DPickups()` rotation and `collectPickupItem()` doubloon/heal/attack rewards, added `reapplyRadarMask()`, and synced MapLibre in `satellite` / `streetview` fallback.
  3. **`js/pirateFleetSync.js`**: Added Vite port `5173` -> `3001` WebSocket routing and wired `#fleet-online-chip` click to `showFleetModal()`.
  4. **`server/pirateServer.js`**: Added `if (!stripe)` 503 guards across all `/api/payment/*` routes.
- **Files updated**: `js/mmoGameViewEngine.js`, `index.html`, `js/pirateFleetSync.js`, `server/pirateServer.js`, `SHARED_BRAIN.json`, `PROJECT_MEMORY.md`, `CLAUDE.md`, `GEMINI.md`, `changelog.md`.
- **Verified**: All 18 JS files (`js/`, `server/`, `scripts/`) and 4 inline `<script>` blocks in `index.html` passed syntax validation with 0 errors.

### 2026-12-02 — Antigravity (AR View Modes, 3D Themes, Pirate Ship Camera & Street View Fixes)
- **Action**: Fixed 5 issues reported from live screen-recording review:
  1. **AR Loading Spinners (`First Person AR`, `Device Camera AR`, `Live AR`)**: Added `hidden` class to `#ar-scanning-overlay` in HTML, cleared overlapping timers in `triggerVPSCalibration()`, prevented `await requestOrientationPermission()` from blocking `triggerVPSCalibration()`, removed the duplicate `selectARMode()` timeout race, and added a 6s `getUserMedia` timeout + clean 3D backdrop fallback on devices without a camera.
  2. **Distinct 3D Map Themes (`applyThreeARTheme`)**: Made `Daylight 3D Map` (`realmap`) hide the dark Three.js ocean/sky dome so MapLibre's bright daylight 3D map & buildings show through; gave `Pirate Sea Chart` (`piratechart`) an antique parchment/nautical gold palette, `Tactical Night Radar` (`radar`) a dark emerald scanner grid, and `Cyber 3D City` (`cyber`) the classic deep cyber-blue palette.
  3. **Pirate Ship & Follow Camera**: Fixed inverted hull/lantern/wake/sail local axes (`-Z` bow), fixed yaw rotation (`headingRad` instead of `-headingRad + Math.PI`), scaled ship to `0.75`, and pulled the follow camera back (`camDist = 16.5`, `camHeight = 9.5`) so the mast/sail no longer blocks the center view.
  4. **Street View AR**: Enforced `google.maps.StreetViewSource.OUTDOOR` in `checkAndActivateStreetView()` to prevent indoor photospheres, and skipped redundant Three.js rendering when `#three-ar-canvas` is hidden.
- **Files updated**: `index.html`, `SHARED_BRAIN.json`, `PROJECT_MEMORY.md`, `CLAUDE.md`, `GEMINI.md`, `changelog.md`.
- **Verified**: All 4 inline `<script>` blocks in `index.html` passed `node` `vm.Script` syntax validation.

### 2026-11-26 — Antigravity (Playwright E2E, Pirate Fleet Fixes, Character Studio & View Modes)
- **Action**: Consolidated repo into `C:\Users\x\Desktop\TwoWords`, installed Playwright + Chromium, fixed dead buttons & JS errors, upgraded Character Customizer & View Modes.
- **Files updated**: `js/pirateEngine.js`, `index.html`, `server/public/index.html`, `server/public/js/pirateEngine.js`, `package.json`, `scripts/test_all_buttons.cjs`.
- **Backup created**: `index.html.bak_pre_upgrade`.
- **Verified**: `node scripts/test_all_buttons.cjs` passed **9/9** with **0 page errors** against `http://localhost:3000`.

### 2026-11-12 — Antigravity (Initial Memory Snapshot)
- **Action**: Created shared project memory system
- **Files created**: `PROJECT_MEMORY.md`, updated `GEMINI.md`, updated `CLAUDE.md`
- **Files created**: `.agents/rules/project-memory-rule.md`, `.agents/skills/session-handoff/SKILL.md`
- **Files created**: `scripts/Sync-ProjectMemory.ps1`
- **Decisions**: Established cross-agent memory sharing via project-level files
- **Next steps**: User to decide — build WebXR engine in `src/`, or other priority

---

## 🔑 Credentials & API Keys (Reference Only)

| Service | Key Location | Notes |
|---------|-------------|-------|
| Stripe | `.env` → `STRIPE_SECRET_KEY` | Test key (`sk_test_...`) |
| Server Port | `.env` → `PORT` | Default: 3001 |
| VERA AI | Configured in `aiAgentService.js` | Multi-provider, falls back to algorithmic engine |

---

*This file is the single source of truth for all AI agents working on TwoWords.*
*Read it first. Update it last.*

