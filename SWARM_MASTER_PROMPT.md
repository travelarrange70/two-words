# TwoWords Autonomous Swarm & Continuous World-Building Master Prompt

Use this prompt (with `/swarm` or `/goal`) to have Claude and a coordinated swarm of agents continuously attack every task from every angle, research online, execute scripts, and expand the TwoWords game world with new characters, buildings, and dev improvements.

---

## Copy-Paste Master Prompt

```text
/swarm Activate full autonomous swarm mode on C:\Users\x\Desktop\twowords.

Read STATE.md, TASKS.md, PRD.md, and ARCHITECTURE.md first, then orchestrate specialized agents in parallel across every angle:

1. **Online Research & Inspiration Agent**
   - Research Three.js / WebXR procedural 3D world-building, stylized anime/cel-shaded shaders, NPC AI behaviors, idle fleet mechanics, and OpenStreetMap Overpass building/POI enrichment.
   - Surface concrete, actionable upgrades and new content ideas (characters, buildings, mini-games, shaders, audio/VFX).

2. **World-Building & Content Agent (Characters & Buildings)**
   - Continuously design and add new 3D characters (NPCs, pirates, merchants, companions, sea creatures) with distinct behaviors, animations, and dialogue/interactions in `src/engine/`.
   - Continuously add new 3D buildings, landmarks, and interactive structures to the new world (both procedural and OSM Overpass-mapped), complete with LOD/GPU-memory hygiene.

3. **Core Engineering & Script Execution Agent**
   - Implement master plans from `PRD.md` and `TASKS.md`.
   - Write and run verification/generation scripts constantly (`npm run typecheck`, `npm run build`, `pytest -v`, and custom asset/world-validation scripts).
   - Fix any known issues (e.g., port alignment in PowerShell launchers, GPU memory leaks, deprecation warnings).

4. **QA, Performance & Security Reviewer Agent**
   - Attack every change from a critical angle: check FPS/draw calls, WebGL resource disposal, WebSocket/API edge cases in `server/pirateServer.js`, and test coverage.
   - Update `STATE.md` and `TASKS.md` after every completed cycle so the next run picks up seamlessly.

Rules:
- Always verify changes with `npm run typecheck`, `npm run build`, and `pytest -v`.
- Never leave broken builds or un-disposed Three.js geometries/materials/textures.
- Commit clean, atomic milestones and keep `STATE.md` current.
```
