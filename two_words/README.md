# Two Words — Offline-First Activity Engine

100% offline-first activity generation engine implementing `TWO_WORDS_ALGORITHM.md`:

1. **Primary:** Local ConceptNet dump (`two_words/data/conceptnet/*.json` or `.jsonl`, or `CONCEPTNET_DUMP_PATH`).
2. **Secondary:** Local semantic embeddings (`all-MiniLM-L6-v2` via `sentence-transformers`, with pure-Python n-gram fallback).
3. **Fallback:** Offline-safe real-world activity templates (`templates.py`).
4. **Optional Polish:** Local Ollama LLM phrasing (`ENABLE_LLM_PHRASING=true`).
5. **Caching:** Two-tier in-memory + JSON file cache (`cache.py`).

## Python Usage

```python
from two_words.activity_engine import generate_activities

activities = generate_activities("coffee", "park")
for item in activities:
    print(item["score"], item["source"], item["activity"])
```

## FastAPI Service

```bash
uvicorn two_words.api.main:app --reload --port 8000
```

Endpoints:
- `GET /health`
- `POST /api/activities` (`{"word1": "coffee", "word2": "park"}`)
- `GET /api/activities?word1=coffee&word2=park`

## Tests

```bash
python -m pytest two_words/tests/test_activity_engine.py -v
```
