"""100% offline local ConceptNet loader and query engine."""

from __future__ import annotations

import json
import logging
import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from .cache import LocalCache

logger = logging.getLogger(__name__)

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

DEFAULT_CONCEPTNET_DIR = Path(__file__).resolve().parents[1] / "data" / "conceptnet"


@dataclass(frozen=True)
class ConceptEdge:
    """A single grounded relation edge from a local ConceptNet dump."""

    start: str
    end: str
    relation: str
    weight: float = 1.0
    surface_text: str | None = None

    def other_concept(self, word: str) -> str:
        return self.end if self.start == word else self.start


def normalize_word(word: str) -> str:
    """Normalize user input: lowercase, strip, collapse whitespace/hyphens."""
    cleaned = re.sub(r"[^a-zA-Z0-9\s\-_]", " ", word.strip().lower())
    return re.sub(r"[\s\-]+", "_", cleaned).strip("_")


def word_variants(word: str) -> list[str]:
    """Generate light morphological variants for local ConceptNet lookup."""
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


class ConceptNetLocal:
    """100% offline ConceptNet loader supporting local .json and .jsonl dumps."""

    def __init__(
        self,
        dump_path: str | Path | None = None,
        cache: LocalCache | None = None,
        limit_per_word: int = 60,
    ) -> None:
        self.cache = cache or LocalCache()
        self.limit_per_word = limit_per_word
        self._local_dump: dict[str, list[ConceptEdge]] = {}

        resolved = self._resolve_dump_path(dump_path)
        if resolved is not None:
            self._local_dump = self._load_local_dump(resolved)

    @staticmethod
    def _resolve_dump_path(dump_path: str | Path | None) -> Path | None:
        if dump_path:
            return Path(dump_path)
        env_path = os.getenv("CONCEPTNET_DUMP_PATH")
        if env_path:
            return Path(env_path)
        if DEFAULT_CONCEPTNET_DIR.exists():
            for ext in ("*.json", "*.jsonl"):
                matches = sorted(DEFAULT_CONCEPTNET_DIR.glob(ext))
                if matches:
                    return matches[0]
        return None

    def _load_local_dump(self, path: Path) -> dict[str, list[ConceptEdge]]:
        index: dict[str, list[ConceptEdge]] = {}
        if not path.exists():
            logger.warning("Local ConceptNet dump not found at %s", path)
            return index
        try:
            if path.suffix.lower() == ".json":
                raw = json.loads(path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    for key, edges in raw.items():
                        index[normalize_word(key)] = [
                            ConceptEdge(
                                start=str(e["start"]).lower(),
                                end=str(e["end"]).lower(),
                                relation=str(e["relation"]),
                                weight=float(e.get("weight", 1.0)),
                                surface_text=e.get("surface_text"),
                            )
                            for e in edges
                        ]
            else:
                with path.open("r", encoding="utf-8") as fh:
                    for line in fh:
                        line = line.strip()
                        if not line:
                            continue
                        e = json.loads(line)
                        edge = ConceptEdge(
                            start=str(e["start"]).lower(),
                            end=str(e["end"]).lower(),
                            relation=str(e["relation"]),
                            weight=float(e.get("weight", 1.0)),
                            surface_text=e.get("surface_text"),
                        )
                        for endpoint in (edge.start, edge.end):
                            index.setdefault(normalize_word(endpoint), []).append(edge)
        except (OSError, ValueError, KeyError, TypeError) as exc:
            logger.warning("Failed to load local ConceptNet dump %s: %s", path, exc)
        return index

    def get_edges(self, word: str) -> list[ConceptEdge]:
        """Return priority-filtered edges for a word from the local dump (cached)."""
        variants = word_variants(word)
        if not variants:
            return []

        cache_key = f"cn_local:{variants[0]}"
        cached = self.cache.get(cache_key)
        if isinstance(cached, list):
            return [ConceptEdge(**item) for item in cached]

        edges: list[ConceptEdge] = []
        for variant in variants:
            if variant in self._local_dump:
                edges.extend(self._local_dump[variant])
            if len(edges) >= self.limit_per_word:
                break

        deduped = self._dedupe_and_filter(edges)[: self.limit_per_word]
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
