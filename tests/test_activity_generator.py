"""Unit tests for the Two Words activity generator."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from activity_generator import ActivityGenerator, GeneratorConfig, generate_activities
from activity_generator.api import app
from activity_generator.conceptnet import normalize_word, word_variants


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

    cfg = GeneratorConfig(
        conceptnet_dump_path=str(dump_path),
        cache_dir=str(tmp_path / "cache"),
        offline_only=True,
        enable_embeddings=False,
    )
    gen = ActivityGenerator(config=cfg)
    activities = gen.generate("Coffee", "Book")

    assert 6 <= len(activities) <= 12
    assert any("cafe" in a.activity.lower() for a in activities)
    assert activities[0].score >= activities[-1].score


def test_offline_fallback_without_conceptnet(tmp_path: Path) -> None:
    cfg = GeneratorConfig(
        cache_dir=str(tmp_path / "cache"),
        offline_only=True,
        enable_embeddings=False,
    )
    results = generate_activities("rain", "umbrella", config=cfg)

    assert len(results) >= 6
    for item in results:
        assert "activity" in item and isinstance(item["activity"], str)
        assert "score" in item and isinstance(item["score"], float)
        assert item["source"] in {"conceptnet", "embedding", "hybrid", "llm"}


def test_invalid_empty_input_raises(tmp_path: Path) -> None:
    cfg = GeneratorConfig(cache_dir=str(tmp_path / "cache"), offline_only=True)
    gen = ActivityGenerator(config=cfg)
    with pytest.raises(ValueError):
        gen.generate("   ", "park")


def test_fastapi_endpoints() -> None:
    client = TestClient(app)

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    post_resp = client.post("/api/activities", json={"word1": "coffee", "word2": "park"})
    assert post_resp.status_code == 200
    data = post_resp.json()
    assert data["word1"] == "coffee"
    assert data["word2"] == "park"
    assert len(data["activities"]) >= 6

    get_resp = client.get("/api/activities", params={"word1": "music", "word2": "beach"})
    assert get_resp.status_code == 200
    assert len(get_resp.json()["activities"]) >= 6
