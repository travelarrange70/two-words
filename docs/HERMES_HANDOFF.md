# Hermes Handoff — TwoWords

- **Updated:** 2026-12-30 10:00 -08:00
- **Project Path:** `C:\Users\x\Desktop\TwoWords`
- **Branch / HEAD:** `main` (`origin/main`) at `42a90e1` (`test(unity): add headless submerged parity smoke test`)
- **Primary Docs:** [ROADMAP.md](../ROADMAP.md), [docs/STATE.md](./STATE.md)

## Working Tree Status
- Clean on `main`. Parity, cleanup, research, and the smoke test are all committed.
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
- `/api/gps/lock`, `/api/activities/local`, `/api/buildings`: all 200 (80 OSM buildings).
- `Start-PermanentTunnel.ps1`: PowerShell parse OK (default tailnet-only Serve; `-PublicFunnel` funnels app `443 -> :8000`, API `8443 -> :3001` with `PUBLIC` prompt).
- **Not run:** `SubmergedParitySmokeTest` — Unity Editor is not installed on this machine, so the C# smoke test is added and reviewed but unexecuted. Full-project build remains blocked by the pre-existing `Packages/com.cesium.unity/Source/Editor/CesiumCameraController.cs` (`CS1061` `ReadOnlyArray<InputBinding>.Any`); needs Unity 6000.3 / package upgrade to resolve.

## Key Entrypoints
- **Web Frontend:** `index.html` -> `src/main.ts` (Vite 8 + TypeScript + Three.js + WebXR); engine in `src/engine/`, UI in `src/ui/`.
- **Backend:** `server/pirateServer.js` (ESM, `:3001`, REST + `/ws/fleet`).
- **Python Engine:** `activity_engine/`, `activity_generator/`, `two_words/`.
- **Unity AR:** `Assets/Scripts/` (`UnitySubmergedWorldParity.cs`, `Submerged6DOFMode.cs`, `BackendNetworkManager.cs`, `GPSLocationProvider.cs`, `GeospatialLiveViewManager.cs`, `Google3DTilesMapController.cs`, `ViewModeManager.cs`).

## Next Steps for Hermes
1. Continue remaining ROADMAP work only if a concrete new task is assigned; the Unity parity item is complete at the data/formula level and the only open step is Editor runtime verification (blocked: Unity Editor not installed, pre-existing Cesium package error).
2. Do not touch `Assets/Resources/TwoWordsApiKeys.asset` or the pre-existing Cesium package CS1061 error.
