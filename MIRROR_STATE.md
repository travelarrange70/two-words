# MIRROR_STATE.md — TwoWords Persistent Reflection

## Last Cycle: 2026-12-21
- **What Changed:**
  - Added underwater camera fog (`FogExp2('#082f49', 0.018)`) and lighting transition below water Y-level (`camera.position.y < -0.15`) in `src/engine/gameEngine.ts` (`AGENTS.md` UNIT 2), restoring `scene.fog = null` above water.
  - Committed audit/repair cleanup (`audit/repo-cleanup-2026`), removed orphan gitlink, fixed `Configure-AntigravityMCP.ps1`, added `mirror-loop.ps1`, and committed Submersible Mode + double-sided water + transparent 2D map overlay.
- **Verification:** `npm run check` (PASS, exit 0), `npm test` (PASS, 4/4).

## Previous Cycle: 2026-12-19
- **What Changed:**
  - Implemented 16-DoF underwater movement (`playerController.ts`), 4-act real-world storyline & relics (`storyline.ts`, `entityManager.ts`), 6-layer modular architecture (`src/core/`, `src/abilities/`, `src/state/`, `src/input/`, `src/components/`, `src/plugins/`, `src/verbs/`), MMO modules (`src/mmo/`), and Unity 3D AR parity scripts (`GeoLocationAnchor.cs`, `UnitySubmergedWorldParity.cs`).
  - Added `scripts/verify-twowords.ps1` and appended The Mirror Protocol to `CLAUDE.md`.
- **What Improved:**
  - `E` (Interact) and `U`/`PageUp` (Ascend) are cleanly separated.
  - `StateMachine` and `AbilitySystem` are wired into `PlayerController`.
  - `InteractionScanner` and `VerbRegistry` (`world.touch`) are wired into `GameEngine`.

## Lessons Learned
1. *What am I assuming is true without checking?*
   - Assumed `Assets/` and `CLAUDE.md` were tracked by Git; `.gitignore` actually ignores both, so `git add` without `-f` skips them.
2. *Where is this brittle, overcomplicated, or likely to break?*
   - `GameEngine.handleKeyDown` still has direct key checks alongside `InputRouter`, which could drift if new keys are added only to one place.
3. *If I had to redo this from scratch with zero ego, what would I change?*
   - Route all `GameEngine` keybindings through `InputRouter` from day one and wire `InteractionScanner` directly to `TwoWordsQuestHud` for live depth-zone prompts.

## Next Question
- Should we unify `GameEngine.handleKeyDown` into `InputRouter` and surface a live depth-zone Story/Prompt banner in `TwoWordsQuestHud`?
