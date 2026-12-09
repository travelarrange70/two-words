"""Thin FastAPI layer for the Two Words activity_engine."""

from __future__ import annotations

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from activity_engine import ActivityGenerator

app = FastAPI(title="Two Words Activity Engine API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_generator = ActivityGenerator()


class ActivityRequest(BaseModel):
    word1: str = Field(..., min_length=1)
    word2: str = Field(..., min_length=1)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/activities")
def create_activities(payload: ActivityRequest) -> dict[str, object]:
    try:
        activities = _generator.generate(payload.word1, payload.word2)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"word1": payload.word1, "word2": payload.word2, "activities": activities}


@app.get("/api/activities")
def get_activities(
    word1: str = Query(..., min_length=1),
    word2: str = Query(..., min_length=1),
) -> dict[str, object]:
    return create_activities(ActivityRequest(word1=word1, word2=word2))
