"""FastAPI service layer for the Two Words activity generator."""

from __future__ import annotations

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .config import GeneratorConfig
from .generator import ActivityGenerator
from activity_engine import (
    PlayerState,
    generate_local_activities,
    match_nearby_players,
)
from activity_engine.geo_ranker import build_world_sync_update

app = FastAPI(
    title="Two Words Activity Generator API",
    version="0.1.0",
    description="Generates concrete, doable real-world activities from any two words.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_generator = ActivityGenerator(GeneratorConfig())


class ActivityRequest(BaseModel):
    word1: str = Field(..., min_length=1, description="First input word")
    word2: str = Field(..., min_length=1, description="Second input word")


class ActivityItem(BaseModel):
    activity: str
    score: float
    source: str
    related_concepts: list[str] = Field(default_factory=list)


class ActivityResponse(BaseModel):
    word1: str
    word2: str
    activities: list[ActivityItem]


@app.get("/health")
def health() -> dict[str, str]:
    """Health check endpoint."""
    return {"status": "ok"}


@app.post("/api/activities", response_model=ActivityResponse)
def create_activities(payload: ActivityRequest) -> ActivityResponse:
    """Generate ranked real-world activities for two words."""
    try:
        results = _generator.generate(payload.word1, payload.word2)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return ActivityResponse(
        word1=payload.word1,
        word2=payload.word2,
        activities=[ActivityItem(**a.to_dict()) for a in results],
    )


@app.get("/api/activities", response_model=ActivityResponse)
def get_activities(
    word1: str = Query(..., min_length=1),
    word2: str = Query(..., min_length=1),
) -> ActivityResponse:
    """GET convenience endpoint for generating activities."""
    return create_activities(ActivityRequest(word1=word1, word2=word2))


class GeoActivityRequest(BaseModel):
    word_a: str = Field(..., min_length=1)
    word_b: str = Field(..., min_length=1)
    lat: float
    lng: float
    radius_m: float = 1500.0


@app.post("/api/geo-activities")
def create_geo_activities(payload: GeoActivityRequest) -> dict[str, object]:
    """Generate and rank real-world activities bound to nearby POIs."""
    try:
        results = generate_local_activities(
            payload.word_a,
            payload.word_b,
            payload.lat,
            payload.lng,
            radius_m=payload.radius_m,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {
        "word_a": payload.word_a,
        "word_b": payload.word_b,
        "lat": payload.lat,
        "lng": payload.lng,
        "activities": [a.to_dict() for a in results],
    }


class PlayerStatePayload(BaseModel):
    player_id: str
    word_a: str
    word_b: str
    lat: float
    lng: float
    display_name: str = ""


class MatchPlayersRequest(BaseModel):
    player: PlayerStatePayload
    nearby_players: list[PlayerStatePayload] = Field(default_factory=list)
    encounter_radius_m: float = 2000.0


@app.post("/api/match-players")
def match_players_endpoint(payload: MatchPlayersRequest) -> dict[str, object]:
    """Match nearby players by geographic proximity and Two-Word semantic resonance."""
    player_state = PlayerState(**payload.player.model_dump())
    others = [PlayerState(**p.model_dump()) for p in payload.nearby_players]
    matches = match_nearby_players(
        player_state,
        others,
        encounter_radius_m=payload.encounter_radius_m,
    )
    return {
        "player_id": player_state.player_id,
        "matches": [m.to_dict() for m in matches],
    }


@app.websocket("/ws/gameplay")
async def gameplay_ws(websocket: WebSocket) -> None:
    """Real-time WebSocket bridge emitting WORLD_SYNC_UPDATE on word or GPS changes."""
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_json()
            player = PlayerState(
                player_id=str(data.get("player_id", "local_player")),
                word_a=str(data.get("word_a", "coffee")),
                word_b=str(data.get("word_b", "walk")),
                lat=float(data.get("lat", 37.8044)),
                lng=float(data.get("lng", -122.2712)),
                display_name=str(data.get("display_name", "")),
            )
            nearby = [
                PlayerState(
                    player_id=str(p["player_id"]),
                    word_a=str(p["word_a"]),
                    word_b=str(p["word_b"]),
                    lat=float(p["lat"]),
                    lng=float(p["lng"]),
                    display_name=str(p.get("display_name", "")),
                )
                for p in data.get("nearby_players", [])
            ]
            payload = build_world_sync_update(
                player_state=player,
                nearby_players=nearby,
                speed_mps=float(data.get("speed_mps", 0.0)),
                travel_mode=data.get("travel_mode"),
            )
            await websocket.send_json(payload)
    except WebSocketDisconnect:
        return
