# TwoWords — System Design & Architecture

## 1. High-Level Architecture

```mermaid
flowchart TD
    User["Player (Web PWA / Unity AR)"] --> HUD["TwoWordsQuestHud & SocialPanel"]
    User --> Engine["GameEngine (Three.js Anime 3D + 2.5D)"]

    subgraph Frontend["Vite 8 + TypeScript Client (src/)"]
        HUD -->|"GET /api/activities/local"| API["FastAPI / Express Proxy"]
        Engine --> Ship["shipRenderer.ts (Toon + Rim + Ink Outline)"]
        Engine --> Sprite["spriteAnimator.ts (2.5D Billboards)"]
        Engine --> Seabed["submergedWorld.ts (OSM Seabed y < 0)"]
        Engine --> Save["localSave.ts (Offline Persistence)"]
    end

    subgraph Backend["Python Activity Engine & Node Fleet Server"]
        API --> PyEngine["activity_engine/ (MiniLM + ConceptNet + SQLite)"]
        PyEngine -->|"Activities + Co-op Matches"| HUD
        HUD <-->|"WebSocket /ws"| Fleet["pirateServer.js (Fleet Chat, Beacons, Factions)"]
    end

    subgraph Sync["Multi-Agent & Unity Bridge"]
        Brain["SHARED_BRAIN.json + brain-sync.ps1"] <--> Unity["Unity Editor Bridge (ARCore + Cesium)"]
        Brain <--> GitHub["GitHub (origin/main)"]
    end
```

## 2. Quest & Co-op Bridge Data Flow

```mermaid
sequenceDiagram
    participant P as Player
    participant HUD as TwoWordsQuestHud
    participant API as /api/activities/local
    participant AE as activity_engine

    P->>HUD: Enter word_a, word_b
    HUD->>API: GET ?word_a&word_b&lat&lng
    API->>AE: generate_local_activities() + match_nearby_players()
    AE-->>API: Ranked Quests + Co-op Bridge Matches
    API-->>HUD: JSON { activities, matches }
    HUD-->>P: Render Quest Cards & Co-op Bridge
    P->>HUD: Click Claim
    HUD-->>P: Award Doubloons + Suggest Word Mutations
```
