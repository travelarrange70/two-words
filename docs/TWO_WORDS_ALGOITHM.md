# Two Words – Activity Generation Algorithm (Offline-First)

## Core Goal
Build a completely offline-capable system that takes any two words and returns a ranked list of concrete, doable real-world activities related to both words.

This is the core of the *Two Words* GPS intention game.  
**No external API calls allowed at runtime.**

## Architecture (Strict Priority)

1. **Local ConceptNet + Numberbatch** (Primary)
   - Local dump only
   - Focus on: UsedFor, CapableOf, AtLocation, HasPrerequisite, HasSubevent, Causes, MotivatedByGoal, RelatedTo

2. **Local Embeddings**
   - GloVe, FastText, or all-MiniLM-L6-v2 style models that run offline
   - Midpoint vector + nearest neighbors + ranking of ConceptNet results

3. **Template Engine** (always-on fallback)

4. **Local LLM** (optional phrasing only – Ollama or project-local model)

## Output
Return 6–12 activities. Each must include:
- activity (short actionable sentence)
- score
- source (conceptnet / embedding / template / hybrid / llm)
- related_concepts (optional)

## Hard Rules
- 100% offline after initial data/model setup
- Clean typed Python
- Strong local caching
- Graceful degradation
- Easy to call from web frontend and future mobile app
- Pure algorithm separated from any API layer

## Implementation Order
1. Local ConceptNet loader + basic related concepts
2. Local embedding support + midpoint / nearest-neighbor
3. Ranking & combination engine
4. Template system
5. Optional local LLM phrasing
6. Caching
7. Clean public interface + optional FastAPI endpoint
8. Tests

Follow this document strictly. Do not introduce runtime external API dependencies.