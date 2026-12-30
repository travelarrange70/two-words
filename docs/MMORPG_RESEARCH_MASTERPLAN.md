# TwoWords — MMORPG Research Report & Masterplan

- **Date:** 2026-12-30
- **Repository:** `C:\Users\x\Desktop\TwoWords` (`main`, `origin/main` at `8bec0f2`)
- **Scope:** Gameplay, Architecture & Client-Server Wiring, Art Direction & Rendering/UI
- **Reference Games:** *Sea of Thieves*, *The Legend of Zelda: The Wind Waker*, *Genshin Impact*, *Subnautica*, *Old School RuneScape*, *Albion Online*, *Final Fantasy XIV*

---

## Executive Summary

Three parallel research passes audited the TwoWords codebase (`src/`, `server/`, `Assets/Scripts/`) against proven MMORPG engineering and design patterns. While TwoWords already has a strong foundation (dual REST/WebSocket transport, 80-building OSM submerged city with Unity parity gate, `StateMachine` + `AbilitySystem`, anime HUD, offline-first `IdlePirateEngine`, social/raid systems), four high-impact gaps currently hold it back from feeling and scaling like a cohesive MMORPG:

1. **Broken Web ↔ Server ↔ Unity contracts** causing Unity positions and events to drop silently, loot payloads to mismatch, and saves to overwrite a single global file.
2. **Unbounded broadcasting & client-authoritative combat** (`pirateServer.js` lacks spatial AOI, tick batching, WS heartbeats, and server-side validation).
3. **240 draw calls for 80 submerged buildings** on Web (plus 160 physics colliders in Unity) and flat emissive intensity that compresses underwater depth cues.
4. **Disconnected verticality** between the surface (`0m`), Twilight Shelf (`-60m`), and GPS-anchored submerged city (`-120m`).

This document captures the full research findings and a phased **4-Phase Masterplan** with concrete file targets and verification gates.

---

## Part 1: Research Findings by Pillar

### 1.1 Gameplay & Core Loops

**What TwoWords already has**
- Vertical world: crystal-clear ocean (`y = 0`), Twilight Shelf (`-60m`), submerged real-world city (`-120m` seabed / `-119.85m` street) with 80 `/api/buildings` records and moving submerged traffic (`src/engine/submergedWorld.ts`).
- Sailing & combat: `StateMachine` + `AbilitySystem` (`wind.dash` 1.6s cooldown, `cannonCooldownDuration = 0.45s`), disembark (`G`), 4 named islands with docks/nameplates, 28+ tokens/items, hit-stop frames, input buffering (`src/engine/playerController.ts`, `src/engine/combatVfx.ts`, `src/ui/locationScreenModal.ts`).
- Social & retention: live fleet chat, quick emotes/flares, leaderboard, crew/party invites, shared beacons, faction territory capture, daily bounty quests, co-op raid bosses, minimap radar, and offline-first `IdlePirateEngine` (8h cap, word-pair resonance, crew rank promotion).

**MMORPG Patterns to Adopt**
- **Verticality as escalating risk/reward (*Subnautica*)**: Give `0m` (Surface), `-60m` (Twilight Shelf), and `-120m` (Seabed) distinct audio, atmosphere, tension, and rewards:
  - `0m`: bright anime sky, shanties, fast wind sailing, territory wars, safe harbors.
  - `-60m`: muffled low-pass audio filter, bioluminescent particles, dive-air/pressure tension, floating salvage.
  - `-120m`: high-value GPS-anchored building vaults, roaming abyssal hazards, and thermal updrafts/anchor tethers for fast return.
- **Travel as a micro-loop (*Wind Waker* / *Sea of Thieves*)**: Wind-angle speed payoffs (rim trails, billowing sails, subtle FOV widen) and clear horizon "weenies" (lighthouses, sky flares, glowing submerged shafts).
- **Low-friction social signaling (*Sea of Thieves*)**: Auto-fire visible sky flares on raid boss spawns and color-coded shared treasure beacons so solo players converge without typing.
- **Tangible, rotating economy (*Sea of Thieves* / *OSRS*)**: Tag salvage by source type and rotate a daily **"2x Demand"** bonus across the 4 named islands at `SeaMerchantShrine` docks.
- **Long-term collection & celebratory idle return (*OSRS* / *Genshin Impact*)**: Pair the 80 GPS buildings and 4 islands with a persistent "Charted & Salvaged" checklist, and surface `OfflineVoyageSummary` immediately as a claimable "Voyage Log" card on launch.
- **Surface ↔ Submerged quest loop**: Link surface/island clues to specific GPS-anchored building IDs at `-120m`; salvaging that building grants a surface buff or flare for territory wars/raids.

---

### 1.2 Architecture & Client-Server Wiring

**Strengths**
- Dual-transport backend (`server/pirateServer.js`): REST + `/ws/fleet` (`maxPayload: 16KB`), merges HTTP and WS peers in `/api/fleet/sync`.
- Decoupled web event bus: `MmoReplicationClient` (`src/mmo/mmoClient.ts`) bridges `gameEventBus` (`state:changed`, `ability:activated`, `world:interact`) to a pluggable `PacketSender`.
- Resilient OSM caching: `/api/buildings` caches Overpass API responses (50-entry cap, 3.5s abort timeout, Oakland fallback).

**Critical Bugs & Bottlenecks Found**
| Issue | Location | Impact |
|---|---|---|
| Unity sends `latitude`/`longitude`, server expects `lat`/`lng` | `Assets/Scripts/BackendNetworkManager.cs` ↔ `server/pirateServer.js` | Unity player positions are silently dropped |
| Unity deserializes `pois`, server returns `{ success, count, events }` | `Assets/Scripts/BackendNetworkManager.cs` ↔ `server/pirateServer.js` | Unity always parses `pois == null` |
| Web sends `{ playerId, itemId, valueDoubloons }`, server reads `{ thiefId, victimName }` | `src/services/pirateApi.ts` ↔ `server/pirateServer.js` | Loot payload mismatch; random loot rolled |
| Single global `server/player_save.json` & hardcoded leaderboard `'p3'` | `server/pirateServer.js` | Cross-player save clobbering |
| Global `broadcast()` on every `position` message | `server/pirateServer.js` | $O(N^2)$ bandwidth, no spatial AOI or tick batching |
| No WS `ping`/`pong` sweep or client backoff | `server/pirateServer.js`, `src/mmo/mmoClient.ts` | Zombie sockets linger indefinitely |
| Client-authoritative combat/loot | `server/pirateServer.js` | Trusts client damage, winners, and rewards |

**Recommended Architecture**
- **Canonical DTO Schema**: Standardize on `lat`/`lng` (WGS84 decimal degrees, 6-decimal precision) and `altitude` (meters) across REST, WS, Web, and Unity, anchored to the shared `GET /api/gps/lock` origin.
- **3×3 Spatial Grid AOI**: Bucket players/events by `Math.floor(lat / 0.003)` (~250–500m cells) and broadcast only to the player's cell + 8 neighbors.
- **5–10 Hz Batched Snapshot Ticks**: Record dirty state and flush `fleet_snapshot` diffs at 5–10 Hz instead of relaying every raw frame.
- **Prediction + Snapshot Interpolation**: Keep local movement immediate; buffer 2–3 remote snapshots and lerp/slerp with ~150–250ms render delay.
- **30s WS Heartbeat + Exponential Backoff**: Server sweeps dead sockets every 30s; clients reconnect with jittered backoff (`1s → 2s → 4s → max 30s`).
- **Server-Authoritative Actions**: Proximity checks (`radiusMeters + grace`), per-player cooldowns, and server-side damage/reward calculation.

---

### 1.3 Art Direction, Rendering & UI

**Current Bottlenecks**
- `src/engine/submergedWorld.ts` (`loadSubmergedBuildings`) creates **3 separate objects per building** (`mesh` + `roofCap` + `edges`) and allocates `new THREE.EdgesGeometry(boxGeo)` *inside* the loop → **240 draw calls** for 80 buildings.
- `Assets/Scripts/UnitySubmergedWorldParity.cs` creates **160 primitive GameObjects** with physics colliders left attached.
- `wallMat` uses `emissiveIntensity: 0.9` on *every* building and `edgeMat` uses `opacity: 1.0`, flattening depth cues and competing with the Twilight Shelf (`-60m`).
- Seabed is a flat `MeshBasicMaterial({ color: 0x05182b })` plane with no caustics or atmospheric gradient.

**Vertical Stratum Visual Hierarchy**
| Stratum | Key Lighting & Palette | Fog / Atmosphere | Focal Role |
|---|---|---|---|
| **Surface (`y = 0`)** | Warm key (`#fff7ed`), turquoise-cerulean water (`#0ea5e9` → `#0284c7`) | Crisp horizon haze (`#bae6fd`) | Hero silhouettes (ships, islands, beacons) |
| **Twilight Shelf (`y = -60`)** | Cool teal-indigo (`#0c4a6e`), cyan-mint rails (`#22d3ee`), gold hub markers | Medium exp fog (`#082f49`), light shafts | Wayfinding layer (highways & arches) |
| **Seabed (`y = -120`)** | Deep navy-slate (`#04111f`–`#071d33`), low-emissive walls (`0.2–0.35`) | Dense fog (`#030e1a`), scrolling caustics | Scale & mystery (landmarks `> 40m` bright) |

**Rendering & HUD Patterns**
- **Instancing**: Replace per-building meshes in `submergedWorld.ts` with 2 `THREE.InstancedMesh` objects (bodies + roof caps) + `setColorAt`, dropping 240 draw calls to ~2–3. Hoist `EdgesGeometry` outside the loop or disable at far LOD (`>= 220m`).
- **Stepped Anime Cel-Shading**: Shared 2–3 band `DataTexture` toon ramp (`MeshToonMaterial`) + subtle Fresnel rim highlight (`#7dd3fc` underwater, `#fef3c7` at surface).
- **Unity Parity Optimization**: Strip colliders from decorative submerged building/roof primitives and enable GPU instancing on `bldgMat`.
- **HUD Polish (`src/ui/animeHud.ts`)**: Keep portrait card compact, integrate a subtle depth-stratum accent ring on the view orb, and swap the `box-shadow` pulse animation for cheaper `transform`/`opacity` keyframes for mobile/WebXR frame pacing.

---

## Part 2: Phased Masterplan

### Phase 1 — Contract Integrity & Draw-Call Wins (Immediate, Highest ROI)
- [ ] Fix `BackendNetworkManager.cs` ↔ `server/pirateServer.js` contract mismatches (`lat`/`lng`, `events` vs. `pois`).
- [ ] Reconcile `pirateApi.reportLoot()` payload with `POST /api/fleet/loot`.
- [ ] Replace global `server/player_save.json` with atomic per-`playerId` saves and remove hardcoded `'p3'` leaderboard update.
- [ ] Convert `loadSubmergedBuildings()` in `src/engine/submergedWorld.ts` to `THREE.InstancedMesh` (bodies + roof caps) and hoist `EdgesGeometry` out of the loop.
- [ ] Strip physics colliders from decorative building/roof primitives in `Assets/Scripts/UnitySubmergedWorldParity.cs` and enable GPU instancing.
- **Gate:** `npm run check`, `pytest`, `node scripts/check-submerged-parity.cjs`, and contract smoke tests pass.

### Phase 2 — Real-Time MMO Networking & Server Authority
- [ ] Add 30s WS `ping`/`pong` zombie-socket reaper in `server/pirateServer.js`.
- [ ] Implement 3×3 spatial grid AOI (`~0.003°` cells) and 5–10 Hz batched `fleet_snapshot` diffs.
- [ ] Wire `MmoReplicationClient` (`src/mmo/mmoClient.ts`) to live `/ws/fleet` with exponential-backoff reconnect and a 150–250ms remote interpolation buffer.
- [ ] Add proximity + cooldown validation and server-side damage/reward calculation to `/api/fleet/events/engage`, `raid_damage`, and `battle_result`.
- **Gate:** Multi-client WS load/reconnect check passes with bounded broadcasts and zero dropped heartbeats.

### Phase 3 — Visual Hierarchy, Cel-Shading & Mobile/WebXR Polish
- [ ] Re-tune building emissives (`0.9` → `~0.25`, bright beacons only on tall/commercial landmarks).
- [ ] Add animated scrolling caustics on the seabed plane (`-120m`) and subtle depth-band fog transitions (`0m` / `-60m` / `-120m`).
- [ ] Apply a shared 2–3 band `MeshToonMaterial` gradient + Fresnel rim highlight on islands/buildings/arches.
- [ ] Add 2-tier LOD (`< 220m` full vs. `>= 220m` body only) and replace `box-shadow` pulse in `src/ui/animeHud.ts` with `transform`/`opacity` pulse + subtle depth-stratum ring.
- **Gate:** `npm run check` passes; submerged draw calls reduced from ~240 to `< 60`.

### Phase 4 — Deep Gameplay Loop & Retention
- [ ] Add depth-band audio low-pass filter (`< -10m`), dive-air/pressure gauge, and upward bubble/thermal-vent return boosts (`src/engine/playerController.ts`, `src/engine/audioSfx.ts`).
- [ ] Wire **Vertical Clue-to-Vault** quests linking surface clues to specific GPS-anchored building IDs at `-120m` with depth-tagged beacons on 3D water column, `minimapRadar.ts`, and `2dmap`.
- [ ] Add rotating daily **"2x Demand"** bonus across the 4 named islands in `src/engine/seaMerchantShrine.ts`.
- [ ] Add telegraphed co-op raid boss phases (water ring AoE, `-60m` dive phase, weak-point window) + auto sky flare on spawn.
- [ ] Wire `onOfflineSummary` into a claimable "Voyage Log" modal and add a persistent **80-building / 4-island Collection Log** (`src/engine/idlePirateEngine.ts`, `src/ui/idlePirateHud.ts`).
- **Gate:** End-to-end playtest covers sail → clue → dive `-60m`/`-120m` → salvage → 2x harbor turn-in → offline summary claim.

---

## Known Environment Notes
- Unity Editor is not installed on this machine; full Unity C# build remains blocked by pre-existing `Packages/com.cesium.unity/Source/Editor/CesiumCameraController.cs` (`CS1061` `ReadOnlyArray<InputBinding>.Any`).
- Current parity check `node scripts/check-submerged-parity.cjs` passes (`PARITY OK`, 80 buildings).
