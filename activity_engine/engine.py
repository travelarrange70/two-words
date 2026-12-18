"""Core offline-first geographic activity binder and player-to-player matcher."""

from __future__ import annotations

import math
from typing import Sequence

from activity_generator.config import GeneratorConfig
from activity_generator.embeddings import EmbeddingRanker
from activity_generator.generator import ActivityGenerator

from .geo import (
    default_local_pois,
    haversine_distance_m,
    midpoint_coords,
    spatial_closeness_decay,
)
from .models import GeoActivity, PlayerMatch, PlayerState, PoiAnchor

_SEMANTIC_WEIGHT = 0.60
_PROXIMITY_WEIGHT = 0.40

_PLAYER_SEMANTIC_WEIGHT = 0.55
_PLAYER_PROXIMITY_WEIGHT = 0.45

_DEFAULT_GENERATOR = ActivityGenerator(GeneratorConfig(offline_only=True))
_DEFAULT_EMBEDDINGS = EmbeddingRanker(GeneratorConfig(offline_only=True))


def _cosine_similarity(vec_a: Sequence[float], vec_b: Sequence[float]) -> float:
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return max(0.0, min(1.0, dot / (norm_a * norm_b)))


def _word_pair_vector(word_a: str, word_b: str) -> list[float]:
    vec_a = _DEFAULT_EMBEDDINGS.embed_text(word_a.strip().lower())
    vec_b = _DEFAULT_EMBEDDINGS.embed_text(word_b.strip().lower())
    return [(a + b) / 2.0 for a, b in zip(vec_a, vec_b)]


_MUTATION_STOPWORDS = frozenset({
    "that", "this", "with", "from", "into", "your", "have", "what",
    "when", "where", "there", "their", "about", "around", "local",
    "using", "today", "something", "three", "minutes", "minute",
})


def suggest_word_mutations(
    word_a: str,
    word_b: str,
    completed_activity: str = "",
) -> list[tuple[str, str]]:
    """Suggest next-step two-word mutations after completing or interacting with an activity."""
    wa = word_a.strip().lower()
    wb = word_b.strip().lower()
    tokens = [
        t.strip(".,!?;:\"'()[]{}").lower()
        for t in completed_activity.split()
        if len(t.strip(".,!?;:\"'()[]{}")) >= 4
    ]
    pivot = next((t for t in tokens if t not in {wa, wb} and t not in _MUTATION_STOPWORDS), "explore")
    return [
        (wa, pivot),
        (pivot, wb),
        (wb, "local"),
    ]


def generate_local_activities(
    word_a: str,
    word_b: str,
    lat: float,
    lng: float,
    radius_m: float = 1500.0,
    pois: Sequence[PoiAnchor] | None = None,
) -> list[GeoActivity]:
    """Generate and rank concrete real-world activities bound to nearby POIs."""
    wa = word_a.strip().lower()
    wb = word_b.strip().lower()
    if not wa or not wb:
        raise ValueError("Both word_a and word_b must be non-empty.")

    candidate_pois = list(pois) if pois is not None else default_local_pois(lat, lng)
    in_radius = [
        (poi, d)
        for poi in candidate_pois
        if (d := haversine_distance_m(lat, lng, poi.lat, poi.lng)) <= radius_m
    ]
    if not in_radius:
        return []

    base_activities = _DEFAULT_GENERATOR.generate(wa, wb)

    scored: list[GeoActivity] = []
    for base in base_activities:
        best_poi: PoiAnchor | None = None
        best_total = -1.0
        best_sem = 0.0
        best_prox = 0.0
        best_dist = 0.0

        poi_texts = [
            f"{poi.name} {poi.category} {' '.join(poi.tags)} {base.activity}".lower()
            for poi, _ in in_radius
        ]
        sem_scores = _DEFAULT_EMBEDDINGS.score_candidates(wa, wb, poi_texts)

        for (poi, dist), sem in zip(in_radius, sem_scores):
            prox = spatial_closeness_decay(dist, radius_m)
            # Blend in base generator score for ConceptNet-grounded ranking
            sem_blended = max(0.0, min(1.0, 0.5 * sem + 0.5 * min(1.0, base.score)))
            total = (_SEMANTIC_WEIGHT * sem_blended) + (_PROXIMITY_WEIGHT * prox)
            if total > best_total:
                best_total = total
                best_poi = poi
                best_sem = sem_blended
                best_prox = prox
                best_dist = dist

        if best_poi is None:
            continue

        bound_text = f"{base.activity} (at {best_poi.name})"
        scored.append(
            GeoActivity(
                activity=bound_text,
                poi_name=best_poi.name,
                poi_category=best_poi.category,
                lat=best_poi.lat,
                lng=best_poi.lng,
                distance_m=best_dist,
                semantic_similarity=best_sem,
                spatial_closeness=best_prox,
                total_score=best_total,
                source=base.source,
                related_concepts=list(base.related_concepts),
                next_mutations=suggest_word_mutations(wa, wb, base.activity),
            )
        )

    scored.sort(key=lambda item: item.total_score, reverse=True)
    return scored[:12]


def match_nearby_players(
    player_state: PlayerState,
    nearby_players: Sequence[PlayerState],
    encounter_radius_m: float = 2000.0,
    pois: Sequence[PoiAnchor] | None = None,
) -> list[PlayerMatch]:
    """Match nearby players by Haversine proximity and Two-Word semantic resonance."""
    mid_pois = (
        list(pois)
        if pois is not None
        else default_local_pois(player_state.lat, player_state.lng)
    )

    matches: list[PlayerMatch] = []
    for other in nearby_players:
        if other.player_id == player_state.player_id:
            continue
        dist = haversine_distance_m(
            player_state.lat, player_state.lng, other.lat, other.lng
        )
        if dist > encounter_radius_m:
            continue

        other_text = f"{other.word_a} {other.word_b}".lower()
        scores = _DEFAULT_EMBEDDINGS.score_candidates(
            player_state.word_a, player_state.word_b, [other_text]
        )
        resonance = scores[0] if scores else 0.0
        prox = spatial_closeness_decay(dist, encounter_radius_m)
        match_score = (_PLAYER_SEMANTIC_WEIGHT * resonance) + (
            _PLAYER_PROXIMITY_WEIGHT * prox
        )

        mid_lat, mid_lng = midpoint_coords(
            player_state.lat, player_state.lng, other.lat, other.lng
        )
        nearest_venue = "Midpoint Meetup Spot"
        if mid_pois:
            nearest_poi = min(
                mid_pois,
                key=lambda p: haversine_distance_m(mid_lat, mid_lng, p.lat, p.lng),
            )
            nearest_venue = nearest_poi.name

        bridge_concepts = sorted(
            {
                player_state.word_a.strip().lower(),
                player_state.word_b.strip().lower(),
                other.word_a.strip().lower(),
                other.word_b.strip().lower(),
            }
        )
        bridge_activity = (
            f"Co-op Bridge: Combine '{player_state.word_a} + {player_state.word_b}' "
            f"with '{other.word_a} + {other.word_b}' at {nearest_venue}."
        )

        matches.append(
            PlayerMatch(
                player_id=other.player_id,
                display_name=other.display_name or other.player_id,
                word_a=other.word_a,
                word_b=other.word_b,
                distance_m=dist,
                semantic_resonance=resonance,
                spatial_closeness=prox,
                match_score=match_score,
                bridge_concepts=bridge_concepts,
                bridge_activity=bridge_activity,
                midpoint_lat=mid_lat,
                midpoint_lng=mid_lng,
                midpoint_venue=nearest_venue,
            )
        )

    matches.sort(key=lambda m: m.match_score, reverse=True)
    return matches
