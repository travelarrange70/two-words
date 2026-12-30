# JAPANESE_ANIME_ART.md
> Authoritative Japanese Anime Art Direction & Character Pipeline for TwoWords.
> Agents should consult this file alongside `CONSCIENCE.md` and `ROADMAP.md` when designing characters, sprites, shaders, and UI.

## 🎨 Core Anime Visual Style
- **Cel-Shaded 3D (`MeshToonMaterial`)**: Use 3-band nearest-neighbor `DataTexture` gradient maps (`createToonGradientMap`) for crisp anime shadow steps.
- **Ink Outlines (`BackSide` silhouette)**: Every major ship, character, and landmark mesh uses a `#121826` ink outline (`1.045–1.08` scale).
- **AKIRA (1988) Neo-Tokyo Light-Trails**: High-speed boosting/dashing ships emit long-exposure Kaneda Crimson (`#ef4444`) and Esper Cyan (`#38bdf8`) light ribbons (`CombatVfxManager.spawnAkiraLightTrail`), respecting `reducedMotion`.
- **Color & Atmosphere**: Vibrant cyan/cobalt ocean (`#4fc3ff` → `#0f172a` night), golden sunset accents (`#f97316`), and high-contrast `#facc15` / `#38bdf8` UI highlights.
- **2D/HUD Portraits**: Crisp inline SVG anime character portraits in `src/data/characters.ts` with distinct silhouettes, hair/coat colors, and faction emblems.

## 🏴‍☠️ Original Character & Sprite Roster
- **Player Avatar (`createPlayerAvatar`)**: Stylized anime pirate captain with coat, tricorn hat, gold emblem, and walking/jump animations.
- **Fleet Ships (`createPlayerShip`)**: Tapered anime prow, billowing curved sail, masthead pennant, and faction hull colors.
- **Partner & World Sprites**: Elevated glowing treasure chests and landmarks (`Starbucks`, `McDonald's`, `Target`, `Costco`).

## 🤖 Continuous Agent Art Pipeline
Agents working on visual polish should:
1. **Research & Prototype**: Explore new cel-shading, rim-lighting, particle trails, and anime UI micro-interactions.
2. **Construct Original Characters**: Expand `src/data/characters.ts` and `src/engine/shipRenderer.ts` with original anime captains, crewmates, and sea-monster bosses.
3. **Verify**: Run `npm run check` and respect `CONSCIENCE.md` (no unapproved external tracking/network calls).
