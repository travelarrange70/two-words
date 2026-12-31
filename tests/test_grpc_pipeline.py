"""Tests for Python gRPC TwoWordsPipelineService and /ws/gameplay heartbeat."""

from __future__ import annotations

import grpc
from fastapi.testclient import TestClient

from activity_engine.grpc_server import create_grpc_server
from activity_engine.models import PoiAnchor
from activity_engine.pb import twowords_pipeline_pb2 as pb2
from activity_engine.pb import twowords_pipeline_pb2_grpc as pb2_grpc
from activity_engine.spatial_db import SpatialPoiDB
from activity_generator.api import app


def test_grpc_pipeline_service_end_to_end() -> None:
    db = SpatialPoiDB(":memory:")
    db.upsert_poi(
        PoiAnchor("p1", "Harbor Espresso", "cafe", 37.8046, -122.2711, ("coffee", "harbor")),
        [0.1, 0.2, 0.3],
    )
    server, port = create_grpc_server("127.0.0.1:0", spatial_db=db)
    server.start()
    try:
        with grpc.insecure_channel(f"127.0.0.1:{port}") as channel:
            stub = pb2_grpc.TwoWordsPipelineServiceStub(channel)

            health = stub.HealthCheck(pb2.Empty())
            assert health.status == "ok"
            assert health.indexed_pois == 1

            acts = stub.GenerateLocalActivities(
                pb2.LocalActivitiesRequest(
                    word_a="coffee",
                    word_b="harbor",
                    lat=37.8044,
                    lng=-122.2713,
                    radius_m=1500.0,
                )
            )
            assert acts.source == "spatial_db"
            assert len(acts.activities) >= 1

            sync = stub.BuildWorldSyncUpdate(
                pb2.WorldSyncRequest(
                    player=pb2.PlayerStateMsg(
                        player_id="u1",
                        word_a="coffee",
                        word_b="harbor",
                        lat=37.8044,
                        lng=-122.2713,
                    ),
                    nearby_players=[
                        pb2.PlayerStateMsg(
                            player_id="u2",
                            word_a="coffee",
                            word_b="sketch",
                            lat=37.8050,
                            lng=-122.2715,
                        )
                    ],
                    travel_mode="walk",
                )
            )
            assert sync.type == "WORLD_SYNC_UPDATE"
            assert sync.active_radius_m == 1200
            assert len(sync.activities) >= 1
            assert len(sync.nearby_matches) == 1
    finally:
        server.stop(grace=1)
        db.close()


def test_ws_gameplay_ping_pong() -> None:
    client = TestClient(app)
    with client.websocket_connect("/ws/gameplay") as ws:
        ws.send_json({"type": "ping"})
        pong = ws.receive_json()
        assert pong["type"] == "pong"
