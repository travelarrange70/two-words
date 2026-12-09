"""Core Two Words activity generation algorithm."""

from __future__ import annotations

import logging
from typing import Iterable

from .cache import ActivityCache
from .conceptnet import PRIORITY_RELATIONS, ConceptNetClient, normalize_word
from .config import GeneratorConfig
from .embeddings import EmbeddingRanker
from .models import Activity, ConceptEdge
from .phrasing import (
    fallback_template_activities,
    phrase_from_relation,
    polish_with_ollama,
)

logger = logging.getLogger(__name__)


class ActivityGenerator:
    """Generates concrete, doable real-world activities from any two words."""

    def __init__(
        self,
        config: GeneratorConfig | None = None,
        conceptnet_client: ConceptNetClient | None = None,
        embedding_ranker: EmbeddingRanker | None = None,
        cache: ActivityCache | None = None,
    ) -> None:
        self.config = config or GeneratorConfig()
        self.cache = cache or ActivityCache(self.config.cache_dir, self.config.cache_ttl_s)
        self.conceptnet = conceptnet_client or ConceptNetClient(self.config, cache=self.cache)
        self.embeddings = embedding_ranker or EmbeddingRanker(self.config)

    def generate(self, word1: str, word2: str) -> list[Activity]:
        """Return 6-12 ranked, concrete real-world activities for (word1, word2)."""
        w1 = normalize_word(word1).replace("_", " ")
        w2 = normalize_word(word2).replace("_", " ")
        if not w1 or not w2:
            raise ValueError("Both word1 and word2 must be non-empty.")

        pair_key = f"pair:{'|'.join(sorted([w1, w2]))}"
        cached = self.cache.get(pair_key)
        if isinstance(cached, list) and cached:
            logger.info("Cache hit for pair (%s, %s)", w1, w2)
            return [Activity(**item) for item in cached]

        edges1 = self.conceptnet.get_edges(w1)
        edges2 = self.conceptnet.get_edges(w2)

        candidates = self._combine_and_rank(w1, w2, edges1, edges2)

        # Ensure at least min_activities using offline-safe template fallback
        if len(candidates) < self.config.min_activities:
            existing_texts = {c.activity.lower() for c in candidates}
            for fb in fallback_template_activities(w1, w2):
                if fb.activity.lower() not in existing_texts:
                    candidates.append(fb)
                    existing_texts.add(fb.activity.lower())
                if len(candidates) >= self.config.min_activities:
                    break

        candidates = candidates[: self.config.max_activities]
        candidates = polish_with_ollama(w1, w2, candidates, self.config)

        self.cache.set(pair_key, [a.to_dict() for a in candidates])
        return candidates

    def _combine_and_rank(
        self,
        w1: str,
        w2: str,
        edges1: list[ConceptEdge],
        edges2: list[ConceptEdge],
    ) -> list[Activity]:
        """Combine ConceptNet overlaps and high-weight relations, then rank with embeddings."""
        map1 = self._index_other_concepts(w1, edges1)
        map2 = self._index_other_concepts(w2, edges2)

        raw_items: list[tuple[str, float, str, list[str]]] = []
        seen_concepts: set[str] = set()

        # 1. Direct overlaps between word1 and word2
        overlaps = set(map1.keys()) & set(map2.keys())
        for concept in overlaps:
            if concept in (w1, w2) or len(concept) < 2:
                continue
            e1 = map1[concept]
            e2 = map2[concept]
            rel = e1.relation if PRIORITY_RELATIONS.get(e1.relation, 1.0) >= PRIORITY_RELATIONS.get(e2.relation, 1.0) else e2.relation
            base_score = (
                (e1.weight * PRIORITY_RELATIONS.get(e1.relation, 1.0))
                + (e2.weight * PRIORITY_RELATIONS.get(e2.relation, 1.0))
            ) * 1.25
            text = phrase_from_relation(w1, w2, concept, rel, is_overlap=True)
            raw_items.append((text, base_score, "conceptnet", [w1, w2, concept]))
            seen_concepts.add(concept)
            logger.debug("Overlap '%s' (%s) scored %.3f", concept, rel, base_score)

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
            if len(raw_items) >= self.config.max_activities * 2:
                break

        if not raw_items:
            return []

        # 3. Rerank with semantic embeddings (hybrid score)
        texts = [item[0] for item in raw_items]
        emb_scores = self.embeddings.score_candidates(w1, w2, texts)

        activities: list[Activity] = []
        max_base = max(item[1] for item in raw_items) or 1.0
        for (text, base_score, source, concepts), emb_score in zip(raw_items, emb_scores):
            norm_base = min(1.0, base_score / max_base)
            final_score = 0.70 * norm_base + 0.30 * emb_score
            final_source = "hybrid" if emb_score > 0.0 else source
            activities.append(
                Activity(
                    activity=text,
                    score=final_score,
                    source=final_source,  # type: ignore[arg-type]
                    related_concepts=concepts,
                )
            )

        activities.sort(key=lambda a: a.score, reverse=True)
        return activities

    @staticmethod
    def _index_other_concepts(word: str, edges: Iterable[ConceptEdge]) -> dict[str, ConceptEdge]:
        mapping: dict[str, ConceptEdge] = {}
        for edge in edges:
            other = edge.other_concept(word)
            if other and other not in mapping:
                mapping[other] = edge
        return mapping


def generate_activities(
    word1: str,
    word2: str,
    config: GeneratorConfig | None = None,
) -> list[dict[str, object]]:
    """Simple functional interface: takes two words and returns a list of activity dicts."""
    generator = ActivityGenerator(config=config)
    return [a.to_dict() for a in generator.generate(word1, word2)]
