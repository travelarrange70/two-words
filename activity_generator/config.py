"""Configuration for the Two Words activity generator."""

from __future__ import annotations

import os
from dataclasses import dataclass, field


@dataclass(frozen=True)
class GeneratorConfig:
    """Configuration settings, with environment variable defaults."""

    conceptnet_base_url: str = field(
        default_factory=lambda: os.getenv("CONCEPTNET_BASE_URL", "https://api.conceptnet.io")
    )
    conceptnet_dump_path: str | None = field(
        default_factory=lambda: os.getenv("CONCEPTNET_DUMP_PATH")
    )
    conceptnet_timeout_s: float = float(os.getenv("CONCEPTNET_TIMEOUT_S", "6.0"))
    conceptnet_min_interval_s: float = float(os.getenv("CONCEPTNET_MIN_INTERVAL_S", "0.25"))
    conceptnet_limit_per_word: int = int(os.getenv("CONCEPTNET_LIMIT_PER_WORD", "60"))

    embedding_model: str = field(
        default_factory=lambda: os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
    )
    enable_embeddings: bool = os.getenv("ENABLE_EMBEDDINGS", "true").lower() == "true"

    ollama_base_url: str = field(
        default_factory=lambda: os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    )
    ollama_model: str = field(
        default_factory=lambda: os.getenv("OLLAMA_MODEL", "llama3.2")
    )
    enable_llm_phrasing: bool = os.getenv("ENABLE_LLM_PHRASING", "false").lower() == "true"

    cache_dir: str = field(
        default_factory=lambda: os.getenv("ACTIVITY_CACHE_DIR", ".cache/twowords_activities")
    )
    cache_ttl_s: int = int(os.getenv("ACTIVITY_CACHE_TTL_S", "86400"))

    min_activities: int = 6
    max_activities: int = 12
    offline_only: bool = os.getenv("TWOWORDS_OFFLINE_ONLY", "false").lower() == "true"
