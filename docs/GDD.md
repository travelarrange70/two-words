# TwoWords — Game Design Document (GDD)

## 1. Core Gameplay Loop
1. **Set Your Two Words:** Player enters `word_a` + `word_b` (e.g., `Coffee` + `Adventure`).
2. **Sail & Explore:** Navigate the cel-shaded ocean (`y = 0`) over the flooded real-world seabed (`y < 0`) using WASD/Arrows or live GPS. Press `G` to disembark on foot.
3. **Complete Ranked Quests:** Approach 3D quest beacons (`TwoWordsQuestHud`) anchored to real-world POIs.
4. **Claim & Mutate:** Click **Claim** to earn **Doubloons** and unlock **Next Two-Word Mutations** (chained semantic combos).
5. **Co-op Bridge Encounters:** Nearby players with resonant Two Words trigger a **🤝 Co-op Bridge** quest at their geographic midpoint.

## 2. Scoring & Progression Formulas
- **Location / Activity Score:**
  $$\text{total\_score} = 0.60 \times \text{semantic\_similarity} + 0.40 \times \text{spatial\_closeness\_decay}$$
- **Player-to-Player Match Score:**
  $$\text{match\_score} = 0.55 \times \text{semantic\_resonance} + 0.45 \times \text{spatial\_closeness\_decay}$$

## 3. Japanese MMORPG-Inspired Systems
- **Adventure Board & Daily Bounties:** *Blue Protocol*-style daily targets (Treasure Hunter, Territory Raider) + Fleet Co-op Raid Boss (**Abyssal Kraken**).
- **Co-op Resonance Bonus:** *FFXIV* Roulette-inspired bonus doubloons when completing a **🤝 Co-op Bridge** with another player.
- **Ship Upgrades & Avatar Customizer:** Spend doubloons in `socialPanel.ts` Shop for speed/cannon upgrades and customize skin, hair, outfit, and headgear (`AvatarStyle`).

## 4. Visual & Audio Direction
- **Anime 3D Mode:** `THREE.MeshToonMaterial` with quantized `gradientMap` ramps, Fresnel rim lighting (`applyAnimeRimLighting`), and Inverted Hull ink outlines (`addInkOutline`).
- **2.5D Billboards:** `SpriteAnimator` (`THREE.SpriteMaterial` + `alphaTest: 0.1`) for crisp anime NPCs and emote flares.
- **Audio:** Zero-dependency Web Audio SFX (`audioSfx.ts`) for cannons, wind dash, loot chimes, and Sea Shanty ambient toggle (`M` key).
