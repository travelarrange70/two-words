# Autonomous Game Dev Roadmap

## Next Up
- [x] Expand Unity 3D AR parity with Web 3D Anime Island & Submerged City layers — data, formulas, depth and GPS anchoring all aligned and gated (see Unity Parity below). Unity Editor 6000.3.24f1 runtime verification PASS: headless smoke test reports 80 buildings + 80 roof caps, 4 islands, water y=0, seabed y=-320, OSM street ribbons at y=-319.85, heights 12.00..103.70, footprints 4×18m / 76×12m; batchmode compile 0 errors/0 warnings. Docks, nameplates and 3 pickable tokens per island are added and asserted by the smoke test (4 docks / 4 nameplates / 12 tokens), plus the full web island mesh stack (foam ring, sand, grass, tower, roof, beacon) and 60 world items (28 surface + 18 submerged + 7 partner + 7 relics), all asserted with counts, part heights, nameplate y=10.4 / 14-char truncation / Billboard, and item colliders.

## In Progress
- [x] Enable Tailscale Funnel one-time admin toggle for public HTTPS access (`Start-PermanentTunnel.ps1`)
  - Implemented + verified: `-PublicFunnel` now funnels the **app** on 443 -> :8000 and the **API** on 8443 -> :3001 (previously inverted: 443 served the API), prompts for an explicit `PUBLIC` confirmation, resets stale funnel/serve mappings, and prints `tailscale funnel status`/`serve status`.
  - File was untracked + gitignored (`Start-*.ps1`); un-ignored via `!Start-PermanentTunnel.ps1` so it can ship. PowerShell parse check: OK.
  - Default path stays private tailnet Serve. Live Funnel is NOT enabled — run `.\Start-PermanentTunnel.ps1 -PublicFunnel` interactively (requires Funnel enabled once in the Tailscale admin console).
  - Live state currently: tailnet-only Serve (443 -> :3001, 8443 -> :8000).

## Unity Parity (Lane 3) — progress
- [x] `UnitySubmergedWorldParity`: islands no longer hardcode `Vector3`; they use the same (dx, dz) table as web `entityManager.ts`, convert to real lat/lon, and project via `GeoCoordinateUtils.GPSToUnityPosition` against the locked anchor. Depth layout aligned to web (-320 seabed / -319.85 street), with OSM street ribbons from `/api/streets`. Missing `using TwoWords.Location;` added.
- [x] `Submerged6DOFMode`: dive target -60 and floor -119.5 aligned to web `playerController.ts` (were -4.5 / -13.5).
- [x] Submerged city is data-driven: `scripts/gen-submerged-buildings.cjs` exports the 80-building `/api/buildings` payload to `Assets/Scripts/Generated/SubmergedBuildingTable.g.cs`, and `UnitySubmergedWorldParity` spawns those buildings with the web height clamp (`min(110, max(12, rawH*0.85))`) and 18/12 footprint rule, anchored through `GeoCoordinateUtils.GPSToUnityPosition` (centroid fallback when no GPS anchor is locked). Procedural grid kept as fallback.
- [x] Parity gate: `node scripts/check-submerged-parity.cjs` asserts table == API (ids, coords, heights, levels) and that the C# formulas mirror the web layer. Latest run: **PARITY OK** (80 buildings, 12.0..103.7, footprint 18:4 / 12:76).
- [x] Unity .meta tracking for the generated table (`Assets/Scripts/Generated.meta`, `SubmergedBuildingTable.g.cs.meta`) so Unity sees the new asset.
- [x] OSM street ribbons in Unity: `SubmergedCityFetcher` fetches `/api/streets` (Overpass active highways, 100-1200 m radius, 600 s cache) and `UnitySubmergedWorldParity` builds ribbon meshes at `STREET_Y` on the seabed; the smoke test asserts a runtime segment at y=-319.85 after `SetRuntimeStreets`. Live `/api/streets` returns 250 active-highway segments with valid point arrays.
- [x] Verify in Unity Editor 6000.3.24f1: `Unity.exe -batchmode -quit` compiles with 0 errors/0 warnings, and `SubmergedParitySmokeTest.Run` exits 0 with PASS (80/80 buildings and roofs, 4 islands, water y=0, seabed y=-320, OSM street ribbons at y=-319.85, heights 12.00..103.70, footprints 4×18m/76×12m). The project still has no scenes/prefabs, so this is headless editor verification, not a player build.

## Completed
- [x] Fix crystal-clear see-through anime water (`uOpacity` uniform) & opaque illuminated submerged city (`submergedWorld.ts`)
- [x] Add direct HUD view-mode toggle buttons (`3D Chase`, `Sea Chart`, `First Person`, `2D Map`, `Street View`, `AR View`) + `Disembark (G)` button in `animeHud.ts`
- [x] Add 4 named 3D Islands with docks/nameplates, 28+ tokens/items, and Island Exploration Game View (`locationScreenModal.ts`)
- [x] Add live Island/Store/Token pins to 2D Map layer (`viewModeLayers.ts`) and permanent tunnel script (`Start-PermanentTunnel.ps1`)
- [x] Add Anime Cel-Shaded Rim Lighting & Wind Trail Particles
- [x] Add Accessibility & Reduced-Motion Mode Toggle (prefers-reduced-motion & HUD contrast)
- [x] Add Keyboard Controls Legend Overlay (`H` key) for quick discovery
- [x] Add Persistent Local Save/Load for Upgrades & Doubloons (Offline-First)
- [x] Add Live Minimap Radar Overlay for Nearby Peers, Beacons & Harbors
- [x] Add Dynamic Weather & Day/Night Ocean Lighting Cycle
- [x] Add Voice/Audio SFX & Sea Shanty Ambient Toggle
- [x] Add Ship Upgrades & Cosmetic Skins Shop (Spend Doubloons)
- [x] Add Daily Bounty Quests & Fleet Co-op Raid Bosses
- [x] Add Live Player Profile Popovers & Direct Whisper/Duel Challenges
- [x] Add Guild/Faction Wars & Territory Capture progress on the 3D map
- [x] Add Crew/Party invites & shared treasure beacons on the 3D map
- [x] Add Social Networking: Live Fleet Chat, Quick Emotes/Flares, and Leaderboard panel
- [x] Audit `index.html` / core game loop for performance bottlenecks and memory leaks
- [x] Refine combat feel: implement hit-stop frames, input buffering, and stepped animation timing
- [x] Modularize rendering and state-machine logic into clean, reusable files
- [x] Improve UI responsiveness, HUD feedback, and visual polish
- [x] Add automated sanity checks / console error verification
- [x] Initial project setup and CLAUDE.md rules
- [x] Execute the 8-item `docs/MASTERPLAN.md` improvement plan: server spawn/ambition/event caps and type checks,
  WS origin verification + dual attribution keys, loot `lootAmount`, Stripe origin guard, JSON 404/logging/generic 5xx,
  client per-socket reconnect cleanup and complete disposal (wired to player-setup re-init), and 6 new integration tests

## Unit 2 — Submarine 6-DoF & Free-Swim (Tier 2)
- [x] Full 6-DoF submarine (pitch/yaw/roll + surge/sway/heave), depth-aware buoyancy, headlight/sonar, and data-driven bounds from `UnitySubmergedWorldParity.CurrentBuildings` (seabed -320 / water 0).
- [x] Free-swim disembark/re-board mid-water (G), 0.45s smooth re-board, 3D avatar with neutral buoyancy and axis-separated collision resolution.
- [x] Headless verification: `Submerged6DOFModeSmokeTest` PASS (80 bounds volumes, building solid/roof clear, disembark, avatar near/outside, re-board, blocked disembark in building, toggles/headlight/sonar); `SubmergedParitySmokeTest` PASS (80 buildings/roofs, 4 islands, 4 docks, 4 nameplates, 12 tokens, 60 items, heights 12..103.7, 18/12 footprints).
- [x] Files: `Assets/Scripts/Submerged6DOFMode.cs`, `FreeSwimController.cs`, new `SubmergedDiveBounds.cs`, new `Assets/Editor/Submerged6DOFModeSmokeTest.cs`. `BackendNetworkManager` keeps a persistent `/ws/fleet` connection (with REST fallback) and maps `/api/fleet/events` to POIs; the parity test re-asserts the lat/lng -> latitude/longitude mapping after an accidental REST-only rewrite removed it.
- [x] Robustness: disembark picks a clear avatar spawn (never starts inside a building); web clean UI is opt-in via `?clean-ui`; gRPC readiness and child-pipe draining fixed so the suite is stable under parallel runs (40 passed, 1 skipped).
- Note: component verified headless; no scene/prefab added (minimal scene is a placeholder per the project's existing note). Attach `Submerged6DOFMode` to a submarine GameObject to use it.