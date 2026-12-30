# Hermes Handoff — TwoWords

- **Updated:** 2026-12-30 09:46 -08:00
- **Project Path:** `C:\Users\x\Desktop\TwoWords`
- **Branch / HEAD:** `main` (`origin/main`) at `8b8a7b4` (`feat(unity): build submerged city from the same 80 OSM buildings as the web layer`)
- **Primary Docs:** [ROADMAP.md](../ROADMAP.md), [docs/STATE.md](./STATE.md)

## Working Tree Status
- Clean on `main` after committing the Unity .meta files for the generated table, the ROADMAP update, and this handoff.
- The Unity submerged-city parity work is committed in `8b8a7b4`:
  - `Assets/Scripts/UnitySubmergedWorldParity.cs` — spawns the 80 OSM buildings with the web height clamp and 18/12 footprint rule, GPS-anchored (centroid fallback when unanchored), procedural grid fallback when table is absent.
  - `Assets/Scripts/Generated/SubmergedBuildingTable.g.cs` — generated C# table of 80 OSM buildings.
  - `scripts/gen-submerged-buildings.cjs` — generator (`GET /api/buildings` -> generated C# table).
  - `scripts/check-submerged-parity.cjs` — parity verifier (table <-> API data + formula parity gate).
  - `ROADMAP.md`, `docs/PROJECT_MEMORY.md`, `docs/STATE.md` — updated with verified results.

## Latest Verification
- `node scripts/check-submerged-parity.cjs` -> **PARITY OK** (`80` buildings, height range `12.0..103.7`, clamped to `110`: `0`, footprint `18`: `4`, `12`: `76`).
- `npm run check` (tsc + vite build): exit 0.
- From `docs/STATE.md` (2026-12-30):
  - `pytest`: 13 passed (1 `DeprecationWarning` in `starlette/testclient.py:53`)
  - `/api/gps/lock`, `/api/activities/local`, `/api/buildings`: all 200 (80 OSM buildings)
  - `Start-PermanentTunnel.ps1`: PowerShell parse OK (default tailnet-only Serve; `-PublicFunnel` funnels app `443 -> :8000`, API `8443 -> :3001` with `PUBLIC` prompt)
  - **Known blocker:** full Unity C# build blocked by pre-existing `Packages/com.cesium.unity/Source/Editor/CesiumCameraController.cs` (`CS1061` `ReadOnlyArray<InputBinding>.Any`). Unrelated to TwoWords scripts; needs Unity 6000.3 / package upgrade to resolve.

## Key Entrypoints
- **Web Frontend:** `index.html` -> `src/main.ts` (Vite 8 + TypeScript + Three.js + WebXR); engine in `src/engine/`, UI in `src/ui/`.
- **Backend:** `server/pirateServer.js` (ESM, `:3001`, REST + `/ws/fleet`).
- **Python Engine:** `activity_engine/`, `activity_generator/`, `two_words/`.
- **Unity AR:** `Assets/Scripts/` (`UnitySubmergedWorldParity.cs`, `Submerged6DOFMode.cs`, `BackendNetworkManager.cs`, `GPSLocationProvider.cs`, `GeospatialLiveViewManager.cs`, `Google3DTilesMapController.cs`, `ViewModeManager.cs`).

## Next Steps for Hermes
1. Continue remaining ROADMAP work only if a concrete new task is assigned; the Unity parity item is complete at the data/formula level and the only open step is Editor runtime verification (blocked: Unity Editor not installed, pre-existing Cesium package error).
2. Do not touch `Assets/Resources/TwoWordsApiKeys.asset` or the pre-existing Cesium package CS1061 error.
