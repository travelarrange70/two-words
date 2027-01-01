"""gRPC server exposing the TwoWords Python semantic-spatial pipeline."""

from __future__ import annotations

import logging
import os
import signal
import sys
from concurrent import futures
from pathlib import Path

import grpc

from .engine import generate_local_activities, match_nearby_players
from .geo_ranker import build_world_sync_update
from .models import PlayerState
from .pb import twowords_pipeline_pb2 as pb2
from .pb import twowords_pipeline_pb2_grpc as pb2_grpc
from .spatial_db import SpatialPoiDB

logger = logging.getLogger(__name__)


def _to_player_state(msg: pb2.PlayerStateMsg) -> PlayerState:
    return PlayerState(
        player_id=msg.player_id or "local_player",
        word_a=msg.word_a or "crimson",
        word_b=msg.word_b or "tide",
        lat=float(msg.lat or 37.804456),
        lng=float(msg.lng or -122.271356),
        display_name=msg.display_name or "",
    )


class TwoWordsPipelineServicer(pb2_grpc.TwoWordsPipelineServiceServicer):
    """Production gRPC servicer backed by SpatialPoiDB + ConceptNet/Embeddings."""

    def __init__(self, spatial_db: SpatialPoiDB | None = None) -> None:
        db_path = Path(os.getenv("SPATIAL_DB_PATH", "data/spatial_pois.db"))
        self.spatial_db = spatial_db or SpatialPoiDB(db_path)

    def HealthCheck(
        self,
        request: pb2.Empty,
        context: grpc.ServicerContext,
    ) -> pb2.HealthResponse:
        rows = self.spatial_db.query_nearby(37.804456, -122.271356, 50_000.0)
        return pb2.HealthResponse(
            status="ok",
            service="TwoWordsPipelineService",
            indexed_pois=len(rows),
        )

    def GenerateLocalActivities(
        self,
        request: pb2.LocalActivitiesRequest,
        context: grpc.ServicerContext,
    ) -> pb2.LocalActivitiesResponse:
        word_a = (request.word_a or "").strip()
        word_b = (request.word_b or "").strip()
        if not word_a or not word_b:
            context.abort(grpc.StatusCode.INVALID_ARGUMENT, "word_a and word_b are required")

        radius_m = request.radius_m if request.radius_m > 0 else 1500.0
        db_pois = [
            row[0]
            for row in self.spatial_db.query_nearby(request.lat, request.lng, radius_m)
        ] or None

        activities = generate_local_activities(
            word_a,
            word_b,
            request.lat,
            request.lng,
            radius_m=radius_m,
            pois=db_pois,
        )
        return pb2.LocalActivitiesResponse(
            word_a=word_a,
            word_b=word_b,
            source="spatial_db" if db_pois else "local_semantic_geo",
            activities=[
                pb2.GeoActivityMsg(
                    activity_id=f"act_{idx}",
                    title=item.activity,
                    poi_name=item.poi_name,
                    poi_category=item.poi_category,
                    lat=item.lat,
                    lng=item.lng,
                    distance_m=round(item.distance_m, 1),
                    score=round(item.total_score, 4),
                    source=item.source,
                    bridge_concepts=list(item.related_concepts),
                    next_mutations=[f"{a} {b}" for a, b in item.next_mutations],
                )
                for idx, item in enumerate(activities)
            ],
        )

    def MatchNearbyPlayers(
        self,
        request: pb2.MatchPlayersRequest,
        context: grpc.ServicerContext,
    ) -> pb2.MatchPlayersResponse:
        player = _to_player_state(request.player)
        nearby = [_to_player_state(p) for p in request.nearby_players]
        radius_m = request.encounter_radius_m if request.encounter_radius_m > 0 else 2000.0
        db_pois = [
            row[0]
            for row in self.spatial_db.query_nearby(player.lat, player.lng, radius_m)
        ] or None

        matches = match_nearby_players(
            player,
            nearby,
            encounter_radius_m=radius_m,
            pois=db_pois,
        )
        return pb2.MatchPlayersResponse(
            player_id=player.player_id,
            matches=[
                pb2.PlayerMatchMsg(
                    peer_id=m.player_id,
                    display_name=m.display_name,
                    peer_words=[m.word_a, m.word_b],
                    resonance_score=round(m.semantic_resonance, 4),
                    distance_m=round(m.distance_m, 1),
                    shared_activity=m.bridge_activity,
                    meetup_poi=pb2.PoiInfo(
                        poi_id=f"meetup_{m.player_id}",
                        name=m.midpoint_venue,
                        category="meetup",
                        lat=round(m.midpoint_lat, 6),
                        lng=round(m.midpoint_lng, 6),
                        distance_m=round(m.distance_m / 2.0, 1),
                    ),
                )
                for m in matches
            ],
        )

    def BuildWorldSyncUpdate(
        self,
        request: pb2.WorldSyncRequest,
        context: grpc.ServicerContext,
    ) -> pb2.WorldSyncResponse:
        player = _to_player_state(request.player)
        nearby = [_to_player_state(p) for p in request.nearby_players]
        payload = build_world_sync_update(
            player_state=player,
            nearby_players=nearby,
            speed_mps=float(request.speed_mps or 0.0),
            travel_mode=request.travel_mode or None,
            spatial_db=self.spatial_db,
        )
        return pb2.WorldSyncResponse(
            type=str(payload["type"]),
            active_radius_m=int(payload["active_radius_m"]),  # type: ignore[arg-type]
            resolved_mode=str(payload["resolved_mode"]),
            activities=[
                pb2.GeoActivityMsg(
                    activity_id=str(act["activity_id"]),
                    title=str(act["title"]),
                    poi_name=str(act["poi"]["name"]),
                    poi_category=str(act["poi"]["category"]),
                    lat=float(act["poi"]["lat"]),
                    lng=float(act["poi"]["lng"]),
                    distance_m=float(act["poi"]["distance_m"]),
                    score=float(act["score"]),
                    source=str(act["source"]),
                    bridge_concepts=list(act.get("bridge_concepts", [])),
                )
                for act in payload["activities"]  # type: ignore[attr-defined]
            ],
            nearby_matches=[
                pb2.PlayerMatchMsg(
                    peer_id=str(m["peer_id"]),
                    peer_words=list(m.get("peer_words", [])),
                    resonance_score=float(m["resonance_score"]),
                    distance_m=float(m["distance_m"]),
                    shared_activity=str(m["shared_activity"]),
                    meetup_poi=pb2.PoiInfo(
                        poi_id=str(m["meetup_poi"]["poi_id"]),
                        name=str(m["meetup_poi"]["name"]),
                        lat=float(m["meetup_poi"]["lat"]),
                        lng=float(m["meetup_poi"]["lng"]),
                    ),
                )
                for m in payload["nearby_matches"]  # type: ignore[attr-defined]
            ],
        )


def create_grpc_server(
    bind_addr: str = "[::]:50051",
    spatial_db: SpatialPoiDB | None = None,
) -> tuple[grpc.Server, int]:
    server = grpc.server(futures.ThreadPoolExecutor(max_workers=8))
    pb2_grpc.add_TwoWordsPipelineServiceServicer_to_server(
        TwoWordsPipelineServicer(spatial_db=spatial_db), server
    )
    bound_port = server.add_insecure_port(bind_addr)
    if bound_port == 0:
        raise RuntimeError(f"Failed to bind gRPC server on {bind_addr}")
    return server, bound_port


def serve() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [gRPC] %(levelname)s %(message)s",
    )
    host = os.getenv("GRPC_HOST", "0.0.0.0")
    port = os.getenv("GRPC_PORT", "50051")
    # Warm up local offline embeddings so first gRPC request responds quickly.
    # Use score_candidates (EmbeddingRanker has no embed_text method) and keep the
    # model load local-only so the first request cannot stall on a network check.
    try:
        from .engine import _DEFAULT_EMBEDDINGS
        _DEFAULT_EMBEDDINGS.score_candidates("warmup", "warmup", ["warmup activity"])
    except Exception as exc:
        logger.warning("Embedding warmup skipped: %s", exc)
    server, bound_port = create_grpc_server(f"{host}:{port}")
    server.start()
    logger.info("TwoWordsPipelineService listening on %s:%s", host, bound_port)

    def _handle_signal(_sig: int, _frame: object) -> None:
        logger.info("Shutting down gRPC server...")
        server.stop(grace=5)
        sys.exit(0)

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)
    server.wait_for_termination()


if __name__ == "__main__":
    serve()
