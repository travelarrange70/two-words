"""Travel-mode radius scaling and hybrid semantic-spatial ranker."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Literal, Sequence

from .engine import generate_local_activities, match_nearby_players
from .models import PlayerState, PoiAnchor
from .spatial_db import SpatialPoiDB

TravelMode = Literal["walk", "bike", "transit"]


@dataclass(frozen=True)
class TravelProfile:
    """Resolved travel-mode parameters for radius and hybrid scoring weights."""

    mode: TravelMode
    max_radius_m: float
    encounter_radius_m: float
    semantic_weight: float
    proximity_weight: float


def resolve_travel_profile(
    speed_mps: float = 0.0,
    travel_mode: str | None = None,
) -> TravelProfile:
    """Resolve travel mode, search/encounter radii, and scoring weights."""
    mode_norm = (travel_mode or "").strip().lower()
    if mode_norm == "walk" or (not mode_norm and speed_mps < 2.2):
        return TravelProfile("walk", 1200.0, 400.0, 0.55, 0.45)
    if mode_norm == "bike" or (not mode_norm and speed_mps < 8.5):
        return TravelProfile("bike", 5000.0, 1500.0, 0.60, 0.40)
    return TravelProfile("transit", 15000.0, 4000.0, 0.70, 0.30)


def exp_spatial_decay(distance_m: float, max_radius_m: float) -> float:
    """Exponential spatial decay exp(-distance_m / (max_radius_m * 0.5))."""
    if max_radius_m <= 0.0:
        return 0.0
    return max(0.0, min(1.0, math.exp(-distance_m / (max_radius_m * 0.5))))


def build_world_sync_update(
    player_state: PlayerState,
    nearby_players: Sequence[PlayerState] = (),
    speed_mps: float = 0.0,
    travel_mode: str | None = None,
    spatial_db: SpatialPoiDB | None = None,
) -> dict[str, object]:
    """Build the exact WORLD_SYNC_UPDATE payload for Node.js and Unity WebSocket clients."""
    profile = resolve_travel_profile(speed_mps=speed_mps, travel_mode=travel_mode)

    db_pois: list[PoiAnchor] | None = None
    if spatial_db is not None:
        nearby_rows = spatial_db.query_nearby(
            player_state.lat, player_state.lng, profile.max_radius_m
        )
        if nearby_rows:
            db_pois = [row[0] for row in nearby_rows]

    activities = generate_local_activities(
        player_state.word_a,
        player_state.word_b,
        player_state.lat,
        player_state.lng,
        radius_m=profile.max_radius_m,
        pois=db_pois,
    )
    matches = match_nearby_players(
        player_state,
        nearby_players,
        encounter_radius_m=profile.encounter_radius_m,
        pois=db_pois,
    )

    return {
        "type": "WORLD_SYNC_UPDATE",
        "active_radius_m": int(profile.max_radius_m),
        "resolved_mode": profile.mode,
        "activities": [
            {
                "activity_id": f"act_{idx}",
                "title": item.activity,
                "score": round(item.total_score, 4),
                "source": item.source,
                "bridge_concepts": list(item.related_concepts),
                "poi": {
                    "poi_id": f"poi_{idx}",
                    "name": item.poi_name,
                    "category": item.poi_category,
                    "lat": item.lat,
                    "lng": item.lng,
                    "distance_m": round(item.distance_m, 1),
                },
            }
            for idx, item in enumerate(activities)
        ],
        "nearby_matches": [
            {
                "peer_id": m.player_id,
                "peer_words": [m.word_a, m.word_b],
                "resonance_score": round(m.semantic_resonance, 4),
                "distance_m": round(m.distance_m, 1),
                "shared_activity": m.bridge_activity,
                "meetup_poi": {
                    "poi_id": f"meetup_{m.player_id}",
                    "name": m.midpoint_venue,
                    "lat": round(m.midpoint_lat, 6),
                    "lng": round(m.midpoint_lng, 6),
                },
            }
            for m in matches
        ],
    }
