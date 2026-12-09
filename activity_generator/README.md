# Two Words Activity Generator

Pure-Python activity generation engine for **Two Words**, implementing `TWO_WORDS_ALGORITHM.md`:

1. **Primary:** ConceptNet 5 (`UsedFor`, `CapableOf`, `AtLocation`, `HasPrerequisite`, `HasSubevent`, `Causes`, `MotivatedByGoal`, `Desires`, `RelatedTo`, `IsA`, `HasA`) with rate-limiting and local dump support.
2. **Secondary:** Semantic embeddings (`sentence-transformers` `all-MiniLM-L6-v2` when installed, with a lightweight offline n-gram fallback).
3. **Tertiary (optional):** Grounded local LLM phrasing via Ollama (`ENABLE_LLM_PHRASING=true`).
4. **Caching & Offline:** Two-tier in-memory + JSON file cache and graceful offline fallback.

## Python Usage

```python
from activity_generator import generate_activities

activities = generate_activities("coffee", "park")
for item in activities:
    print(item["score"], item["source"], item["activity"])
```

## FastAPI Service

Start the API server:

```bash
uvicorn activity_generator.api:app --reload --port 8000
```

Endpoints:
- `GET /health`
- `POST /api/activities` with `{"word1": "coffee", "word2": "park"}`
- `GET /api/activities?word1=coffee&word2=park`

## Environment Variables

- `CONCEPTNET_BASE_URL` (default: `https://api.conceptnet.io`)
- `CONCEPTNET_DUMP_PATH` (optional path to local `.json` or `.jsonl` ConceptNet dump)
- `TWOWORDS_OFFLINE_ONLY` (`true`/`false`, default: `false`)
- `ENABLE_EMBEDDINGS` (`true`/`false`, default: `true`)
- `EMBEDDING_MODEL` (default: `all-MiniLM-L6-v2`)
- `ENABLE_LLM_PHRASING` (`true`/`false`, default: `false`)
- `OLLAMA_BASE_URL` (default: `http://localhost:11434`)
- `OLLAMA_MODEL` (default: `llama3.2`)
- `ACTIVITY_CACHE_DIR` (default: `.cache/twowords_activities`)
