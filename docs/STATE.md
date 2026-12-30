# Working Memory / Current State
- **Last Completed:** 2026-12-30 — (1) verified the underwater `SEABED_Y = -120` fix in `src/engine/submergedWorld.ts` + `src/engine/playerController.ts` (dive target -60, clamp floor -119.0, underwater vspeed 22) and the `:3001` BackendNetworkManager alignment; (2) fixed `Start-PermanentTunnel.ps1` Funnel routing (app 443 -> :8000, API 8443 -> :3001), added an explicit `PUBLIC` confirmation, and un-ignored the file so it is version-controllable; (3) made `UnitySubmergedWorldParity` islands GPS-anchored (same dx/dz table as web `entityManager.ts`, projected through `GeoCoordinateUtils.GPSToUnityPosition`) and aligned depth to -120/-119.85, plus `Submerged6DOFMode` dive target -60 / floor -119.5.
- **Submerged city parity (2026-12-30):** Unity now spawns the same 80 OSM buildings as the web layer from
  `Assets/Scripts/Generated/SubmergedBuildingTable.g.cs` (exported by `scripts/gen-submerged-buildings.cjs`
  from `GET /api/buildings`), using the web formulas `min(110, max(12, rawH*0.85))` and the 18/12
  commercial/office footprint, GPS-anchored via `GeoCoordinateUtils.GPSToUnityPosition` with a
  centroid fallback when no anchor is locked. The procedural grid is now only a fallback.
  Gate: `node scripts/check-submerged-parity.cjs` (table <-> API data + formula parity).
- **Current Focus:** Runtime verification of the data-driven submerged city in the Unity Editor (not installed);
  web/Unity data and formula parity is implemented and gated by `scripts/check-submerged-parity.cjs`.
- **Known Issues:**
  - `pytest -v`: 1 `DeprecationWarning` in external `starlette/testclient.py:53` (`anyio.abc.BlockingPortal` alias deprecated).
  - Full Unity C# build blocked by a pre-existing package error: `Packages/com.cesium.unity/Source/Editor/CesiumCameraController.cs` CS1061 (`ReadOnlyArray<InputBinding>` has no `Any`). Unrelated to TwoWords scripts; needs Unity 6000.3 / package upgrade to resolve.
  - `Start-Tandembus.ps1` and `Start-TwoWordsEnvironment.ps1` are tracked (added in `24cbd3d`); `.gitignore` has no `Start-*.ps1` rule, only the `!Start-PermanentTunnel.ps1` negation.
- **Verification (2026-12-30):** `npm run check` (tsc + vite build) exit 0; `pytest` 13 passed; `/api/gps/lock`, `/api/activities/local`, `/api/buildings` all 200 (80 OSM buildings); both edited Unity scripts compile clean against stubbed Unity APIs (dotnet build, 0 errors); PS1 parse OK.
- **Architectural Decisions:**
  - **Web Frontend:** `index.html` -> `src/main.ts` (Vite 8 + TypeScript + Three.js + WebXR), `legacy-map.html` (secondary Vite entry). Engine in `src/engine/`, UI in `src/ui/`, API/save in `src/services/`.
  - **Backend / Server:** `server/pirateServer.js` (ESM, `:3001`, REST + `/ws/fleet` WebSocket, used by root `package.json` and `Start-PermanentTunnel.ps1`); `server/server.js` (CJS, `:3001`/`:3443` HTTPS, GIS/AI/VERA services).
  - **Python Semantic Engine:** `activity_engine/` (geo-spatial + player matching + SQLite POI cache), `activity_generator/` (ConceptNet/embeddings + FastAPI), `two_words/` (standalone offline-first package).
  - **Unity 3D AR:** `Assets/Scripts/` (`BackendNetworkManager.cs`, `GPSLocationProvider.cs`, `GeospatialLiveViewManager.cs`, `Google3DTilesMapController.cs`, `ViewModeManager.cs`, `Editor/GeospatialCreatorSceneSetup.cs`).
  - **Verification:** `npm run typecheck` (exit 0), `npm run build` (exit 0, 74 modules in ~800ms, 0 warnings), `pytest -v` (exit 0, 13 passed in 29.59s, 1 deprecation warning).
