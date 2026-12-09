"""ConceptNet 5 client with rate limiting, caching, and offline dump support."""

from __future__ import annotations

import json
import logging
import re
import time
from pathlib import Path
from typing import Iterable

import httpx

from .cache import ActivityCache
from .config import GeneratorConfig
from .models import ConceptEdge

logger = logging.getLogger(__name__)

# Priority relations from TWO_WORDS_ALGORITHM.md, ordered by actionability.
PRIORITY_RELATIONS: dict[str, float] = {
    "UsedFor": 1.35,
    "CapableOf": 1.30,
    "AtLocation": 1.25,
    "HasPrerequisite": 1.20,
    "HasSubevent": 1.20,
    "HasFirstSubevent": 1.15,
    "HasLastSubevent": 1.15,
    "Causes": 1.15,
    "MotivatedByGoal": 1.25,
    "Desires": 1.10,
    "RelatedTo": 1.00,
    "IsA": 0.95,
    "HasA": 0.95,
}


def normalize_word(word: str) -> str:
    """Normalize user input: lowercase, strip, collapse whitespace/underscores."""
    cleaned = re.sub(r"[^a-zA-Z0-9\s\-_]", " ", word.strip().lower())
    cleaned = re.sub(r"[\s\-]+", "_", cleaned).strip("_")
    return cleaned


def word_variants(word: str) -> list[str]:
    """Generate light morphological variants for ConceptNet lookup."""
    norm = normalize_word(word)
    if not norm:
        return []
    variants = [norm]
    if norm.endswith("s") and len(norm) > 3 and not norm.endswith("ss"):
        variants.append(norm[:-1])
    elif not norm.endswith("s"):
        variants.append(f"{norm}s")
    if norm.endswith("ing") and len(norm) > 5:
        variants.append(norm[:-3])
    return list(dict.fromkeys(variants))


def _extract_concept_label(uri: str) -> str:
    """Extract a readable English concept label from a ConceptNet URI."""
    if not uri:
        return ""
    parts = uri.strip("/").split("/")
    if len(parts) >= 3 and parts[0] == "c":
        return parts[2].replace("_", " ")
    return parts[-1].replace("_", " ")


def _is_english_uri(uri: str) -> bool:
    return uri.startswith("/c/en/") or not uri.startswith("/c/")


class ConceptNetClient:
    """Queries ConceptNet 5 API or a local ConceptNet dump for grounded relations."""

    def __init__(
        self,
        config: GeneratorConfig | None = None,
        cache: ActivityCache | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        self.config = config or GeneratorConfig()
        self.cache = cache or ActivityCache(self.config.cache_dir, self.config.cache_ttl_s)
        self._http = http_client or httpx.Client(timeout=self.config.conceptnet_timeout_s)
        self._last_request_ts = 0.0
        self._local_dump: dict[str, list[ConceptEdge]] | None = None
        if self.config.conceptnet_dump_path:
            self._local_dump = self._load_local_dump(Path(self.config.conceptnet_dump_path))

    def _load_local_dump(self, path: Path) -> dict[str, list[ConceptEdge]]:
        """Load a local ConceptNet JSON or JSONL dump into memory."""
        index: dict[str, list[ConceptEdge]] = {}
        if not path.exists():
            logger.warning("Local ConceptNet dump not found at %s", path)
            return index

        try:
            if path.suffix.lower() == ".json":
                raw = json.loads(path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    for key, edges in raw.items():
                        norm_key = normalize_word(key)
                        index[norm_key] = [
                            ConceptEdge(
                                start=str(e["start"]),
                                end=str(e["end"]),
                                relation=str(e["relation"]),
                                weight=float(e.get("weight", 1.0)),
                                surface_text=e.get("surface_text"),
                            )
                            for e in edges
                        ]
            else:
                # JSONL format: one edge per line
                with path.open("r", encoding="utf-8") as fh:
                    for line in fh:
                        line = line.strip()
                        if not line:
                            continue
                        e = json.loads(line)
                        edge = ConceptEdge(
                            start=str(e["start"]),
                            end=str(e["end"]),
                            relation=str(e["relation"]),
                            weight=float(e.get("weight", 1.0)),
                            surface_text=e.get("surface_text"),
                        )
                        for endpoint in (edge.start, edge.end):
                            norm = normalize_word(endpoint)
                            index.setdefault(norm, []).append(edge)
        except (OSError, ValueError, KeyError, TypeError) as exc:
            logger.warning("Failed to load local ConceptNet dump %s: %s", path, exc)
        return index

    def _respect_rate_limit(self) -> None:
        elapsed = time.time() - self._last_request_ts
        if elapsed < self.config.conceptnet_min_interval_s:
            time.sleep(self.config.conceptnet_min_interval_s - elapsed)
        self._last_request_ts = time.time()

    def get_edges(self, word: str) -> list[ConceptEdge]:
        """Fetch priority-filtered ConceptNet edges for a word (with variants & cache)."""
        variants = word_variants(word)
        if not variants:
            return []

        cache_key = f"cn_edges:{variants[0]}"
        cached = self.cache.get(cache_key)
        if isinstance(cached, list):
            return [ConceptEdge(**item) for item in cached]

        edges: list[ConceptEdge] = []
        for variant in variants:
            if self._local_dump is not None and variant in self._local_dump:
                edges.extend(self._local_dump[variant])
            elif not self.config.offline_only:
                edges.extend(self._fetch_api_edges(variant))
            if len(edges) >= self.config.conceptnet_limit_per_word:
                break

        deduped = self._dedupe_and_filter(edges)
        if deduped:
            self.cache.set(
                cache_key,
                [
                    {
                        "start": e.start,
                        "end": e.end,
                        "relation": e.relation,
                        "weight": e.weight,
                        "surface_text": e.surface_text,
                    }
                    for e in deduped
                ],
            )
        return deduped

    def _fetch_api_edges(self, norm_word: str) -> list[ConceptEdge]:
        """Query the ConceptNet 5 public API with rate-limit and error handling."""
        url = f"{self.config.conceptnet_base_url.rstrip('/')}/c/en/{norm_word}"
        params = {"limit": self.config.conceptnet_limit_per_word}

        for attempt in range(2):
            self._respect_rate_limit()
            try:
                resp = self._http.get(url, params=params)
                if resp.status_code == 429:
                    retry_after = float(resp.headers.get("Retry-After", "1.0"))
                    logger.warning("ConceptNet 429 rate limit; sleeping %.2fs", retry_after)
                    time.sleep(min(retry_after, 3.0))
                    continue
                resp.raise_for_status()
                data = resp.json()
                return self._parse_api_response(data)
            except (httpx.HTTPError, ValueError) as exc:
                logger.warning("ConceptNet API error for '%s' (attempt %d): %s", norm_word, attempt + 1, exc)
                if attempt == 0:
                    time.sleep(0.3)
        return []

    def _parse_api_response(self, data: dict) -> list[ConceptEdge]:
        edges: list[ConceptEdge] = []
        for raw in data.get("edges", []):
            rel_label = raw.get("rel", {}).get("label", "")
            if rel_label not in PRIORITY_RELATIONS:
                continue
            start_id = raw.get("start", {}).get("@id", "")
            end_id = raw.get("end", {}).get("@id", "")
            if not (_is_english_uri(start_id) and _is_english_uri(end_id)):
                continue
            start_label = raw.get("start", {}).get("label") or _extract_concept_label(start_id)
            end_label = raw.get("end", {}).get("label") or _extract_concept_label(end_id)
            weight = float(raw.get("weight", 1.0))
            surface = raw.get("surfaceText")
            edges.append(
                ConceptEdge(
                    start=start_label.lower(),
                    end=end_label.lower(),
                    relation=rel_label,
                    weight=weight,
                    surface_text=surface,
                )
            )
        return edges

    @staticmethod
    def _dedupe_and_filter(edges: Iterable[ConceptEdge]) -> list[ConceptEdge]:
        seen: set[tuple[str, str, str]] = set()
        result: list[ConceptEdge] = []
        for edge in edges:
            if edge.relation not in PRIORITY_RELATIONS:
                continue
            key = (edge.start, edge.relation, edge.end)
            if key in seen:
                continue
            seen.add(key)
            result.append(edge)
        result.sort(
            key=lambda e: e.weight * PRIORITY_RELATIONS.get(e.relation, 1.0),
            reverse=True,
        )
        return result
