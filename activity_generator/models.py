"""Data models for the Two Words activity generator."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal

ActivitySource = Literal["conceptnet", "embedding", "hybrid", "llm"]


@dataclass(frozen=True)
class ConceptEdge:
    """A single grounded relation edge from ConceptNet (or local dump)."""

    start: str
    end: str
    relation: str
    weight: float = 1.0
    surface_text: str | None = None

    def other_concept(self, word: str) -> str:
        """Return the concept on the opposite end of this edge."""
        return self.end if self.start == word else self.start


@dataclass
class Activity:
    """A concrete, doable real-world activity returned by the generator."""

    activity: str
    score: float
    source: ActivitySource
    related_concepts: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, object]:
        """Serialize to the JSON-friendly dictionary format."""
        return {
            "activity": self.activity,
            "score": round(float(self.score), 4),
            "source": self.source,
            "related_concepts": list(self.related_concepts),
        }
