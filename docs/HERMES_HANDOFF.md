# Hermes Handoff — TwoWords

- **Updated:** 2026-12-30 11:16 -08:00
- **Project Path:** `C:\Users\x\Desktop\TwoWords`
- **Branch / HEAD:** `main` (`origin/main`) — Phase 1 (`52a864a`) + Phase 2 AOI/snapshot ticks committed
- **Primary Docs:** [ROADMAP.md](../ROADMAP.md), [docs/STATE.md](./STATE.md), [docs/MMORPG_RESEARCH_MASTERPLAN.md](./MMORPG_RESEARCH_MASTERPLAN.md)

## Working Tree Status
- Clean on `main` at `defeaa4` (+ `7962f6a`, `4657efa`). Parity, cleanup, research, and the smoke test are all committed.
- `7962f6a` — Unity `/api/fleet/events` now maps `lat`/`lng` to `POIData` (`latitude`/`longitude`) via `MapFleetEventsToPOIs` instead of assigning the raw list (which placed every marker at 0,0); the headless smoke test asserts the mapping.
- `4657efa` — server tests for the engage per-player cooldown/range (429/403) and the WebSocket heartbeat reaper.
- `defeaa4` — `scripts/patch-cesium-readonlyarray.cjs` records the local Cesium 1.25.1/Unity 6 `ReadOnlyArray` patch (use LINQ `.Any()` + `using System.Linq;`).
- `8b8a7b4` — Unity submerged-city parity: `UnitySubmergedWorldParity.cs` spawns the 80 OSM buildings with the web height clamp and 18/12 footprint rule, GPS-anchored (centroid fallback when unanchored), procedural grid fallback; generated table + generator + parity gate.
- `808fec9` — tracked Unity .meta for the generated table; ROADMAP/handoff updated.
- `aa0e10e` — sea-level altitude (ignore GPS altitude), island dz sign mirroring, 600 m anchor-distance guard for the city table.
- `9566102` — MMORPG research report + 4-phase masterplan (docs).
- `5fa2400` — `BackendNetworkManager`: dropped nonexistent `GameManager` fields (`habitStreakDays`, `shipFuel`, `legoBricks`, `idleNauticalMiles`) from the update payload instead of sending zero placeholders.
- `42a90e1` — headless `Assets/Editor/SubmergedParitySmokeTest.cs` (Unity Editor menu item; asserts 80 buildings/roofs, y=-120 seabed / y=0 water, heights in [12,110], 4×18 m and 76×12 m footprints, four named islands).
- `ROADMAP.md`, `docs/PROJECT_MEMORY.md`, `docs/STATE.md` — updated with verified results.

## Latest Verification
- `node scripts/check-submerged-parity.cjs` -> **PARITY OK** (`80` buildings, height range `12.0..103.7`, clamped to `110`: `0`, footprint `18`: `4`, `12`: `76`).
- `npm run check` (tsc + vite build): exit 0.
- `pytest -q`: 13 passed (1 `DeprecationWarning` in `starlette/testclient.py:53`).
- `npm test`: 10 pass — engage per-player cooldown/range (429/403) and WebSocket heartbeat reaper included.
- `/api/gps/lock`, `/api/activities/local`, `/api/buildings`: all 200 (80 OSM buildings).
- `Start-PermanentTunnel.ps1`: PowerShell parse OK (default tailnet-only Serve; `-PublicFunnel` funnels app `443 -> :8000`, API `8443 -> :3001` with `PUBLIC` prompt).
- Unity 6000.3.24f1 batchmode compile (`Unity.exe -batchmode -quit -executeMethod ...`): **0 errors, 0 warnings**.
- `SubmergedParitySmokeTest.Run`: **exit 0, PASS** — 80 buildings + 80 roof caps, 4 islands with full web stack
  (foam ring/sand/grass/tower/roof/beacon), 4 docks, 4 nameplates at y=10.4 with 14-char truncated billboard text,
  12 island tokens, and 60 world items (28 surface + 18 submerged + 7 partner + 7 relics); water y=0,
  seabed y=-120, heights 12.00..103.70, footprints 4×18m/76×12m; plus the fleet-event
  `lat`/`lng` -> `POIData` mapper (count, lat/lng, category, title).
- Local patch (gitignored `Packages/`): `using System.Linq;` + LINQ `.Any()` in
  `Packages/com.cesium.unity/Source/Runtime/CesiumCameraController.cs` (the package's `ReadOnlyArray<InputBinding>.Length`
  does not compile under Unity 6 / Cesium 1.25.1). Re-apply after a package update with
  `node scripts/patch-cesium-readonlyarray.cjs`.

## Key Entrypoints
- **Web Frontend:** `index.html` -> `src/main.ts` (Vite 8 + TypeScript + Three.js + WebXR); engine in `src/engine/`, UI in `src/ui/`.
- **Backend:** `server/pirateServer.js` (ESM, `:3001`, REST + `/ws/fleet`).
- **Python Engine:** `activity_engine/`, `activity_generator/`, `two_words/`.
- **Unity AR:** `Assets/Scripts/` (`UnitySubmergedWorldParity.cs`, `Submerged6DOFMode.cs`, `BackendNetworkManager.cs`, `GPSLocationProvider.cs`, `GeospatialLiveViewManager.cs`, `Google3DTilesMapController.cs`, `ViewModeManager.cs`).

## Next Steps for Hermes
1. Remaining ROADMAP item: visual/player-build verification — the project still has no scenes/prefabs or build settings,
   so the smoke test proves geometry/counts in an editor-constructed world, not a rendered player build.
2. Optional: add a first scene + build settings, then run a real player build and capture a frame to validate the
   billboard/nameplate and item rendering visually (headless bounds/counts cannot prove shading or culling).
3. Do not touch `Assets/Resources/TwoWordsApiKeys.asset` or the Cesium package file without re-applying the local
   `using System.Linq;` / `.Any()` patch after package updates (`node scripts/patch-cesium-readonlyarray.cjs`).
