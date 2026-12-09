"""Unit tests for two_words/activity_engine and two_words/api/main.py."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Ensure two_words/ is on sys.path when running pytest from repo root
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from activity_engine import ActivityGenerator, generate_activities
from activity_engine.conceptnet_local import normalize_word, word_variants
from api.main import app


def test_normalize_and_variants() -> None:
    assert normalize_word("  Coffee Shop! ") == "coffee_shop"
    assert "coffee" in word_variants("coffees")
    assert "parks" in word_variants("park")


def test_local_dump_overlap_ranking(tmp_path: Path) -> None:
    dump_path = tmp_path / "conceptnet_dump.json"
    dump_data = {
        "coffee": [
            {"start": "coffee", "end": "cafe", "relation": "AtLocation", "weight": 3.0},
            {"start": "coffee", "end": "morning", "relation": "UsedFor", "weight": 2.0},
        ],
        "book": [
            {"start": "book", "end": "cafe", "relation": "AtLocation", "weight": 2.5},
            {"start": "book", "end": "reading", "relation": "UsedFor", "weight": 3.2},
        ],
    }
    dump_path.write_text(json.dumps(dump_data), encoding="utf-8")

    gen = ActivityGenerator(
        dump_path=dump_path,
        cache_dir=tmp_path / "cache",
        enable_embeddings=False,
    )
    activities = gen.generate("Coffee", "Book")

    assert 6 <= len(activities) <= 12
    assert any("cafe" in str(a["activity"]).lower() for a in activities)
    assert float(activities[0]["score"]) >= float(activities[-1]["score"])


def test_offline_fallback(tmp_path: Path) -> None:
    results = generate_activities(
        "rain",
        "umbrella",
        cache_dir=tmp_path / "cache",
        enable_embeddings=False,
    )
    assert len(results) >= 6
    for item in results:
        assert "activity" in item
        assert "score" in item
        assert item["source"] in {"conceptnet", "embedding", "hybrid", "llm"}


def test_empty_input_raises(tmp_path: Path) -> None:
    gen = ActivityGenerator(cache_dir=tmp_path / "cache")
    with pytest.raises(ValueError):
        gen.generate("  ", "park")


def test_fastapi_endpoints() -> None:
    client = TestClient(app)
    assert client.get("/health").status_code == 200
    resp = client.post("/api/activities", json={"word1": "coffee", "word2": "park"})
    assert resp.status_code == 200
    assert len(resp.json()["activities"]) >= 6
