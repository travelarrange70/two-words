"""Main public interface for the 100% offline-first Two Words activity engine."""

from __future__ import annotations

import os
from pathlib import Path

from .cache import LocalCache
from .conceptnet_local import ConceptNetLocal, normalize_word
from .embeddings import EmbeddingEngine
from .llm_phraser import polish_activities
from .ranker import rank_candidates
from .templates import fallback_templates


class ActivityGenerator:
    """Takes any two words and returns 6-12 concrete, doable real-world activities."""

    def __init__(
        self,
        dump_path: str | Path | None = None,
        cache_dir: str | Path = ".cache/two_words",
        enable_embeddings: bool = True,
        enable_llm_phrasing: bool | None = None,
        min_activities: int = 6,
        max_activities: int = 12,
    ) -> None:
        self.enable_llm_phrasing = (
            enable_llm_phrasing
            if enable_llm_phrasing is not None
            else os.getenv("ENABLE_LLM_PHRASING", "false").lower() == "true"
        )
        self.min_activities = min_activities
        self.max_activities = max_activities

        self.cache = LocalCache(cache_dir=cache_dir)
        self.conceptnet = ConceptNetLocal(dump_path=dump_path, cache=self.cache)
        self.embeddings = EmbeddingEngine(enable_embeddings=enable_embeddings)

    def generate(self, word1: str, word2: str) -> list[dict[str, object]]:
        """Generate 6-12 ranked real-world activities for (word1, word2)."""
        w1 = normalize_word(word1).replace("_", " ")
        w2 = normalize_word(word2).replace("_", " ")
        if not w1 or not w2:
            raise ValueError("Both word1 and word2 must be non-empty.")

        pair_key = f"pair:{'|'.join(sorted([w1, w2]))}"
        cached = self.cache.get(pair_key)
        if isinstance(cached, list) and cached:
            return cached

        edges1 = self.conceptnet.get_edges(w1)
        edges2 = self.conceptnet.get_edges(w2)

        results = rank_candidates(
            w1,
            w2,
            edges1,
            edges2,
            self.embeddings,
            max_candidates=self.max_activities,
        )

        if len(results) < self.min_activities:
            existing = {str(r["activity"]).lower() for r in results}
            for text, score in fallback_templates(w1, w2):
                if text.lower() not in existing:
                    results.append(
                        {
                            "activity": text,
                            "score": score,
                            "source": "embedding",
                            "related_concepts": [w1, w2],
                        }
                    )
                    existing.add(text.lower())
                if len(results) >= self.min_activities:
                    break

        results = results[: self.max_activities]
        if self.enable_llm_phrasing:
            results = polish_activities(w1, w2, results, enabled=True)

        self.cache.set(pair_key, results)
        return results


def generate_activities(word1: str, word2: str, **kwargs: object) -> list[dict[str, object]]:
    """Convenience function: takes two words and returns a list of activity dicts."""
    return ActivityGenerator(**kwargs).generate(word1, word2)  # type: ignore[arg-type]
