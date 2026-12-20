# Two Words – Activity Generation Algorithm

## Goal
Build a robust, reusable system that takes **any two words** and produces a ranked list of **concrete, doable real-world activities** that meaningfully relate to both words (or a clear combination of them).

This powers the core of the *Two Words* GPS intention game.

## Preferred Architecture (in priority order)

### Primary: ConceptNet (structured common-sense knowledge)
- Use ConceptNet 5 as the main source of grounded relations.
- Key relations to exploit:
  - `UsedFor`, `CapableOf`, `AtLocation`
  - `HasPrerequisite`, `HasSubevent`, `HasFirstSubevent`, `HasLastSubevent`
  - `Causes`, `MotivatedByGoal`, `Desires`
  - `RelatedTo`, `IsA`, `HasA`
- Query both input words (and light variants).
- Find overlaps, chains, and high-weight connections between the two words.
- Prefer the official API (`https://api.conceptnet.io`) with proper rate-limit handling, plus support for a local ConceptNet dump for full offline mode.

### Secondary: Semantic Embeddings
- Use embeddings (GloVe, FastText, or modern sentence embeddings such as `all-MiniLM-L6-v2`) to:
  - Find nearest neighbors
  - Compute midpoint / average vector between the two words
  - Rank ConceptNet results by semantic closeness
- Prefer models that can run fully offline.

### Tertiary / Polish: LLM Phrasing (optional but recommended)
- Use a local LLM (Ollama / similar) only for final activity phrasing and light creativity.
- Always ground the LLM with ConceptNet + embedding candidates so it stays on-theme.
- Never rely on pure LLM generation as the only source.

## Required Output Format
Return a list of activities, each containing at minimum:
- `activity` (short, actionable sentence)
- `score` / confidence
- `source` (conceptnet / embedding / hybrid / llm)
- `related_concepts` (optional, for debugging / UI)

Aim for 6–12 high-quality activities per request. Mix practical, playful, and slightly unexpected ideas. Prefer things a person could actually go do in the real world.

## Technical Requirements
- Written primarily in **Python**.
- Clean, well-documented functions / classes.
- Easy to call from a web frontend (React) and later from mobile.
- Strong offline support (local ConceptNet dump + local embeddings + optional local LLM).
- Caching layer (Redis or simple in-memory / file cache) for repeated word pairs.
- Graceful degradation: if ConceptNet is unavailable, fall back to embeddings → templates → LLM.
- Input normalization (lowercase, strip, basic cleaning).
- Rate-limit and error handling for the ConceptNet API.
- Unit tests for core logic.
- Clear configuration (API keys not required for ConceptNet public API, but support env vars for future services).

## Integration Notes
- The system should eventually be exposable as a simple REST / WebSocket endpoint so the existing web app and future mobile app can call it easily.
- Keep the core algorithm pure (no UI code mixed in).
- Design with GPS / location later in mind (activities can later be filtered or enriched by location, but that is out of scope for the first version).

## Implementation Order (follow this)
1. Basic ConceptNet client + relatedness / related concepts lookup.
2. Simple combination / ranking logic for two words.
3. Activity phrasing (templates first, then optional LLM).
4. Embedding support for better ranking and fallback.
5. Caching + offline mode.
6. Clean API / service layer.
7. Tests + documentation.

## Style & Quality
- Prefer clear, readable Python over clever one-liners.
- Use type hints.
- Log important decisions (which relations were used, why a candidate was ranked high).
- Make it easy for Claude (or a human) to extend later with more relations or better ranking.

When implementing or modifying this system, always refer back to this document.