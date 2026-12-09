"""Two-tier caching (in-memory + JSON file cache) for repeated lookups."""

from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path
from typing import Any


class ActivityCache:
    """Simple in-memory + file-backed JSON cache with TTL."""

    def __init__(self, cache_dir: str | Path, ttl_s: int = 86400) -> None:
        self.cache_dir = Path(cache_dir)
        self.ttl_s = ttl_s
        self._memory: dict[str, tuple[float, Any]] = {}
        try:
            self.cache_dir.mkdir(parents=True, exist_ok=True)
        except OSError:
            # If disk is read-only, we still operate with the in-memory cache.
            pass

    @staticmethod
    def _key_hash(key: str) -> str:
        return hashlib.sha256(key.encode("utf-8")).hexdigest()[:24]

    def get(self, key: str) -> Any | None:
        """Return cached value if present and not expired, else None."""
        now = time.time()
        if key in self._memory:
            ts, value = self._memory[key]
            if now - ts <= self.ttl_s:
                return value
            del self._memory[key]

        file_path = self.cache_dir / f"{self._key_hash(key)}.json"
        if not file_path.exists():
            return None

        try:
            payload = json.loads(file_path.read_text(encoding="utf-8"))
            ts = float(payload.get("ts", 0))
            if now - ts <= self.ttl_s:
                value = payload.get("value")
                self._memory[key] = (ts, value)
                return value
            file_path.unlink(missing_ok=True)
        except (OSError, ValueError, TypeError):
            return None
        return None

    def set(self, key: str, value: Any) -> None:
        """Store a JSON-serializable value in memory and on disk."""
        now = time.time()
        self._memory[key] = (now, value)
        file_path = self.cache_dir / f"{self._key_hash(key)}.json"
        try:
            file_path.write_text(
                json.dumps({"ts": now, "value": value}, ensure_ascii=False),
                encoding="utf-8",
            )
        except (OSError, TypeError):
            pass
