# Hermes Handoff — TwoWords

- **Updated:** 2026-12-30 09:46 -08:00
- **Project Path:** `C:\Users\x\Desktop\TwoWords`
- **Branch / HEAD:** `main` (`origin/main`) at `8b8a7b4` (`feat(unity): build submerged city from the same 80 OSM buildings as the web layer`)
- **Primary Docs:** [ROADMAP.md](../ROADMAP.md), [docs/STATE.md](./STATE.md)

## Working Tree Status
- Clean except for this untracked handoff file (`?? docs/HERMES_HANDOFF.md`).
- The Unity submerged-city parity work is **already committed** in `8b8a7b4`:
  - `Assets/Scripts/UnitySubmergedWorldParity.cs` — spawns the 80 OSM buildings with the web height clamp and 18/12 footprint rule, GPS-anchored (centroid fallback when unanchored), procedural grid fallback when table is absent.
  - `Assets/Scripts/Generated/SubmergedBuildingTable.g.cs` — generated C# table of 80 OSM buildings.
  - `scripts/gen-submerged-buildings.cjs` — generator (`GET /api/buildings` -> generated C# table).
  - `scripts/check-submerged-parity.cjs` — parity verifier (table <-> API data + formula parity gate).
  - `ROADMAP.md`, `docs/PROJECT_MEMORY.md`, `docs/STATE.md` — updated with verified results.

## Latest Verification
- `node scripts/check-submerged-parity.cjs` -> **PARITY OK** (`80` buildings, height range `12.0..103.7`, clamped to `110`: `0`, footprint `18`: `4`, `12`: `76`).
- From `docs/STATE.md` (2026-12-30):
  - `npm run check` (tsc + vite build): exit 0
  - `pytest`: 13 passed (1 `DeprecationWarning` in `starlette/testclient.py:53`)
  - `/api/gps/lock`, `/api/activities/local`, `/api/buildings`: all 200 (80 OSM buildings)
  - `Start-PermanentTunnel.ps1`: PowerShell parse OK (default tailnet-only Serve; `-PublicFunnel` funnels app `443 -> :8000`, API `8443 -> :3001` with `PUBLIC` prompt)
  - **Known blocker:** full Unity C# build blocked by pre-existing `Packages/com.cesium.unity/Source/Editor/CesiumCameraController.cs` (`CS1061` `ReadOnlyArray<InputBinding>.Any`).

## Key Entrypoints
- **Web Frontend:** `index.html` -> `src/main.ts` (Vite 8 + TypeScript + Three.js + WebXR); engine in `src/engine/`, UI in `src/ui/`.
- **Backend:** `server/pirateServer.js` (ESM, `:3001`, REST + `/ws/fleet`).
- **Python Engine:** `activity_engine/`, `activity_generator/`, `two_words/`.
- **Unity AR:** `Assets/Scripts/` (`UnitySubmergedWorldParity.cs`, `Submerged6DOFMode.cs`, `BackendNetworkManager.cs`, `GPSLocationProvider.cs`, `GeospatialLiveViewManager.cs`, `Google3DTilesMapController.cs`, `ViewModeManager.cs`).

## Next Steps for Hermes
1. Commit (or leave local) `docs/HERMES_HANDOFF.md` if you want it tracked on `main`, and push `main` when ready.
2. Continue the remaining unchecked item in `ROADMAP.md`: expand/verify Unity 3D AR parity with the Web 3D Anime Island & Submerged City layers (note: Unity Editor is not installed on this machine; full-project build has the pre-existing `CesiumCameraController.cs` CS1061 error).
