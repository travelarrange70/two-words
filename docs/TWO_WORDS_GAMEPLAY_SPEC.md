# Two Words — Dynamic Semantic & Geographic Gameplay Specification

## 1. Core Gameplay Loop
Every aspect of gameplay is driven dynamically by the player's active **Two Words** (`word_a`, `word_b`) combined with their live **GPS coordinates** (`lat`, `lng`):
- **Locations:** Dynamically surface and rank the closest real-world POIs and map anchors semantically aligned with the player's two words.
- **Activities:** Generate 6–12 concrete, doable real-world quests/activities anchored to those nearby locations using offline ConceptNet relations (`AtLocation`, `UsedFor`, `CapableOf`, `HasSubevent`, `MotivatedByGoal`) and `all-MiniLM-L6-v2` midpoint embeddings.
- **Activity Loop & Mutations:** Completing or interacting with an activity updates the player's session state and dynamically suggests next-step two-word mutations or nearby chained activities.
- **People (Player Matching):** Continuously match nearby players based on both geographic proximity and semantic resonance between their chosen two words, generating a shared bridge activity at a convenient midpoint venue.

## 2. Hybrid Scoring Formulas
Rank every candidate location, activity, and player encounter using a weighted blend of semantic fit and physical proximity:

### 2.1 Location / Activity Score
```
total_score = (0.60 * semantic_similarity) + (0.40 * spatial_closeness_decay)
```
Where:
- `semantic_similarity` $\in [0, 1]$ is computed from the `all-MiniLM-L6-v2` midpoint vector of `(word_a, word_b)` against the candidate POI/activity text, boosted by ConceptNet relation matches (`AtLocation`, `UsedFor`, `CapableOf`, `MotivatedByGoal`).
- `spatial_closeness_decay` $= \max(0.0, 1.0 - \frac{\text{distance\_m}}{\text{radius\_m}})$ using Haversine distance.

### 2.2 Player-to-Player Match Score
```
match_score = (0.55 * semantic_resonance) + (0.45 * spatial_closeness_decay)
```
Where:
- `semantic_resonance` $\in [0, 1]$ combines cosine similarity between Player A's two-word midpoint vector and Player B's two-word midpoint vector with cross-pair ConceptNet bridge concepts.
- `spatial_closeness_decay` $= \max(0.0, 1.0 - \frac{\text{player\_distance\_m}}{\text{encounter\_radius\_m}})$.
- High-resonance nearby players surface a shared two-word bridge activity anchored at the geographic midpoint `( (lat_a + lat_b)/2, (lng_a + lng_b)/2 )` or nearest midpoint venue.

## 3. Hard Technical Constraints
- **100% Offline Core Engine:** Zero external API calls at runtime; all ConceptNet lookups and `all-MiniLM-L6-v2` inference run locally with SQLite/in-memory caching for sub-50ms gameplay responsiveness.
- **Real-Time Reactivity:** Moving geographically or changing either word immediately recalculates nearby activities, map pins, and player matches over the local FastAPI / WebSocket layer.

## 4. `activity_engine/` Pure Python Interfaces
- `generate_local_activities(word_a: str, word_b: str, lat: float, lng: float, radius_m: float = 1500.0) -> list[GeoActivity]`
- `match_nearby_players(player_state: PlayerState, nearby_players: list[PlayerState], encounter_radius_m: float = 2000.0) -> list[PlayerMatch]`
- `suggest_word_mutations(word_a: str, word_b: str, completed_activity: str) -> list[tuple[str, str]]`
