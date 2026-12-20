Set-Location "C:\Users\x\Desktop\TwoWords"

# 1. Check if stranded work exists in the Antigravity scratch folder
$scratchPath = "C:\Users\x\.gemini\antigravity\scratch\twowords"
if (Test-Path $scratchPath) {
    Write-Host "WARNING: Found scratch folder at $scratchPath. Listing recently modified files:" -ForegroundColor Yellow
    Get-ChildItem -Path $scratchPath -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 15 FullName, LastWriteTime | Format-Table -AutoSize
}

New-Item -ItemType Directory -Force -Path ".agent\rules" | Out-Null

$lockRules = @"
---
trigger: always_on
---
# TWOWORDS — MANDATORY WORKSPACE LOCK & ANTI-OVERWRITE RULES

## 1. Exact Target Directory & Multi-Agent Lock Protocol
- **ONLY Active Project Root**: ``C:\Users\x\Desktop\TwoWords``
- **FORBIDDEN Scratch Folder**: NEVER read, write, or switch workspace to ``C:\Users\x\.gemini\antigravity\scratch\twowords``. If any doc mentions that scratch path, ignore it.
- **Multi-Agent File Lock**: Before modifying ANY file, run:
  ``powershell -File C:\Users\x\.antigravity-shared-memory\brain-sync.ps1 status``
  Acquire lock with ``lock -File "<filename>" -Agent "Claude" -Purpose "<task>"``, verify saved changes on disk, then run ``unlock -Agent "Claude"``.

## 2. Three Distinct Layers — DO NOT CONFUSE OR OVERWRITE
1. **Primary Web PWA (Vite 8 + TypeScript + Three.js)**: ``src/main.ts``, ``src/engine/*``, ``src/ui/*``, ``src/services/*`` — **THIS IS THE ACTIVE MODERN CLIENT** (fully modularized through v1.5.0). NEVER treat ``src/`` as a stub, and NEVER overwrite ``src/`` with code from legacy ``index.html``.
2. **Legacy Monolith (Reference / Fallback Only)**: Root ``index.html`` + ``js/mmoGameViewEngine.js`` + ``js/pirateEngine.js``. Do not edit unless explicitly asked.
3. **Unity 6000.3 ARCore + Cesium Geospatial Client**: ``Assets/Scripts/*``, ``Assets/Gameplay/*``, ``Assets/Core/*``, ``Assets/UI/*``, ``Assets/Systems/*``. NEVER edit auto-generated ``*.csproj`` files.

## 3. Protected Core Features — LOCKED (DO NOT OVERWRITE, STUB, OR DELETE)
These systems took 4–5 months to build and are **STRICTLY PROTECTED**:

### A. Geo-GPS Anchoring & See-Through Submerged Real-World Engine
- **Rule**: All ships, routes, islands, quest beacons, and POIs MUST anchor to true ``(lat, lon)`` GPS coordinates. The real world sits underwater beneath ``y = 0`` cel-shaded ocean (``uOpacity`` shader uniform) with opaque illuminated OSM buildings/streets on the seabed (``y < 0``).
- **Locked Files**: ``src/engine/submergedWorld.ts``, ``src/engine/shaders/animeWater.ts``, ``src/engine/spatialIndex.ts``, ``src/ui/viewModeLayers.ts``, ``Assets/Scripts/GeoCoordinateUtils.cs``, ``Assets/Scripts/GPSLocationProvider.cs``, ``Assets/Scripts/MapTileManager.cs``, ``Assets/Scripts/Google3DTilesMapController.cs``, ``Assets/Scripts/GPSRouteRenderer.cs``, ``Assets/Scripts/GeofenceManager.cs``

### B. 4-Tier Universal AR Interaction, View Modes & Disembark System
- **Rule**: 100% of world objects register through ``ArInteractionManager`` across Sky, Landmarks, Active Fleet, and Submerged Reef. Preserve all 6 direct HUD view toggles (``3D Chase``, ``Sea Chart``, ``First Person``, ``2D Map``, ``Street View``, ``AR View``), ``Disembark (G)`` on-foot avatar mode, 4 named 3D Islands with docks/nameplates, and Island Exploration Game View.
- **Locked Files**: ``src/engine/arInteractionManager.ts``, ``src/engine/celestialSkyLife.ts``, ``src/engine/harborLighthouse.ts``, ``src/engine/seaMerchantShrine.ts``, ``src/engine/interactiveWorldProps.ts``, ``src/ui/animeHud.ts``, ``src/ui/locationScreenModal.ts``, ``Assets/Scripts/ARLiveViewManager.cs``, ``Assets/Scripts/GeospatialLiveViewManager.cs``, ``Assets/Scripts/GeospatialStatusHUD.cs``, ``Assets/Scripts/ARWaypointMarker.cs``, ``Assets/Scripts/LiveViewNavigationChevrons.cs``, ``Assets/Scripts/AR/ARModeTransitionManager.cs``, ``Assets/Scripts/AR/LandZoneTrigger.cs``, ``Assets/Scripts/ViewModeManager.cs``

### C. 90s Anime Pirate Visuals, Combat VFX, Custom Avatars & MMORPG HUD
- **Rule**: Preserve 90s Retro Anime Pirate + Parchment RPG + Hokusai Ukiyo-e art direction (``#1d4ed8``, ``#dc2626``, ``#6b21a8``, ``#10b981``, ``#f5e6c8``, ``#0f172a``), ``MeshToonMaterial`` + Fresnel rim lighting + ink outlines, ``SpriteAnimator`` 2.5D billboards, ``AvatarStyle`` customizer, Web Audio SFX (``M`` key), Day/Night cycle (``T`` key), Reduced Motion (``R`` key), and Controls Legend (``H`` key). Load artwork from ``public/assets/`` instead of inline SVG placeholders.
- **Locked Files**: ``src/engine/gameEngine.ts``, ``src/engine/shipRenderer.ts``, ``src/engine/spriteAnimator.ts``, ``src/engine/combatVfx.ts``, ``src/engine/playerController.ts``, ``src/engine/entityManager.ts``, ``src/engine/audioSfx.ts``, ``src/ui/playerSetup.ts``, ``src/ui/encounterModal.ts``, ``src/ui/minimapRadar.ts``, ``src/ui/controlsLegend.ts``, ``js/mmoGameViewEngine.js``, ``css/mmo-gameview.css``, ``Assets/Gameplay/Player/PlayerController.cs``, ``Assets/Scripts/PlayerAvatarController.cs``, ``Assets/Gameplay/Enemies/EnemyAI.cs``, ``Assets/Scripts/ThirdPersonMapCameraController.cs``, ``Assets/Scripts/RadarMinimapOverlay.cs``, ``Assets/Scripts/MapHUDController.cs``, ``Assets/Scripts/MapPOIController.cs``, ``Assets/Scripts/WorldSpriteObjectManager.cs``, ``Assets/Scripts/ProceduralSpriteGenerator.cs``

### D. TwoWords Semantic Quest Engine, Co-op Bridge, Fleet Multiplayer & Save State
- **Rule**: Preserve ``TwoWordsQuestHud`` live mutations + ``/api/activities/local`` offline semantic engine (MiniLM + ConceptNet + SQLite), ``Co-op Bridge`` player matching, Fleet Chat/Beacons/Territory Capture/Kraken Raid/Shop, and offline persistence. Never add third-party tracking SDKs.
- **Locked Files**: ``src/ui/twoWordsQuestHud.ts``, ``src/ui/socialPanel.ts``, ``src/services/pirateApi.ts``, ``src/services/localSave.ts``, ``src/services/facebookBridge.ts``, ``activity_engine/*``, ``server/pirateServer.js``, ``server/server.js``, ``Assets/Systems/Save/SaveSystem.cs``, ``Assets/Scripts/BackendNetworkManager.cs``, ``Assets/Scripts/BrainSyncEditorWindow.cs``, ``scripts/brain-watcher.cjs``
- **Protected PowerShell Scripts (RUN ONLY — NEVER OVERWRITE)**: ``Start-PermanentTunnel.ps1``, ``brain-sync.ps1``

## 4. Mandatory Verification & Anti-Overwrite Protocol
- **No Silent Rewrites**: Never replace full files with abbreviated code or ``// ... rest of code`` placeholders.
- **One Feature Per Chat**: Fix and verify one single feature at a time.
- **Run Checks & Prove Every Fix**: Before claiming any task is done, run ``npm run check`` (or ``npx tsc --noEmit``) and output:
  1. Exact file path and line numbers modified.
  2. ``git diff`` proving no locked features were deleted or overwritten.
  3. Confirmation that ``src/main.ts`` / ``GameEngine`` (or Unity ``GameManager.cs``) actively calls the updated code.
"@

Set-Content -Path ".agent\rules\protect-core-features.md" -Value $lockRules -Encoding UTF8
Set-Content -Path "CLAUDE.md" -Value $lockRules -Encoding UTF8

$conscience = @"
# CONSCIENCE.md — TwoWords Binding Guardrails

## Core Vision & Player Promise
- **What this product feels like**: A 90s retro anime sea-faring pirate MMORPG and GPS-anchored real-world exploration game where players sail across a cel-shaded ocean over a submerged real-world city, complete semantic Two-Word quests, disembark onto 3D islands, and form Co-op Bridges with nearby players.
- **Who it serves**: Explorers, anime/JRPG fans, and mobile/desktop players seeking real-world discovery, co-op fleet adventures, and offline-first semantic quests.
- **Non-goals**: No third-party ad/tracking SDKs, no generic placeholder SVGs replacing ``public/assets/`` art, and no unanchored fake coordinates.

## Non-Negotiable Guardrails
Agents must NEVER:
- Overwrite, stub out, or delete any file listed in ``.agent/rules/protect-core-features.md`` / ``CLAUDE.md``.
- Edit files inside ``C:\Users\x\.gemini\antigravity\scratch\twowords`` or any temp directory.
- Alter authentication, Stripe payment guards, offline-first ``localSave.ts``, or privacy guarantees without explicit approval.
- Mark a task complete without running ``npm run check`` and showing exact file paths, line numbers, and ``git diff``.
"@

Set-Content -Path "CONSCIENCE.md" -Value $conscience -Encoding UTF8

git add .agent/rules/protect-core-features.md CLAUDE.md CONSCIENCE.md
git commit -m "Lock all TwoWords v1.5.0 core features and remove scratch-folder redirect"
Write-Host "DONE: Workspace locked to C:\Users\x\Desktop\TwoWords with all v1.5.0 systems protected." -ForegroundColor Green

