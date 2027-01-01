"""Semantic embedding ranker with offline n-gram fallback."""

from __future__ import annotations

import logging
import math
import re
from collections import Counter

from .config import GeneratorConfig

logger = logging.getLogger(__name__)


def _ngram_vector(text: str, n: int = 3) -> Counter[str]:
    cleaned = f" {re.sub(r'[^a-z0-9 ]+', ' ', text.lower()).strip()} "
    if len(cleaned) < n:
        return Counter({cleaned: 1})
    return Counter(cleaned[i : i + n] for i in range(len(cleaned) - n + 1))


def _cosine_counter(a: Counter[str], b: Counter[str]) -> float:
    if not a or not b:
        return 0.0
    common = set(a.keys()) & set(b.keys())
    dot = sum(a[k] * b[k] for k in common)
    norm_a = math.sqrt(sum(v * v for v in a.values()))
    norm_b = math.sqrt(sum(v * v for v in b.values()))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


class EmbeddingRanker:
    """Computes semantic closeness to the midpoint of two words."""

    def __init__(self, config: GeneratorConfig | None = None) -> None:
        self.config = config or GeneratorConfig()
        self._model = None
        self._tried_load = False

    def _ensure_model(self) -> None:
        if self._tried_load or not self.config.enable_embeddings:
            return
        self._tried_load = True
        try:
            # Prefer the local Hugging Face cache: a network-checked load can stall
            # 10-15s on the first request, which blows past the gRPC client deadline.
            from sentence_transformers import SentenceTransformer  # type: ignore

            try:
                self._model = SentenceTransformer(self.config.embedding_model, local_files_only=True)
                logger.info("Loaded embedding model (local cache): %s", self.config.embedding_model)
            except Exception as local_exc:
                logger.info("Local embedding cache unavailable (%s); loading model", local_exc)
                self._model = SentenceTransformer(self.config.embedding_model)
                logger.info("Loaded embedding model (downloaded): %s", self.config.embedding_model)
        except Exception as exc:
            logger.info("Using lightweight offline n-gram similarity (%s)", exc)
            self._model = None

    def score_candidates(self, word1: str, word2: str, candidates: list[str]) -> list[float]:
        """Return similarity scores in [0, 1] for each candidate against the (word1, word2) midpoint."""
        if not candidates:
            return []
        self._ensure_model()

        if self._model is not None:
            try:
                vecs = self._model.encode([word1, word2, *candidates], normalize_embeddings=True)
                v1, v2 = vecs[0], vecs[1]
                midpoint = (v1 + v2) / 2.0
                norm = float((midpoint @ midpoint) ** 0.5) or 1.0
                midpoint = midpoint / norm
                return [max(0.0, min(1.0, float(v @ midpoint))) for v in vecs[2:]]
            except Exception as exc:
                logger.warning("Embedding inference failed, falling back to n-grams: %s", exc)

        # Lightweight offline fallback: average cosine similarity to word1 and word2 n-grams
        v1 = _ngram_vector(word1)
        v2 = _ngram_vector(word2)
        scores: list[float] = []
        for cand in candidates:
            vc = _ngram_vector(cand)
            sim = 0.5 * (_cosine_counter(vc, v1) + _cosine_counter(vc, v2))
            scores.append(max(0.0, min(1.0, sim)))
        return scores
