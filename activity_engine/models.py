"""Typed data models for the Two Words geographic & player-matching engine."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class PoiAnchor:
    """A real-world point of interest or map anchor."""

    poi_id: str
    name: str
    category: str
    lat: float
    lng: float
    tags: tuple[str, ...] = ()


@dataclass
class GeoActivity:
    """A concrete real-world activity bound to a nearby geographic anchor."""

    activity: str
    poi_name: str
    poi_category: str
    lat: float
    lng: float
    distance_m: float
    semantic_similarity: float
    spatial_closeness: float
    total_score: float
    source: str
    related_concepts: list[str] = field(default_factory=list)
    next_mutations: list[tuple[str, str]] = field(default_factory=list)

    def to_dict(self) -> dict[str, object]:
        return {
            "activity": self.activity,
            "poi_name": self.poi_name,
            "poi_category": self.poi_category,
            "lat": self.lat,
            "lng": self.lng,
            "distance_m": round(self.distance_m, 1),
            "semantic_similarity": round(self.semantic_similarity, 4),
            "spatial_closeness": round(self.spatial_closeness, 4),
            "total_score": round(self.total_score, 4),
            "source": self.source,
            "related_concepts": list(self.related_concepts),
            "next_mutations": [list(m) for m in self.next_mutations],
        }


@dataclass(frozen=True)
class PlayerState:
    """Live state of a player in the Two Words session."""

    player_id: str
    word_a: str
    word_b: str
    lat: float
    lng: float
    display_name: str = ""


@dataclass
class PlayerMatch:
    """A nearby player encounter with semantic resonance and a shared bridge activity."""

    player_id: str
    display_name: str
    word_a: str
    word_b: str
    distance_m: float
    semantic_resonance: float
    spatial_closeness: float
    match_score: float
    bridge_concepts: list[str]
    bridge_activity: str
    midpoint_lat: float
    midpoint_lng: float
    midpoint_venue: str

    def to_dict(self) -> dict[str, object]:
        return {
            "player_id": self.player_id,
            "display_name": self.display_name,
            "word_a": self.word_a,
            "word_b": self.word_b,
            "distance_m": round(self.distance_m, 1),
            "semantic_resonance": round(self.semantic_resonance, 4),
            "spatial_closeness": round(self.spatial_closeness, 4),
            "match_score": round(self.match_score, 4),
            "bridge_concepts": list(self.bridge_concepts),
            "bridge_activity": self.bridge_activity,
            "midpoint_lat": round(self.midpoint_lat, 6),
            "midpoint_lng": round(self.midpoint_lng, 6),
            "midpoint_venue": self.midpoint_venue,
        }
