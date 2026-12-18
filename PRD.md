d# TwoWords — Product Requirements Document (PRD)

## 1. Product Vision

**TwoWords** is an offline-first, GPS-anchored 3D/2.5D anime MMORPG and real-world exploration game. Every player chooses **Two Words** (`word_a`, `word_b`), which dynamically generate nearby real-world quests, submerged street/building exploration, and **Co-op Bridge** encounters with resonant players.

## 2. Target Audience & Platforms

- **Platforms:** Mobile & Desktop Web PWA (Three.js + MapLibre GL + Vite 8), Unity 3D AR (ARCore Geospatial + Cesium 3D Tiles).
- **Players:** Casual explorers, anime/JRPG fans, and social commuters looking for bite-sized, real-world semantic quests.

## 3. Core Functional Requirements

| ID | Requirement | Status |
| ---- | ------------- | -------- |
| FR-1 | **Two-Word Input & Live Mutation:** Players enter `word_a` and `word_b` in `TwoWordsQuestHud` and receive 6–12 ranked local quests + next-step Two-Word mutation chips. | Implemented |
| FR-2 | **100% Offline Semantic Engine:** `activity_engine/` computes `all-MiniLM-L6-v2` midpoint embeddings + ConceptNet relations (`AtLocation`, `UsedFor`, `CapableOf`, `HasSubevent`, `MotivatedByGoal`) with SQLite caching (<50ms). | Implemented |
| FR-3 | **Co-op Player-to-Player Matching:** `match_nearby_players` (`0.55 * semantic_resonance + 0.45 * spatial_closeness_decay`) surfaces **🤝 Co-op Bridge** midpoint quests. | Implemented |
| FR-4 | **Submerged Real-World Layer:** `SubmergedWorldManager` renders OSM streets & buildings on the seabed (`y < 0`) beneath the cel-shaded ocean (`y = 0`), strictly anchored to `(lat, lon)`. | Implemented |
| FR-5 | **Anime 3D & 2.5D Sprite Rendering:** Cel-shaded `MeshToonMaterial` + Fresnel rim lighting + Inverted Hull ink outlines + `SpriteAnimator` 2.5D billboards. | Implemented |
| FR-6 | **Accessibility & Offline Save:** `R` key / `prefers-reduced-motion` toggle, `H` key controls legend, and `localSave.ts` offline persistence for doubloons & upgrades. | Implemented |

## 4. Non-Functional Requirements

- **Performance:** Main JS bundle `< 100 kB` gzipped (`vendor-three` & `vendor-maplibre` code-split via `rolldownOptions.output.manualChunks`).
- **Privacy:** Zero third-party tracking SDKs; GPS coordinates used strictly for local spatial anchoring and opted-in fleet sync.
- **Multi-Agent Coordination:** All AI agents and Unity/VS editors coordinate via `SHARED_BRAIN.json` and `brain-sync.ps1`.
