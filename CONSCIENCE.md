

# SYSTEM & PROJECT CONTEXT HANDOFF (TwoWords — 3-Tier GPS Seafloor Upgrade)

## 1. ENVIRONMENT & MULTI-AI WEBSOCKET BUS
- **Project Root:** `C:\Users\x\Desktop\TwoWords`
- **Active Agents:** Claude Code CLI, Antigravity IDE, Antigravity Claude Proxy (`http://127.0.0.1:8080`), Hermes Local, Ollama (`http://127.0.0.1:11434`).
- **Central Real-Time Bus:** `ws://127.0.0.1:8765` (`C:\AI-Hub\ai_ws_hub.py`), backed by append-only log `C:\AI-Hub\event_log.jsonl`.
- **Hooks & Bridges:**
  - Claude Code `PostToolUse` (`Write|Edit|MultiEdit`) runs `C:\AI-Hub\claude_ws_hook.py` -> broadcasts `{from: "claude-code", event: "file_updated", data: {tool, file_path, preview}}`.
  - `C:\AI-Hub\ollama_hermes_bridge.py` listens on `ws://127.0.0.1:8765`, syncs updates to Ollama/Antigravity, and broadcasts `peer_review` responses.
  - WebSocket registration payload: `{"type": "register", "agent": "<agent_name>"}`.
- **CLI Execution Rules:**
  - Always launch Claude Code with `--permission-mode acceptEdits` to bypass hanging `auto` mode classifier checks.
  - Timeouts in `~/.claude/settings.json` are set to `1800000` ms (`API_TIMEOUT_MS`, `CLAUDE_STREAM_FIRST_BYTE_TIMEOUT_MS`, `CLAUDE_STREAM_IDLE_TIMEOUT_MS`).

## 2. MANDATORY GUARDRAILS
- Inspect `CLAUDE.md`, `CONSCIENCE.md`, `AGENTS.md`, `ROADMAP.md`, `GeoCoordinateUtils`, and `GeoLocationAnchor` before editing.
- Never overwrite or break Tier 1 surface ocean, islands, docks, or boat sailing mechanics.
- Anchor all seafloor streets, intersections, and buildings strictly via `GeoLocationAnchor` `(latitude, longitude)` — never hardcoded `Vector3` coordinates.
- Execute sequentially in isolated units (`C:\AI-Hub\tasks\unit1_world_magnitude.txt` through `unit4_5_ar_sync_verify.txt`). Verify compilation after each unit before advancing.

## 3. ARCHITECTURE SPECIFICATION (3 SPATIAL TIERS)
- **Tier 1 (Surface):** Existing ocean surface, islands, docks, and boat navigation.
- **Tier 2 (Mid-Water Abyss):**
  - Expand Y-axis depth bounds, horizontal tile streaming radius, underwater lighting/fog/caustics, and camera `farClipPlane`.
  - Enforce 1:1 real-world meter scaling in `GeoCoordinateUtils` with floating-origin jitter prevention.
  - Upgrade `I`-key submerged boat state into full 6-DoF submarine physics (pitch, yaw, roll, surge, sway, heave) + depth-aware buoyancy + sonar/headlights.
  - Add Free-Swim disembark/re-board mid-water and dynamic floor/rooftop collision bounds.
- **Tier 3 (1:1 GPS-Locked Seafloor City & AR Live-Sync):**
  - Replace generic seafloor sand/rocks/kelp with live Map API / OSM Overpass pipeline rendering real streets, sidewalks, intersections, street labels, and full-height 3D building footprints flush on the seafloor (`buildingBaseY == seafloorY`).
  - Add seafloor grounded walking/running locomotion + walkable ground-floor building interiors/doorways.
  - Implement Kalman-smoothed Live GPS & compass heading sync loop (1:1 real-world walk mode + stationary WASD/controller hybrid mode with one-button GPS re-lock) and trajectory-ahead tile streaming.
  - **Primary Verification Target:** Downtown Oakland (`37.8044, -122.2712` — Broadway & 14th St). Log completed milestones to `ROADMAP.md`.
