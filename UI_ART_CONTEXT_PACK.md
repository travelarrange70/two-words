# Two Words — UI, GUI & Art Context Pack

Use this pack to feed into any LLM or image-generation tool to upgrade the UI, HUD, characters, and graphics of **Two Words**.

---

## 1. Visual & Design Standards
- **Theme:** 100% Pirate / Nautical self-betterment game (no generic checklists, dumbbells, or modern office icons).
- **Aesthetic:** Crisp, vibrant, modern stylized 2D/3D indie game art.
- **Lighting & Palette:** Consistent top-left warm sunlight, clean edges, deep sea teals (`#0F4C5C`, `#1D8A99`), weathered wood (`#6D4C3D`, `#8C5A3C`), burnished gold (`#E09F3E`, `#F4C95D`), sunlit parchment (`#FFF3E0`), coral/crimson accents (`#E65F5C`).
- **Readability:** Must read clearly at small Facebook/social UI sizes (32×32px to 64×64px).

---

## 2. Key Files & Sections to Feed

### A. Centralized SVG Asset Registry (`js/svgAssets.js`)
- Exports `PIRATE_SVG_ASSETS` and `getPirateSvg(key, size)`.
- Current keys: `captainBarnaby`, `sunlitDoubloon`, `portSerenity`, `stormSunSails`, `brassSpyglass`, `whisperingReef`.
- **Upgrade prompt:** *"Upgrade the SVGs in `PIRATE_SVG_ASSETS` with richer gradients, subtle drop-shadows, and cleaner 64×64 vector detail, keeping the exact same export keys."*

### B. Pirate HUD & Fleet Modal (`js/pirateEngine.js`)
- **Styles:** `styleEl.textContent` (lines `7–190`).
- **Fleet & Booty Modal:** `showFleetModal()` (lines `1223–1350`).
- **Upgrade prompt:** *"Redesign `styleEl.textContent` and `showFleetModal()` into a cohesive, modern stylized pirate game UI (parchment cards, burnished gold borders, deep sea teal glassmorphism, crisp typography) while keeping all existing element IDs (`#pirate-main-modal`, `#btn-close-fleet`, `#btn-engage-nearest`, `#btn-repair-hull`, `#btn-daily-plunder`) intact."*

### C. Main HTML & HUD (`index.html`)
- **HUD Elements:** `#daily-challenge-chip`, `#btn-toggle-viewmode`, `#ar-mode-strip`, and the World Codex overlay.
- **Script Entry:** `<script type="module" src="js/pirateEngine.js"></script>` (line `13212`).

### D. Map Themes & Loot (`server/services/wordEngineService.js`)
- `worldDatabase`, `THEME_MAP`, and `deriveLootForWorld`.
- **Upgrade prompt:** *"Expand `THEME_MAP` and `deriveLootForWorld` with richer pirate lore, cohesive color palettes, and self-betterment item names."*

---

## 3. Ready-to-Use 3D/2D Image-Generation Prompts
Save generated PNG/WebP sprites to `server/public/icons/` (served at `/icons/<name>.png`):

1. **Captain Barnaby "True-North" Finch:** `Stylized modern 2D/3D mobile game character portrait of a cheerful, family-friendly pirate captain mentor, wearing a deep teal tricorn hat with burnished gold trim and a coral neckerchief, holding a glowing brass compass, warm top-left sunlight rim lighting, clean bold silhouette, vibrant nautical palette.`
2. **Sunlit Streak Doubloon:** `Stylized 3D/2D game inventory icon of a chunky octagonal gold pirate doubloon with a raised sunlit compass rose in the center and a small coral-red jewel at its heart, warm top-left highlight, crisp clean edges, readable at small UI sizes.`
3. **Port Serenity:** `Stylized 3D/2D pirate game map icon of a peaceful tropical harbor cove with a striped coral-and-parchment lighthouse beaming warm golden light, turquoise water, sandy crescent beach, top-left sunlight, clean bold silhouette.`
4. **Storm-Tested Sun-Sails:** `Stylized 3D mobile game asset of a billowing pirate ship mainsail made of sunlit parchment canvas with burnished gold stitching and a bold coral-red compass star emblem, weathered wooden mast, warm top-left sunlight, clean stylized PBR shading.`
5. **Brass Focus-Spyglass:** `Stylized 3D game prop of a telescoping pirate brass spyglass with a deep teal leather grip and a glowing aquamarine lens, warm top-left rim lighting, crisp stylized metallic and leather textures, bold readable silhouette.`
6. **Whispering Reef:** `Stylized 3D isometric pirate island for a mobile adventure game, turquoise coral reef shallows surrounding a sunlit sandy cove, a weathered wooden pier, a swaying palm tree, and a glowing coral-red crystal beacon tower at the summit, warm top-left sunlight.`
