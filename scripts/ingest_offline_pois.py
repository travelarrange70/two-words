"""Offline POI ingestion script for GeoJSON / JSON extracts into data/spatial_pois.db."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from activity_engine.models import PoiAnchor
from activity_engine.spatial_db import SpatialPoiDB
from activity_generator.config import GeneratorConfig
from activity_generator.embeddings import EmbeddingRanker


def ingest_file(input_path: Path, db_path: Path = Path("data/spatial_pois.db")) -> int:
    """Ingest a GeoJSON FeatureCollection or JSON list of POIs into SQLite."""
    raw = json.loads(input_path.read_text(encoding="utf-8"))
    features = raw.get("features", raw) if isinstance(raw, dict) else raw

    db = SpatialPoiDB(db_path)
    ranker = EmbeddingRanker(GeneratorConfig(offline_only=True))
    ranker._ensure_model()

    count = 0
    for idx, item in enumerate(features):
        if "geometry" in item and "properties" in item:
            coords = item["geometry"].get("coordinates", [0.0, 0.0])
            lng, lat = float(coords[0]), float(coords[1])
            props = item["properties"]
            pid = str(item.get("id") or props.get("id") or f"poi_{idx}")
            name = str(props.get("name") or "Unnamed POI")
            category = str(props.get("category") or props.get("amenity") or "place")
            tags = tuple(str(t) for t in props.get("tags", []))
        else:
            pid = str(item.get("id") or f"poi_{idx}")
            name = str(item.get("name") or "Unnamed POI")
            category = str(item.get("category") or "place")
            lat = float(item["lat"])
            lng = float(item["lng"])
            tags = tuple(str(t) for t in item.get("tags", []))

        poi = PoiAnchor(poi_id=pid, name=name, category=category, lat=lat, lng=lng, tags=tags)
        vec: list[float] = []
        if ranker._model is not None:
            text = f"{name} {category} {' '.join(tags)}".strip().lower()
            vec = [float(x) for x in ranker._model.encode([text], normalize_embeddings=True)[0]]
        db.upsert_poi(poi, vec)
        count += 1

    db.close()
    return count


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest offline POIs into data/spatial_pois.db")
    parser.add_argument("input", type=Path, help="Path to .geojson or .json POI extract")
    parser.add_argument("--db", type=Path, default=Path("data/spatial_pois.db"))
    args = parser.parse_args()
    total = ingest_file(args.input, args.db)
    print(f"Ingested {total} POIs into {args.db}")


if __name__ == "__main__":
    main()
