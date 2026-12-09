"""Unit tests for SpatialPoiDB, travel-mode geo_ranker, and /ws/gameplay."""

from __future__ import annotations

from fastapi.testclient import TestClient

from activity_engine.geo_ranker import build_world_sync_update, resolve_travel_profile
from activity_engine.models import PlayerState, PoiAnchor
from activity_engine.spatial_db import SpatialPoiDB
from activity_generator.api import app


def test_resolve_travel_profile_modes() -> None:
    assert resolve_travel_profile(speed_mps=1.2).mode == "walk"
    assert resolve_travel_profile(speed_mps=5.0).mode == "bike"
    assert resolve_travel_profile(speed_mps=12.0).mode == "transit"
    assert resolve_travel_profile(travel_mode="bike").max_radius_m == 5000.0


def test_spatial_db_upsert_query_and_cache() -> None:
    db = SpatialPoiDB(":memory:")
    poi = PoiAnchor("p1", "Lakeside Cafe", "cafe", 37.8045, -122.2710, ("coffee", "chat"))
    db.upsert_poi(poi, [0.1, 0.2, 0.3])

    rows = db.query_nearby(37.8044, -122.2712, 500.0)
    assert len(rows) == 1
    assert rows[0][0].name == "Lakeside Cafe"
    assert len(rows[0][1]) == 3

    db.set_cached("k1", {"ok": True})
    assert db.get_cached("k1") == {"ok": True}
    db.close()


def test_ws_gameplay_emits_world_sync_update() -> None:
    client = TestClient(app)
    with client.websocket_connect("/ws/gameplay") as ws:
        ws.send_json(
            {
                "player_id": "p1",
                "word_a": "coffee",
                "word_b": "sketch",
                "lat": 37.8044,
                "lng": -122.2712,
                "travel_mode": "bike",
                "nearby_players": [
                    {
                        "player_id": "p2",
                        "word_a": "coffee",
                        "word_b": "journal",
                        "lat": 37.8050,
                        "lng": -122.2715,
                    }
                ],
            }
        )
        msg = ws.receive_json()
        assert msg["type"] == "WORLD_SYNC_UPDATE"
        assert msg["resolved_mode"] == "bike"
        assert msg["active_radius_m"] == 5000
        assert len(msg["activities"]) >= 1
        assert len(msg["nearby_matches"]) == 1
