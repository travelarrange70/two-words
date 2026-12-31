# TwoWords — Underwater Game Research & Visual/Interactivity Reference

**Purpose:** Gather the visual and interaction language of games set underwater, then use it as a source for a distinct TwoWords direction — not to copy assets or exact designs.

**Scope:** Subnautica, Barotrauma, ABZÛ, Endless Ocean, and Depth. Technical references are Three.js/WebGL underwater implementations.

---

## 1. Game references

### Subnautica — depth as the aesthetic [1][2]
- Art direction: stylized but not cartoony, with simple, slightly exaggerated silhouettes; approachable, colorful, and fun, with a darker edge for deeper/creepier biomes [2].
- Biomes are distinct but cohesive. Transitional "palette cleanser" zones of sand/rock, extreme vertical drop-offs, and strong underwater fog hide abrupt cuts; viewing distance is pulled in so the next biome is rarely visible from the current one [2].
- Safe Shallows use warm lighting plus bright blue fog, light rays, and caustics on the sea floor; dense detail and a close shallow horizon create the feeling of clear water [2].
- Deep water is a descending tonal journey: steel-blue shallows → deep-water blue → near-black abyss. Cyan/bioluminescence is the main luminous language, appearing as discovered, intermittent living traces; one warm PDA-orange accent marks the survivor/HUD concern. UI reads as a dive computer, with cool instrument panels and selective visibility — darkness withholds information instead of clearing it [1].
- Depth is the organizing principle: light, color, panels, labels, and signals descend from shallows to darkness. Illumination comes from within (bioluminescence, equipment, survival systems) rather than from a generic sun [1].

### Barotrauma — systems, roles, and pressure [7]
- A 2D side-scrolling submarine simulator set under Europa's ice. The crew has jobs; navigation uses sonar; the submarine simulates oxygen, power, weapons, hull integrity, water/flooding, and pressure [7].
- A hull breach floods the ship, damages structures, impedes movement, and can cause suffocation or crushing; an irreparably damaged vessel often ends the round. Crisis management is the recurring moment-to-moment theme [7].
- Roles include Captain, Engineer, Mechanic, Medical Doctor, and Security Officer, each with responsibilities that force coordination: steering/orders, power/reactor, machinery/pumps/hull repairs, health/supplies, and defense/crew behavior [7].
- The design hook is interlocking systems and specialized roles: one person cannot steer and weld; failure cascades. This is a co-op pressure model, not just a visual one.

### ABZÛ — dreamlike clarity, neutral buoyancy, and readable life [3][4]
- The goal was not scuba simulation but the "dream" of the ocean: iconic, memorable creatures and a stylized world that balances visual noise with clarity. Stylization is both aesthetic and functional — it keeps the image parsable with fish, kelp, particles, corals, and seagrass on screen [3].
- Movement inspiration is scuba's neutral buoyancy: at rest the diver neither rises nor falls. The game allows full flips and underwater "ballet," with camera work that never disorients by flipping the view [3].
- The team extended Unreal for dense, vivid worlds: volumetric murk and light rays, procedural kelp, and huge fish schools. Most fish use material-based motion and instancing rather than skeletons; the scene showed ~11,000 fish, up from about 30 skeletal rigs [3][4].
- Fish are simplified to iconic silhouettes, with low-contrast textures so shapes read; low detail/exaggeration is tuned until the animal is recognizable [4]. Past a set distance, fog becomes solid; before that is a "silhouette range" where lights are dimmed and shapes read as murky outlines. Portal cards and long light-ray cards fake/guide visibility; fog can have a "hole" showing the way out [4].
- Environment design uses lighting, atmospheric density, and color for emotional curve and legibility; levels were playtested so players feel exploration without being lost [3].

### Endless Ocean — consequence-free exploration and a hub-and-dive rhythm [8]
- The beauty is that players can do as much or as little as they like. A calm, relaxed atmosphere lets divers explore shipwrecks, ruins, marine life, fish logs, and photography at their own pace [8].
- The boat is a hub: a crew member advises, the cabin holds a fish log and missions, and deck/aquarium modes provide downtime. Diving uses a camera/bait and pointer interaction; co-op lets two players dive together with a communication mode [8].
- The design prioritizes relaxation over pressure: no fail-state treadmill, self-directed discovery, and a loop of prepare → dive → observe/record → return/log.

### Depth — dark-water asymmetric pressure [9]
- A multiplayer game in a dark aquatic world where sharks and divers use stealth, teamwork, and different senses/tools. Divers explore the abyss for treasure and upgrade; sharks stalk, sense, and hunt [9].
- The appeal is tension from darkness and dynamic lighting/shadows, with asymmetric goals: divers retrieve/defend, sharks ambush [9].

---

## 2. Technical building blocks

### Beer–Lambert depth absorption [5][6]
- Red light is absorbed fastest, blue/cyan persists; per-channel depth grading makes distance dissolve into deep-water murk. This is the single biggest "ocean, not pool" cue [5][6].
- Use depth (or distance from the camera along the view ray) to blend toward a deep-water color, with different extinction per channel. Keep the water color consistent with the zone palette.

### Light shafts and caustics [5][6]
- Volumetric god rays can be raymarched from a depth buffer and modulated by a caustic pattern projected along the sun direction; a cheaper web option is screen-space radial blur or additive fake shafts at half resolution [5].
- Caustics should be organic, not tiled: domain-warped voronoi/noise pooling on the seabed and upward-facing surfaces, animated and intensity-scaled by depth/light [5][6].
- WaterThreeJS adds Snell's window: looking up, the surface refracts the sky into a bright rippling ceiling; past the critical angle, total internal reflection gives a sunlit turquoise glow rather than black [5].
- Marine snow/particulates add scale and depth; bubble columns and drifting particles reinforce immersion [5][6].

### Post-processing and grade [5][6]
- HDR/half-float rendering, then a single tone-map/grade at the end: threshold bloom, ACES or AgX, saturation/contrast, film grain, subtle chromatic aberration, vignette [5][6]. AgX was noted as preserving teal better than ACES in one reference [6].
- Use depth of field sparingly to separate mid-field from far murk; keep it performance-aware [6].
- Do not apply strong chromatic aberration/grain all the time; reserve distortion for low-oxygen/danger states so it reads as a signal, not a constant filter.

### Camera and movement [3][4]
- Neutral buoyancy and full 3D movement create the weightless feel; camera work must prevent disorientation, especially during flips [3].
- Silhouette range, fog, portal cards, and light rays guide the eye and preserve legibility when the world is dense [4].
- Cross-fade the waterline rather than cutting; evaluate water level on the CPU to know when the camera is submerged and switch fog/refraction/audio states cleanly [5].

### Audio/feedback (design inference, not from the cited pages)
- Underwater low-pass filtering, muffled ambience, bubble/sonar one-shots, and a heartbeat/low-oxygen loop can make pressure audible. Sonar pings can double as a map/scan feedback cue. These should be tied to the same depth/air state as the visuals.

---

## 3. Working implications for TwoWords

- Make depth the structural device: separate shallow/mid/deep zones with distinct palettes, fog density, light levels, audio bands, and affordances — not just a single blue fog.
- Use a dive-computer HUD: cool cyan instrument panels, selective glowing information, and one warm orange reserved for oxygen/alert/urgent state. Keep the ocean dark enough that the glow means something.
- Adopt the ABZU/Endless Ocean baseline for exploration: the submerged city should be a place to swim, scan, photograph, catalog, and recover — with tension concentrated in danger/raid states, not constant pressure.
- Borrow Barotrauma's role/crisis thinking for fleet co-op: lightweight crew roles (navigator/sonar, engineer/power, mechanic/hull, scout) that change what each player can do during a dive/raid. Do not turn the whole game into a full submarine sim.
- Build a sonar/scan/log loop: ping to reveal or clarify the submerged city, scan artifacts/buildings, catalog finds, and feed the existing clue-to-vault/vertical quest systems. A "dive log" can be the TwoWords-specific twist: two-word entries/coordinates that players combine.
- Treat marine life as weather/beats: schools and bioluminescent creatures as navigation/atmosphere; larger threats only in danger/raid contexts. Use silhouette/readability techniques so the scene stays legible.
- Movement: neutral-buoyancy feel, full 3D freedom, and camera safety (no disorienting flips) in the submerged 6DOF/dive controller.
- Minimal visual pass: depth-based per-channel fog + god rays + caustics + marine snow + a restrained grade (bloom, mild vignette, grain) + low-oxygen distortion/heartbeat. Validate on web performance before adding full raymarched volumetrics.

## Sources

[1] https://designbycurio.com/learn/subnautica-2018-deep — Subnautica Deep design style guide
[2] https://www.rockpapershotgun.com/subnautica-flora-artwork — Subnautica flora art interview
[3] https://80.lv/articles/interview-with-the-creative-director-of-abzu — ABZU creative director interview
[4] https://gamedevsuperpowers.com/case-studies/creating-the-art-of-abzu — How ABZU fills a sea with fish you can still read
[5] https://github.com/achrefelouafi/WaterThreeJS — WaterThreeJS underwater Three.js demo
[6] https://github.com/forbiddenlink/ocean-simulator — Ocean simulator Three.js underwater ecosystem
[7] https://barotrauma.org/ — Barotrauma official guide
[8] https://www.nintendo.com/en-gb/News/2007/Take-a-plunge-into-Endless-Ocean-250098.html — Endless Ocean announcement
[9] https://www.depthgame.com — Depth official site

This file is a research synthesis, not a copy of any game's assets.