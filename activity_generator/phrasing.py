"""Activity phrasing: templates first, plus optional grounded local LLM (Ollama)."""

from __future__ import annotations

import json
import logging

import httpx

from .config import GeneratorConfig
from .models import Activity

logger = logging.getLogger(__name__)


def phrase_from_relation(
    word1: str,
    word2: str,
    concept: str,
    relation: str,
    is_overlap: bool = False,
) -> str:
    """Turn a ConceptNet relation + concept into a concrete, doable real-world activity."""
    c = concept.strip()
    if is_overlap:
        templates = {
            "AtLocation": f"Visit a {c} and look for ways {word1} and {word2} show up together.",
            "UsedFor": f"Try {c} using both {word1} and {word2} in a hands-on mini-project.",
            "CapableOf": f"Explore how {c} connects {word1} and {word2} in person today.",
            "MotivatedByGoal": f"Set a 20-minute goal around {c} that blends {word1} and {word2}.",
            "HasPrerequisite": f"Gather what you need for {c}, combining {word1} with {word2}.",
            "HasSubevent": f"Spend 15 minutes practicing {c} with a {word1}-and-{word2} twist.",
            "Causes": f"Observe how {word1} and {word2} together lead to {c} in the real world.",
        }
        return templates.get(
            relation,
            f"Do a quick real-world activity around {c} that connects {word1} and {word2}.",
        )

    templates = {
        "AtLocation": f"Go to a {c} and find a creative way to bring {word1} and {word2} together.",
        "UsedFor": f"Use {word1} for {c} while incorporating {word2}.",
        "CapableOf": f"Watch or try {c} in action and pair it with {word2}.",
        "MotivatedByGoal": f"Take a walk or session aimed at {c}, inspired by {word1} and {word2}.",
        "HasPrerequisite": f"Prepare for {c} by collecting {word1} and {word2} items.",
        "HasSubevent": f"Try {c} step-by-step and add a {word2} element.",
        "Desires": f"Indulge a craving for {c} with a {word1} and {word2} theme.",
    }
    return templates.get(
        relation,
        f"Explore {c} in your neighborhood and connect it to {word1} and {word2}.",
    )


def fallback_template_activities(word1: str, word2: str) -> list[Activity]:
    """Offline-safe fallback activities when ConceptNet is unreachable or sparse."""
    raw = [
        (f"Take a 15-minute walk and photograph three things that remind you of {word1} and {word2}.", 0.58),
        (f"Visit a local spot where you can experience {word1} and {word2} side by side.", 0.55),
        (f"Sketch or jot down a quick 5-minute story combining {word1} and {word2} at a nearby café.", 0.52),
        (f"Find a friend and challenge each other to spot {word1} and {word2} on your next outing.", 0.50),
        (f"Create a mini scavenger hunt around your block for anything tied to {word1} or {word2}.", 0.48),
        (f"Spend 10 minutes researching a local place or event that features both {word1} and {word2}, then go.", 0.46),
        (f"Build or arrange a small real-world object using something from {word1} and {word2}.", 0.44),
        (f"Pick a new route today and notice how {word1} and {word2} show up along the way.", 0.42),
    ]
    return [
        Activity(
            activity=text,
            score=score,
            source="embedding",
            related_concepts=[word1, word2],
        )
        for text, score in raw
    ]


def polish_with_ollama(
    word1: str,
    word2: str,
    candidates: list[Activity],
    config: GeneratorConfig,
) -> list[Activity]:
    """Optionally polish grounded candidates using a local Ollama model."""
    if not config.enable_llm_phrasing or config.offline_only or not candidates:
        return candidates

    grounded = [
        {"activity": c.activity, "related_concepts": c.related_concepts[:4], "score": round(c.score, 3)}
        for c in candidates[:10]
    ]
    prompt = (
        f"You are helping phrase real-world activities for the game 'Two Words' given '{word1}' and '{word2}'.\n"
        "Rewrite these grounded candidates into crisp, concrete, doable real-world activities (1 sentence each). "
        "Keep them grounded in the provided concepts. Return ONLY a JSON array of strings.\n\n"
        f"Candidates:\n{json.dumps(grounded, ensure_ascii=False)}"
    )

    try:
        resp = httpx.post(
            f"{config.ollama_base_url.rstrip('/')}/api/generate",
            json={"model": config.ollama_model, "prompt": prompt, "stream": False},
            timeout=10.0,
        )
        resp.raise_for_status()
        text = resp.json().get("response", "").strip()
        start, end = text.find("["), text.rfind("]")
        if start != -1 and end != -1:
            items = json.loads(text[start : end + 1])
            if isinstance(items, list) and items:
                polished: list[Activity] = []
                for idx, item in enumerate(items[: len(candidates)]):
                    if isinstance(item, str) and item.strip():
                        base = candidates[idx]
                        polished.append(
                            Activity(
                                activity=item.strip(),
                                score=base.score,
                                source="llm",
                                related_concepts=base.related_concepts,
                            )
                        )
                if polished:
                    return polished
    except Exception as exc:
        logger.warning("Ollama phrasing skipped (%s)", exc)

    return candidates
