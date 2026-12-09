"""Offline SQLite spatial POI index and query cache for Two Words."""

from __future__ import annotations

import json
import math
import sqlite3
import struct
import time
from pathlib import Path
from typing import Sequence

from .geo import haversine_distance_m
from .models import PoiAnchor

_DEFAULT_DB_PATH = Path("data/spatial_pois.db")


def pack_embedding(vec: Sequence[float]) -> bytes:
    """Pack a float32 vector into a compact binary blob."""
    if not vec:
        return b""
    return struct.pack(f"<{len(vec)}f", *[float(x) for x in vec])


def unpack_embedding(blob: bytes | None) -> list[float]:
    """Unpack a float32 binary blob back into a list of floats."""
    if not blob:
        return []
    count = len(blob) // 4
    return list(struct.unpack(f"<{count}f", blob))


class SpatialPoiDB:
    """Offline SQLite spatial POI index and sub-50ms query cache."""

    def __init__(self, db_path: str | Path = _DEFAULT_DB_PATH) -> None:
        self.db_path = Path(db_path)
        if str(self.db_path) != ":memory:":
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        self._init_schema()

    def _init_schema(self) -> None:
        cur = self._conn.cursor()
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS pois (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                tags_json TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                embedding BLOB
            )
            """
        )
        cur.execute(
            "CREATE INDEX IF NOT EXISTS idx_pois_lat_lng ON pois (lat, lng)"
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS query_cache (
                cache_key TEXT PRIMARY KEY,
                payload_json TEXT NOT NULL,
                created_at REAL NOT NULL
            )
            """
        )
        self._conn.commit()

    def upsert_poi(
        self,
        poi: PoiAnchor,
        embedding: Sequence[float] | None = None,
    ) -> None:
        """Insert or update a POI with its pre-computed float32 embedding."""
        blob = pack_embedding(embedding or [])
        self._conn.execute(
            """
            INSERT INTO pois (id, name, category, tags_json, lat, lng, embedding)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name,
                category=excluded.category,
                tags_json=excluded.tags_json,
                lat=excluded.lat,
                lng=excluded.lng,
                embedding=excluded.embedding
            """,
            (
                poi.poi_id,
                poi.name,
                poi.category,
                json.dumps(list(poi.tags)),
                poi.lat,
                poi.lng,
                blob,
            ),
        )
        self._conn.commit()

    def query_nearby(
        self,
        lat: float,
        lng: float,
        radius_m: float,
    ) -> list[tuple[PoiAnchor, list[float], float]]:
        """Return (PoiAnchor, embedding, distance_m) within radius_m using bounding-box prefilter."""
        lat_delta = radius_m / 111_320.0
        cos_lat = max(0.1, abs(math.cos(math.radians(lat))))
        lng_delta = radius_m / (111_320.0 * cos_lat)

        cur = self._conn.execute(
            """
            SELECT id, name, category, tags_json, lat, lng, embedding
            FROM pois
            WHERE lat BETWEEN ? AND ?
              AND lng BETWEEN ? AND ?
            """,
            (lat - lat_delta, lat + lat_delta, lng - lng_delta, lng + lng_delta),
        )
        results: list[tuple[PoiAnchor, list[float], float]] = []
        for pid, name, category, tags_json, plat, plng, blob in cur.fetchall():
            dist = haversine_distance_m(lat, lng, plat, plng)
            if dist <= radius_m:
                poi = PoiAnchor(
                    poi_id=pid,
                    name=name,
                    category=category,
                    lat=plat,
                    lng=plng,
                    tags=tuple(json.loads(tags_json)),
                )
                results.append((poi, unpack_embedding(blob), dist))
        return results

    def get_cached(self, cache_key: str, max_age_s: float = 300.0) -> object | None:
        """Retrieve a cached JSON payload if present and fresh."""
        cur = self._conn.execute(
            "SELECT payload_json, created_at FROM query_cache WHERE cache_key = ?",
            (cache_key,),
        )
        row = cur.fetchone()
        if not row:
            return None
        payload_json, created_at = row
        if (time.time() - float(created_at)) > max_age_s:
            return None
        return json.loads(payload_json)

    def set_cached(self, cache_key: str, payload: object) -> None:
        """Store a JSON-serializable payload in the local SQLite cache."""
        self._conn.execute(
            """
            INSERT INTO query_cache (cache_key, payload_json, created_at)
            VALUES (?, ?, ?)
            ON CONFLICT(cache_key) DO UPDATE SET
                payload_json=excluded.payload_json,
                created_at=excluded.created_at
            """,
            (cache_key, json.dumps(payload), time.time()),
        )
        self._conn.commit()

    def close(self) -> None:
        self._conn.close()
