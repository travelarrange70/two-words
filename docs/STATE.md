# Working Memory / Current State
- **Last Completed:** 2026-12-30 — (1) verified the underwater `SEABED_Y = -120` fix in `src/engine/submergedWorld.ts` + `src/engine/playerController.ts` (dive target -60, clamp floor -119.0, underwater vspeed 22) and the `:3001` BackendNetworkManager alignment; (2) fixed `Start-PermanentTunnel.ps1` Funnel routing (app 443 -> :8000, API 8443 -> :3001), added an explicit `PUBLIC` confirmation, and un-ignored the file so it is version-controllable; (3) made `UnitySubmergedWorldParity` islands GPS-anchored (same dx/dz table as web `entityManager.ts`, projected through `GeoCoordinateUtils.GPSToUnityPosition`) and aligned depth to -120/-119.85, plus `Submerged6DOFMode` dive target -60 / floor -119.5; (4) added the 80-building data-driven submerged city + parity gate (`8b8a7b4`), sea-level altitude / island dz mirroring / 600 m anchor-distance guard (`aa0e10e`), removed nonexistent `GameManager` fields from the Unity payload (`5fa2400`), added the headless `SubmergedParitySmokeTest` (`42a90e1`), and committed the MMORPG research report + 4-phase masterplan (`9566102`); (5) fixed the dive path to use
  `-60` / `-118` / `-120` targets, corrected `/api/buildings` to preserve 0 lat/lon and stop serving
  Oakland buildings outside the Bay Area, added `depthConstants.ts` plus submerged dive/survey tests
  (35 total) and a TS test loader, and added Unity bootstrap scenes (`TwoWordsBootstrap`,
  `TwoWordsBootstrapLean`, `TwoWordsMinimal`) plus build metadata. The Windows player build still stalls
  in Unity batch prep (see Known Issues).
- **Submerged city parity (2026-12-30):** Unity now spawns the same 80 OSM buildings as the web layer from
  `Assets/Scripts/Generated/SubmergedBuildingTable.g.cs` (exported by `scripts/gen-submerged-buildings.cjs`
  from `GET /api/buildings`), using the web formulas `min(110, max(12, rawH*0.85))` and the 18/12
  commercial/office footprint, GPS-anchored via `GeoCoordinateUtils.GPSToUnityPosition` with a
  centroid fallback when no anchor is locked. The procedural grid is now only a fallback.
  Gate: `node scripts/check-submerged-parity.cjs` (table <-> API data + formula parity).
  Runtime re-query: `Assets/Scripts/SubmergedCityFetcher.cs` polls
  `GET /api/buildings?lat&lon&radius=600` around the locked anchor (30 s per-key / 1 s global
  throttle, 8 s request timeout) and swaps the snapshot for live results; the static table stays
  the fallback on any failure. Verification so far: stubbed `dotnet build` 0 errors / 0 warnings and
  the parity gate green. Unity 6000.3.24f1 Editor is installed; headless compile and
  `SubmergedParitySmokeTest.Run` pass, and the fetcher is covered by the smoke test. A Windows player
  build is attempted but currently stalls in batch prep (Known Issues).
- **Local config:** `TwoWordsApiKeys.cs` carries no key defaults (the gitignored asset supplies them) and defaults to
  `http://localhost:3001`; keep the local asset's `backendServerUrl` at `:3001`. Hardcoded keys were removed from the
  tracked source but remain in older commits, so rotate them if they were ever shared.
- **Fleet event -> POI mapping (2026-12-30):** `BackendNetworkManager` now parses `GET /api/fleet/events`
  (which returns `lat`/`lng`) into `FleetEventDto` and maps it to `POIData` (`latitude`/`longitude`)
  via `MapFleetEventsToPOIs`, skipping untitled events and synthesizing ids. The previous code
  assigned the raw list, which silently placed every marker at (0,0). The headless smoke test now
  asserts the lat/lng/kind/title round-trip. `npm test` also covers the engage per-player cooldown/range
  (429/403) and the WebSocket heartbeat reaper (10 pass).
- **Current Focus:** Unity 6000.3.24f1 verification of the data-driven submerged city
  (headless `Assets/Editor/SubmergedParitySmokeTest.cs`, PASS) and the bootstrap scenes
  (`TwoWordsBootstrap`, `TwoWordsBootstrapLean`, `TwoWordsMinimal`), with
  `ProjectSettings/EditorBuildSettings.asset` pointing at `TwoWordsMinimal.unity`. The web island stack
  (foam/sand/grass/tower/roof/beacon/dock/nameplate) and 60 world items are ported to Unity; web/Unity
  data and formula parity is gated by `scripts/check-submerged-parity.cjs`. The Windows player build is
  attempted but currently stalls in Unity batch prep (Known Issues).
- **Improvement Plan (2026-12-30, docs/MASTERPLAN.md):** Executed all 8 items. Server: spawn clamping + unique ids +
  12-event cap, 100-entry ambition ring with type/length validation and no key spreading, `verifyClient` origin
  check, dual `playerId`/`name` + `fromId`/`fromName`/`fromPlayerId` WS attribution, `lootAmount` in loot replies,
  Stripe origin check, JSON 404 + server logging/generic 5xx. Client: per-socket AbortController cleanup,
  error-triggered reconnect, finite/range validation for positions/beacons, and a complete `dispose()` covering
  world props, anime water/sky dome, player/avatar meshes, MMO client, and pointer listeners, wired into the
  player-setup re-init path. Tests: 21 pass
  (15 prior + 6 new integration tests). `npm run check` (tsc + vite build) passes.
- **Known Issues:**
  - `pytest -v`: 1 `DeprecationWarning` in external `starlette/testclient.py:53` (`anyio.abc.BlockingPortal` alias deprecated).
  - Unity project has no scenes/prefabs (empty `EditorBuildSettings`), so verification is headless editor scripts, not a player build.
  - Local Cesium patch: `Packages/com.cesium.unity/Source/Runtime/CesiumCameraController.cs` needs
    `using System.Linq;` for Cesium 1.25.1 under Unity 6 (CS1061 on `ReadOnlyArray<InputBinding>.Any`).
    `Packages/*` is gitignored, so this is local only — re-apply after a package update.
  - `Start-Tandembus.ps1` and `Start-TwoWordsEnvironment.ps1` are tracked (added in `24cbd3d`); `.gitignore` has no `Start-*.ps1` rule, only the `!Start-PermanentTunnel.ps1` negation.
- **Verification (2026-12-30):** `npm run check` (tsc + vite build) exit 0; `npm test` 21 pass (15 prior + 6 new:
  spawn clamping/cap, ambition ring/type validation, malformed JSON across all POST routes, WS chat dual keys/
  280-char limit, WS private/territory keys, and WS origin rejection; engage cooldown/range 429/403 and WS
  heartbeat reaper included);
  `pytest -q` 13 passed; `/api/gps/lock`,
  `/api/activities/local`, `/api/buildings` all 200 (80 OSM buildings); `node scripts/check-submerged-parity.cjs`
  PARITY OK; Unity batchmode compile 0 errors/0 warnings (after the local Cesium
  `ReadOnlyArray` patch); `SubmergedParitySmokeTest.Run` exit 0 PASS (80 buildings + 80 roofs, 4 islands,
  4 docks, 4 nameplates, 12 island tokens, 60 world items, water y=0, seabed y=-120, heights
  12.00..103.70, footprints 4×18m/76×12m, island part heights/foam diameter, nameplate y=10.4 +
  14-char truncation + Billboard, and the fleet-event lat/lng -> POI mapper); PS1 parse OK.
- **Smoke test rerun (2026-12-30):** A false failure (`GetComponent ... 'GameObject'`, compiled line 48 vs source line 50)
  was a stale `Library/ScriptAssemblies/Assembly-CSharp-editor.dll`; deleting it and rebuilding fixed it. An
  interrupted batch run left `Temp/UnityLockfile`, so later runs aborted with "another Unity instance is running";
  removing the stale lock fixed that. Final clean run: exit 0, PASS (80/80 buildings+roofs, 4 islands, 4
  docks/nameplates, 12 tokens, 60 items, heights 12.00..103.70, footprints 4×18m/76×12m). Batch mode can delete
  `Assets/AddressableAssetsData/link.xml(.meta)` and rewrite XR setting metas; restore with `git checkout --`.
- **Architectural Decisions:**
  - **Web Frontend:** `index.html` -> `src/main.ts` (Vite 8 + TypeScript + Three.js + WebXR), `legacy-map.html` (secondary Vite entry). Engine in `src/engine/`, UI in `src/ui/`, API/save in `src/services/`.
  - **Backend / Server:** `server/pirateServer.js` (ESM, `:3001`, REST + `/ws/fleet` WebSocket, used by root `package.json` and `Start-PermanentTunnel.ps1`); `server/server.js` (CJS, `:3001`/`:3443` HTTPS, GIS/AI/VERA services).
  - **Python Semantic Engine:** `activity_engine/` (geo-spatial + player matching + SQLite POI cache), `activity_generator/` (ConceptNet/embeddings + FastAPI), `two_words/` (standalone offline-first package).
  - **Unity 3D AR:** `Assets/Scripts/` (`BackendNetworkManager.cs`, `GPSLocationProvider.cs`, `GeospatialLiveViewManager.cs`, `Google3DTilesMapController.cs`, `ViewModeManager.cs`, `Editor/GeospatialCreatorSceneSetup.cs`).
  - **Verification:** `npm run typecheck` (exit 0), `npm run build` (exit 0, 74 modules in ~800ms, 0 warnings), `pytest -v` (exit 0, 13 passed in 29.59s, 1 deprecation warning).
