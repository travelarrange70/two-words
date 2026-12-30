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

## 3. AR Design Hierarchy & Universal Interaction Layer

Every visual object in TwoWords sits in a single 4-tier spatial hierarchy so that **100% of world objects are touchable, inspectable, and interactable** via tap/click or AR raycast:

1. **Tier 0 — Sky & Atmosphere (`celestialSkyLife.ts`)**
   - Sky lanterns, seabirds, floating beacons -> tap to claim wind/luck buffs or trigger lantern wishes.
2. **Tier 1 — Horizon Landmarks (`harborLighthouse.ts`, `seaMerchantShrine.ts`)**
   - Lighthouse -> tap to scan nearby co-op players / reveal fog of war.
   - Sea Merchant Shrine -> tap to open trade/blessing modal & claim daily offering.
3. **Tier 2 — Active Surface & Fleet (`shipRenderer.ts`, `entityManager.ts`, `playerController.ts`)**
   - Player ship, NPC pirate ships, rival faction fleets -> tap to inspect, hail, trade, or initiate broadside combat.
4. **Tier 3 — Reef & Submerged World (`interactiveWorldProps.ts`, `submergedWorld.ts`)**
   - Swimming fish, barnacle rocks, submerged OSM buildings -> tap to harvest doubloons, salvage clues, or trigger mini-games.

### Interaction Contract (`src/engine/arInteractionManager.ts`)
- Every interactable `THREE.Object3D` registers an `InteractableEntry` (`id`, `kind`, `label`, `actionLabel`, `cooldownMs`, `onInteract`).
- One central `ArInteractionManager` raycasts pointer/touch events across **all registered tiers** by priority (foreground prop/ship -> landmark -> submerged building -> sky life), enforces per-object cooldowns, and emits a structured `InteractionResult` for floating popups, SFX, and HUD modals.
- UI overlays (`animeHud.ts`, `encounterModal.ts`, `playerSetup.ts`) consume the same `portraitUrl` / art assets stored under `public/assets/` instead of inline SVG placeholders.
