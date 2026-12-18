"""Geographic utilities and offline POI anchor catalog."""

from __future__ import annotations

import math

from .models import PoiAnchor

_EARTH_RADIUS_M = 6_371_000.0


def haversine_distance_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Return great-circle distance in meters between two WGS84 coordinates."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = min(
        1.0,
        max(
            0.0,
            math.sin(d_phi / 2.0) ** 2
            + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2,
        ),
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return _EARTH_RADIUS_M * c


def spatial_closeness_decay(distance_m: float, max_radius_m: float) -> float:
    """Linear spatial closeness decay in [0.0, 1.0]."""
    if max_radius_m <= 0.0:
        return 0.0
    return max(0.0, min(1.0, 1.0 - (distance_m / max_radius_m)))


def midpoint_coords(lat1: float, lng1: float, lat2: float, lng2: float) -> tuple[float, float]:
    """Return the geographic midpoint between two coordinates."""
    return ((lat1 + lat2) / 2.0, (lng1 + lng2) / 2.0)


def default_local_pois(center_lat: float, center_lng: float) -> list[PoiAnchor]:
    """Generate a deterministic local POI ring around the player's coordinates when no map DB is supplied."""
    offsets = [
        ("poi_cafe", "Neighborhood Roastery & Cafe", "cafe", 0.0012, 0.0008, ("coffee", "chat", "warm", "table", "read")),
        ("poi_park", "Lakeside Commons Park", "park", -0.0015, 0.0011, ("walk", "nature", "tree", "sketch", "breathe")),
        ("poi_library", "Civic Reading Room", "library", 0.0009, -0.0014, ("book", "study", "quiet", "write", "history")),
        ("poi_market", "Artisan Corner Market", "market", -0.0008, -0.0010, ("food", "craft", "local", "taste", "explore")),
        ("poi_gallery", "Community Art & Sound Studio", "gallery", 0.0020, 0.0016, ("art", "music", "create", "photo", "color")),
        ("poi_plaza", "Town Square Promenade", "plaza", -0.0022, 0.0004, ("meet", "people", "walk", "observe", "city")),
        ("poi_trail", "Botanical Footpath", "trail", 0.0026, -0.0018, ("run", "hike", "green", "sky", "motion")),
        ("poi_bookstore", "Independent Bookshop", "bookstore", -0.0011, 0.0021, ("story", "idea", "paper", "browse", "calm")),
    ]
    return [
        PoiAnchor(
            poi_id=pid,
            name=name,
            category=cat,
            lat=center_lat + dlat,
            lng=center_lng + dlng,
            tags=tags,
        )
        for pid, name, cat, dlat, dlng, tags in offsets
    ]
