# 🧠 TwoWords Multi-Agent & Human Collaborative Agreement

> **MANDATORY INSTRUCTION FOR ALL AI AGENTS & DEVELOPERS:**
> Antigravity, Claude Code, Gemini CLI, Cursor, Visual Studio, and Unity Editor **MUST** coordinate via `SHARED_BRAIN.json` and `brain-sync.ps1`.

---

## 🔑 The Single-File Lock Rule
To ensure zero merge conflicts and seamless real-time immersion work:
1. **Never edit files without checking the lock.**
2. Run `powershell -File C:\Users\x\.antigravity-shared-memory\brain-sync.ps1 status` before major code changes.
3. If a file is locked by the User or another agent, **do not touch it** until released.
4. When you need to edit a file, run:
   ```powershell
   powershell -File C:\Users\x\.antigravity-shared-memory\brain-sync.ps1 lock -File "<filename>" -Agent "<AgentName>" -Purpose "<what you are doing>"
   ```
5. When finished and tests pass, release the lock:
   ```powershell
   powershell -File C:\Users\x\.antigravity-shared-memory\brain-sync.ps1 unlock -Agent "<AgentName>"
   ```

---

## 🛠️ Tool Integration

### 1. PowerShell / Terminal
- `.\brain-sync.ps1 status` — View active goal, agent roster, file lock, and recent events.
- `.\brain-sync.ps1 lock -File "index.html" -Agent "Antigravity"` — Lock a file.
- `.\brain-sync.ps1 unlock -Agent "Antigravity"` — Release lock.
- `.\brain-sync.ps1 log -Agent "Antigravity" -ActionText "Added Three.js WebXR bridge"` — Log event.

### 2. Unity Editor
- Open menu: **`TwoWords` > `🧠 Shared Brain & Lock Window`**
- One-click acquire / release lock directly from inside Unity when testing scenes or tweaking shaders.

### 3. Visual Studio
- Run the PowerShell commands in the integrated Terminal or view `SHARED_BRAIN.json` directly.

### 4. Background Auto-Daemon
- Run `node scripts/brain-watcher.cjs` to automatically detect file changes across external IDEs and broadcast them to the shared brain.

---

## 🌍 Mandatory Geo-GPS Anchoring & Submerged World Rule
1. **Strict GPS Coordinate Anchoring:** All ships, routes, quest beacons, and POIs in Anime Mode (and 2D/AR) **must** be anchored to their true `(lat, lon)` GPS coordinates via the shared geo-projection—never arbitrary unanchored world coordinates.
2. **Submerged Real-World Layer:** The entire real world of TwoWords is underwater beneath a translucent cel-shaded ocean (`y = 0`), with real-world street networks and buildings from Maps/OSM/API data rendered on the seabed (`y < 0`) so players sail over the flooded real world.
