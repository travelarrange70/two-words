"""Optional local LLM phrasing (Ollama) grounded in ConceptNet + embedding candidates."""

from __future__ import annotations

import json
import logging
import os

import httpx

logger = logging.getLogger(__name__)


def polish_activities(
    word1: str,
    word2: str,
    candidates: list[dict[str, object]],
    enabled: bool = False,
    ollama_url: str | None = None,
    model: str | None = None,
) -> list[dict[str, object]]:
    """Optionally polish grounded activity dicts using a local Ollama model."""
    if not enabled or not candidates:
        return candidates

    base_url = (ollama_url or os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")).rstrip("/")
    model_name = model or os.getenv("OLLAMA_MODEL", "llama3.2")

    prompt = (
        f"You are helping phrase real-world activities for the game 'Two Words' given '{word1}' and '{word2}'.\n"
        "Rewrite these grounded candidates into crisp, concrete, doable real-world activities (1 sentence each). "
        "Keep them grounded in the provided concepts. Return ONLY a JSON array of strings.\n\n"
        f"Candidates:\n{json.dumps(candidates[:10], ensure_ascii=False)}"
    )

    try:
        resp = httpx.post(
            f"{base_url}/api/generate",
            json={"model": model_name, "prompt": prompt, "stream": False},
            timeout=10.0,
        )
        resp.raise_for_status()
        text = resp.json().get("response", "").strip()
        start, end = text.find("["), text.rfind("]")
        if start != -1 and end != -1:
            items = json.loads(text[start : end + 1])
            if isinstance(items, list) and items:
                polished: list[dict[str, object]] = []
                for idx, item in enumerate(items[: len(candidates)]):
                    if isinstance(item, str) and item.strip():
                        base = dict(candidates[idx])
                        base["activity"] = item.strip()
                        base["source"] = "llm"
                        polished.append(base)
                if polished:
                    return polished
    except Exception as exc:
        logger.warning("Ollama phrasing skipped (%s)", exc)

    return candidates
