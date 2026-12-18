"""Unit tests for the offline-first geographic & player-matching activity_engine."""

from __future__ import annotations

from fastapi.testclient import TestClient

from activity_engine import (
    PlayerState,
    PoiAnchor,
    generate_local_activities,
    haversine_distance_m,
    match_nearby_players,
)
from activity_generator.api import app


def test_haversine_distance_zero_and_positive() -> None:
    assert haversine_distance_m(37.8044, -122.2712, 37.8044, -122.2712) == 0.0
    dist = haversine_distance_m(37.8044, -122.2712, 37.8144, -122.2712)
    assert 1000.0 < dist < 1200.0


def test_generate_local_activities_ranks_and_binds_pois() -> None:
    results = generate_local_activities("coffee", "sketch", 37.8044, -122.2712, radius_m=1500.0)
    assert len(results) >= 1
    assert all(0.0 <= item.total_score <= 1.0 for item in results)
    assert all(item.distance_m <= 1500.0 for item in results)
    assert results == sorted(results, key=lambda x: x.total_score, reverse=True)
    assert len(results[0].next_mutations) >= 1


def test_match_nearby_players_filters_radius_and_creates_bridge() -> None:
    me = PlayerState("p1", "coffee", "sketch", 37.8044, -122.2712, "Alex")
    near = PlayerState("p2", "coffee", "journal", 37.8050, -122.2718, "Sam")
    far = PlayerState("p3", "coffee", "journal", 38.5000, -122.2718, "FarPlayer")

    matches = match_nearby_players(me, [near, far], encounter_radius_m=2000.0)
    assert len(matches) == 1
    assert matches[0].player_id == "p2"
    assert 0.0 <= matches[0].match_score <= 1.0
    assert "Co-op Bridge" in matches[0].bridge_activity


def test_fastapi_geo_and_match_endpoints() -> None:
    client = TestClient(app)
    geo_resp = client.post(
        "/api/geo-activities",
        json={"word_a": "music", "word_b": "park", "lat": 37.8044, "lng": -122.2712},
    )
    assert geo_resp.status_code == 200
    assert len(geo_resp.json()["activities"]) >= 1

    match_resp = client.post(
        "/api/match-players",
        json={
            "player": {"player_id": "p1", "word_a": "music", "word_b": "park", "lat": 37.8044, "lng": -122.2712},
            "nearby_players": [
                {"player_id": "p2", "word_a": "guitar", "word_b": "park", "lat": 37.8050, "lng": -122.2715}
            ],
        },
    )
    assert match_resp.status_code == 200
    assert len(match_resp.json()["matches"]) == 1


def test_syllogism_scoring_and_edge_invariants() -> None:
    from activity_engine.engine import suggest_word_mutations

    # Antipodal Haversine must not raise math domain error
    antipodal_m = haversine_distance_m(0.0, 0.0, 0.0, 180.0)
    assert antipodal_m > 20_000_000.0

    # Stopwords must not be picked as mutation pivots
    mutations = suggest_word_mutations("coffee", "park", "Walk with that from your local spot")
    assert mutations[0][1] in {"walk", "spot"}

    # Hybrid scoring syllogism: total_score == 0.60 * semantic + 0.40 * spatial
    acts = generate_local_activities("coffee", "park", 37.8044, -122.2712, radius_m=1500.0)
    assert acts
    for act in acts:
        assert 0.0 <= act.semantic_similarity <= 1.0
        assert 0.0 <= act.spatial_closeness <= 1.0
        assert 0.0 <= act.total_score <= 1.0
        expected = (0.60 * act.semantic_similarity) + (0.40 * act.spatial_closeness)
        assert abs(act.total_score - expected) < 1e-6
