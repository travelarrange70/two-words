# TwoWords 360-Degree Improvement Masterplan

> Synthesized from codebase audit (`server/pirateServer.js`, `src/services/pirateApi.ts`, `src/engine/gameEngine.ts`, `tests/`).

## Phase 1: Backend Security, Stability & Contract Alignment (`server/pirateServer.js`)
1. **JSON Error Handling & CORS Consistency**: Add global Express error middleware `(err, req, res, next)` returning structured JSON errors instead of default HTML stack traces.
2. **In-Memory Bounds & Input Validation**:
   - Cap `recentAmbitions` (ring buffer, max 100) with strict field allowlisting (`word1`, `word2`, `ambition` max lengths).
   - Clamp numeric bounds on `POST /api/fleet/events/spawn` (`hp`, `reward`, `radiusMeters`, `title`).
   - Add `maxPayload: 16 * 1024` and `verifyClient` origin validation on `WebSocketServer`.
3. **Client–Server WS & REST Contract Alignment**:
   - Emit both `playerId`/`name` and `fromId`/`fromName` (or unified `playerId`/`name`) on WS broadcasts (`fleet_chat`, `fleet_emote`, `fleet_beacon`, `crew_invite`, `territory_capture`, `fleet_whisper`, `duel_challenge`, `raid_damage`).
   - Align `POST /api/fleet/loot` to accept `{ playerId, itemId, valueDoubloons }` (in addition to legacy `{ thiefId, victimName }`) and return `{ ok: true, success: true, doubloons, stolen }`.
4. **Stripe Origin Validation**: Validate `req.headers.origin` against `ALLOWED_ORIGINS` / localhost regex before constructing `success_url` / `cancel_url`.

## Phase 2: Client Reliability, Memory Safety & Type Safety (`src/`)
5. **`FleetSocketClient` Reconnect, Heartbeat & Validation (`src/services/pirateApi.ts`)**:
   - Close existing `ws` before reconnecting, add `close`/`error` handlers with capped exponential backoff, and stop cleanly on `disconnect()`.
   - Add `AbortSignal.timeout(5000)` to `getJson`/`postJson`.
   - Validate finite `lat`/`lng` on incoming `player_moved` WS frames.
6. **`GameEngine` Resource & Listener Disposal (`src/engine/gameEngine.ts`, `src/engine/interactiveWorldProps.ts`)**:
   - Store bound `pointermove` / `pointerup` handlers and remove them in `dispose()`.
   - Dispose `worldProps`, `animeWater`, `skyDome`, `playerMesh`, and `avatarMesh` geometries/materials in `dispose()`.

## Phase 3: Test Coverage Expansion (`tests/`, `package.json`)
7. **Unified Test Runner**: Update `package.json` `"test"` script to `node --test tests/*.test.mjs` so `spatialIndex.test.mjs` is always executed.
8. **Expand `tests/pirateServer.test.mjs`**: Add integration tests for JSON error handling on malformed bodies, `recentAmbitions` bounds/validation, `fleet/events/spawn` clamping, and WS `join` -> `fleet_chat` round-trip.
