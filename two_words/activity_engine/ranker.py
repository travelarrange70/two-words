"""Combines ConceptNet relations and embedding similarity into ranked activity candidates."""

from __future__ import annotations

from typing import Iterable

from .conceptnet_local import PRIORITY_RELATIONS, ConceptEdge
from .embeddings import EmbeddingEngine
from .templates import phrase_from_relation


def _index_other_concepts(word: str, edges: Iterable[ConceptEdge]) -> dict[str, ConceptEdge]:
    mapping: dict[str, ConceptEdge] = {}
    for edge in edges:
        other = edge.other_concept(word)
        if other and other not in mapping:
            mapping[other] = edge
    return mapping


def rank_candidates(
    w1: str,
    w2: str,
    edges1: list[ConceptEdge],
    edges2: list[ConceptEdge],
    embeddings: EmbeddingEngine,
    max_candidates: int = 12,
) -> list[dict[str, object]]:
    """Combine ConceptNet overlaps + high-weight relations, then rerank with embeddings."""
    map1 = _index_other_concepts(w1, edges1)
    map2 = _index_other_concepts(w2, edges2)

    raw_items: list[tuple[str, float, str, list[str]]] = []
    seen_concepts: set[str] = set()

    # 1. Direct overlaps between word1 and word2
    for concept in set(map1.keys()) & set(map2.keys()):
        if concept in (w1, w2) or len(concept) < 2:
            continue
        e1, e2 = map1[concept], map2[concept]
        rel = (
            e1.relation
            if PRIORITY_RELATIONS.get(e1.relation, 1.0) >= PRIORITY_RELATIONS.get(e2.relation, 1.0)
            else e2.relation
        )
        base_score = (
            (e1.weight * PRIORITY_RELATIONS.get(e1.relation, 1.0))
            + (e2.weight * PRIORITY_RELATIONS.get(e2.relation, 1.0))
        ) * 1.25
        text = phrase_from_relation(w1, w2, concept, rel, is_overlap=True)
        raw_items.append((text, base_score, "conceptnet", [w1, w2, concept]))
        seen_concepts.add(concept)

    # 2. High-weight single-word relations bridged to the other word
    combined_edges: list[tuple[str, str, ConceptEdge]] = [
        (w1, w2, e) for e in edges1
    ] + [(w2, w1, e) for e in edges2]
    combined_edges.sort(
        key=lambda item: item[2].weight * PRIORITY_RELATIONS.get(item[2].relation, 1.0),
        reverse=True,
    )

    for primary, secondary, edge in combined_edges:
        concept = edge.other_concept(primary)
        if not concept or concept in seen_concepts or concept in (w1, w2) or len(concept) < 2:
            continue
        base_score = edge.weight * PRIORITY_RELATIONS.get(edge.relation, 1.0) * 0.75
        text = phrase_from_relation(primary, secondary, concept, edge.relation, is_overlap=False)
        raw_items.append((text, base_score, "conceptnet", [primary, secondary, concept]))
        seen_concepts.add(concept)
        if len(raw_items) >= max_candidates * 2:
            break

    if not raw_items:
        return []

    texts = [item[0] for item in raw_items]
    emb_scores = embeddings.score_midpoint(w1, w2, texts)
    max_base = max(item[1] for item in raw_items) or 1.0

    ranked: list[dict[str, object]] = []
    for (text, base_score, source, concepts), emb_score in zip(raw_items, emb_scores):
        norm_base = min(1.0, base_score / max_base)
        final_score = 0.70 * norm_base + 0.30 * emb_score
        ranked.append(
            {
                "activity": text,
                "score": round(final_score, 4),
                "source": "hybrid" if emb_score > 0.0 else source,
                "related_concepts": concepts,
            }
        )

    ranked.sort(key=lambda item: float(item["score"]), reverse=True)
    return ranked[:max_candidates]
