/swarm Execute autonomous audit, repair, and Unity parity build on C:\Users\x\Desktop\twowords.

MANDATORY RULES FOR ALL AGENTS:
1. Read .agent/rules/protect-core-features.md, CLAUDE.md, CONSCIENCE.md, CHANGELOG.md, and ROADMAP.md first.
2. NEVER touch C:\Users\x\.gemini\antigravity\scratch\twowords or auto-generated *.csproj files.
3. Parallel agents MUST divide files cleanly and lock each file via rain-sync.ps1 before editing so two agents never overwrite each other.

Execute in 4 coordinated lanes:
- **Lane 1 — Web v1.5.0 Feature Audit & Wiring (src/)**: Verify that every v1.5.0 feature (submergedWorld.ts, nimeWater.ts uOpacity, nimeHud.ts 6 view toggles + Disembark (G), entityManager.ts 4 islands & 28 tokens, locationScreenModal.ts, 	woWordsQuestHud.ts, socialPanel.ts, localSave.ts) is 100% wired into src/main.ts and src/engine/gameEngine.ts with zero regressions. Fix any disconnected hooks.
- **Lane 2 — Offline Semantic Engine & Server Check (ctivity_engine/, server/)**: Verify /api/activities/local and /api/buildings work offline without errors and run pytest -v.
- **Lane 3 — Unity 6000.3 3D AR Parity (Assets/Scripts/)**: Research and implement Unity 3D AR parity with the Web 3D Anime Island & Submerged City layers (GeoCoordinateUtils.cs, MapTileManager.cs, WorldSpriteObjectManager.cs, GeospatialLiveViewManager.cs), adding submerged seabed city geometry (y < 0), translucent cel-shaded water plane (y = 0), and named 3D islands anchored to GPS coordinates.
- **Lane 4 — Final QA, Build Verification & Git Checkpoint**: Run 
px tsc --noEmit, 
pm run build, and pytest -v. Review git diff to prove zero existing features were deleted, update PROJECT_MEMORY.md and ROADMAP.md, and commit a clean working checkpoint.
