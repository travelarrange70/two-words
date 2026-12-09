"""Pure, typed Python geographic and player-matching engine for Two Words."""

from .engine import (
    generate_local_activities,
    match_nearby_players,
    suggest_word_mutations,
)
from .geo import haversine_distance_m, midpoint_coords, spatial_closeness_decay
from .models import GeoActivity, PlayerMatch, PlayerState, PoiAnchor

__all__ = [
    "GeoActivity",
    "PlayerMatch",
    "PlayerState",
    "PoiAnchor",
    "generate_local_activities",
    "haversine_distance_m",
    "match_nearby_players",
    "midpoint_coords",
    "spatial_closeness_decay",
    "suggest_word_mutations",
]
