# 🎨 TwoWords Art Canvas & Framework — *Akira* (1988)

## 1. Storyline & Thematic Influence
Katsuhiro Otomo’s *Akira* (1988) is set in **Neo-Tokyo (2019)**, rebuilt atop the ruins of Old Tokyo after a cataclysmic psychic explosion. The story follows **Shotaro Kaneda** (leader of a *bōsōzoku* motorcycle gang) and **Tetsuo Shima**, whose latent psychokinetic powers spiral out of control after a military experiment, culminating at the unfinished Olympic Stadium.

**How this shapes TwoWords:**
- **Submerged Neo-Tokyo:** Our flooded real-world seabed (`y < 0` in `SubmergedWorldManager`) mirrors Old Tokyo beneath Neo-Tokyo—dense, brutalist, neon-lit streets and buildings visible beneath the translucent cel-shaded ocean (`y = 0`).
- **Two-Word Psychic Resonance:** Just as Kaneda and Tetsuo’s bond drives the plot, TwoWords’ **🤝 Co-op Bridge** matches nearby players whose Two Words resonate.

## 2. Color Palette (Neo-Tokyo Night & Crimson Motif)
| Token | Hex | Usage in TwoWords |
|-------|-----|-------------------|
| **Deep Neo-Tokyo Ink** | `#041322` | Seabed, HUD backdrops, cel-shaded ink outlines |
| **Kaneda Crimson** | `#E65F5C` / `#EF4444` | Primary quest accents, ship hull/sail highlights, light trails |
| **Esper Cyan** | `#38BDF8` / `#4ECDC4` | Submerged building wireframes, Co-op Bridge quests, Fresnel rim light |
| **Sodium Amber** | `#F4C95D` / `#E09F3E` | Distance/fit badges, doubloon rewards, Claim buttons |
| **Psychic White-Out** | `#FFF3E0` | High-contrast text, impact flashes, cel-shaded specular rims |

## 3. Cel Animation & Iconic Light Trails
- **Hand-Drawn Cel Look:** `THREE.MeshToonMaterial` + quantized `gradientMap` ramps + `addInkOutline` (Inverted Hull `THREE.BackSide`).
- **Kinetic Light Trails:** Inspired by Kaneda’s motorcycle tail-light streaks across Neo-Tokyo highways, `CombatVfxManager.spawnAkiraLightTrail` emits high-velocity crimson/cyan energy streaks behind dashing ships and avatars (respecting `reducedMotion`).
- **2.5D Crisp Billboards:** `SpriteAnimator` uses `alphaTest: 0.1` for sharp, hand-inked cel edges.

## 4. Poster & Key-Frame Visual References
- **The Slide Stop Poster:** Kaneda walking toward his low-slung cherry-red motorcycle against the towering Neo-Tokyo skyline, stamped with bold distressed red typography (**アキラ**).
- **The Akira Slide Frame:** Kaneda leaning his bike almost horizontal against the asphalt as a brilliant streak of red tail-light cuts across the dark, grimy street.
- **Highway Chase & Olympic Stadium:** Elevated expressway clashes lit by headlight streaks, and the massive, sterile concrete architecture of the unfinished Neo-Tokyo Olympic Stadium.
