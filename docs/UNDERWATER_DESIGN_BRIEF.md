# TwoWords — Underwater Art & Interaction Direction

**Goal:** Turn real underwater games' visual and interaction language into a distinct TwoWords direction. Copy the tactics, not the settings, assets, or characters.
**Assumptions:** 2D/social layer + 3D GPS pirate/fleet game; dive air/pressure; deep-vent ascent boost; submerged city (80 buildings, 60 items, 12 tokens, 4 docks/islands); vertical clue-to-vault quests; fleet co-op; idle progression.
**Ground rules:** 2D/3D views decoupled; floating-origin GPS only; every island/dock/submerged-city block/POI geo-locked and re-projected on origin shift; no hardcoded unanchored `Vector3`; protected files untouched (`GameManager.cs`, `ViewModeManager.cs`, `BackendNetworkManager.cs`, `SaveSystem.cs`).

---

## 1. The through-line

- **Two pressure families.** Survival/pressure (Subnautica, Barotrauma, Depth) and wonder/observation (ABZÛ, Endless Ocean). Run them as modes/routes: a "run" with a cost, and a "drift" without a fail state.
- **Water is a reading medium, not just movement.** Light, fog, and sound carry information. If the HUD has to explain the water, the water design has failed.
- **Separate wonder from tension.** Use dive type/route, not one oxygen meter that is always red. Exploration is consequence-free; tension concentrates in danger/raid states and breaches.
- **Readability is a constraint, not a compromise.** Simplify/exaggerate silhouettes, use silhouette ranges and guides, and keep the image parsable among fish, kelp, particles, and ruins.

---

## 2. Game synthesis

| Game | Art / light / fog / post | Loop / tension | Audio / feedback | Adapt — not copy |
|---|---|---|---|---|
| **Subnautica** [1][2] | Stylized, simple exaggerated silhouettes, not cartoony: approachable, colorful, fun, with a darker edge for deep biomes. Biomes separated by transitional "palette cleanser" sand/rock zones, extreme vertical drop-offs, and strong fog; distance is pulled so the next biome is rarely visible. Safe Shallows: warm light + bright blue fog, light rays and caustics on the sea floor, dense detail and a close shallow horizon. Deep: steel-blue → deep blue → near-black abyss; cyan bioluminescence as the main luminous language; one warm PDA-orange accent for the survivor/HUD; dive-computer panels and selective visibility. [1][2] | Explore → scan/collect → build/base → descend → unlock. Oxygen and depth are the clocks; vehicles/protection extend the range. Non-violent: creatures are warded off, not fought; light and sound attract predators, so stealth/sound/light are tactical. Depth is spatial (air pockets, vents, ascent), not just a timer. Scanning is the progression verb; building is the reward loop. [1][2] | Diegetic and threat/visibility-driven: fear comes from not seeing/hearing, not jump scares; lighting/engines/sound become tactical controls. [1][2] | **Fog as a border, not weather.** Use fog distance and vertical drop-offs so each submerged district is invisible from the last. Make the 80 buildings read as separate districts with a seam; let the vertical clue-to-vault chain cross one seam at a time. Per-district fog/extinction curves + a readability floor for navigation/clue legibility. [1][2] |
| **Barotrauma** [7] | 2D side/cross-section; the z-axis is the sub's depth. Low-saturation, washed-out palette, rust, flickering neon, red deck lighting, line art on some objects; semi-realistic 1980s sci-fi/Soviet-rustic machinery; deliberately dull, depressing, suffocating, not cartoonish. 2D limits lighting: baked per-object lights, color masks, pseudo-specular maps. Darkness is functional — most of the screen is black; you see line-of-sight (usually one room), doors stay shut to control flooding. Outside is pitch black, seen only through a flashlight cone, sonar return, or a brief silhouette. [7] | Co-op crew sim: Captain/Engineer/Mechanic/Medical Doctor/Security Officer/Assistant. Cargo/mining/artifact runs between outposts; maintain reactor, pumps, wiring, doors; hull breach → flooding → structure damage → suffocation/crush depth. Response is role-based: mechanic patches/drains, engineer rewires doors/pumps, medic moves survivors, security clears the intruder, captain repositions. Sonar/equipment management is part of the loop; marine life is a hull threat, not a boss fight. [7] | Sound carries evidence through bulkheads: creaks, alarms, reactor hum, water. You hear before you see; the hum is baseline health, alarms are escalation; industrial/electronic score rather than melodic. [7] | **The city is one hull.** Model the 80 buildings as modules in one pressurized hull with zones, doors, power, air, water, and crush tolerance. A breach floods deterministically and closes doors; repairs are role-based. The 2D/social map becomes a cross-section: who is trapped, which district is flooding, which route is open. Idle upkeep feeds a maintenance backlog that shows up as audible/visible pressure and occasional micro-breaches. Guardrail: a breach budget per district/visit, and open calm. [7] |
| **ABZÛ** [3][4] | Not scuba simulation; the "dream" of the ocean. Stylized/illustrative, iconic rather than photoreal; real species simplified to iconic features; visual noise vs clarity, with a readable image even among many fish/kelp/particles. Bright blues/greens, painted light; light, atmospheric density, and color carry emotion/narrative with no dialogue. Murk increases with depth; a gradient curve drawn before 3D models governs speed and dominant color at multiple scales. Tech: volumetric murk/light rays, procedural kelp, custom fish animation; 200+ species; ~10,000 fish in one room; modular terrain height patches; no dedicated animator. [3][4] | Swimming is the whole interface: full 360 control, neutral buoyancy at rest, flips/somersaults, dolphin kick, ride megafauna, jump out of water. No oxygen, no death, no combat, few shells; sonar chimes interact with marine life; free trapped machines/release shoals to repopulate; light environmental puzzles; meditation on shark-shaped pedestals; land sections; a linear path through interconnected areas. Tension is deliberately low — lulls and peaks, not survival pressure. The great white is respected, not fatal; fear comes from darkness/murk, not a threat meter. [3][4] | Austin Wintory score; sonar chimes; immersive wash; music carries the emotional curve; no combat audio. [3][4] | **Darkness as a prepared state, not a fail state.** Route the best vault clues and most beautiful city interiors through dark/low-visibility zones; make "going dark" voluntary and prepared (lights off, bioluminescence, a friend's light, a cold-light/UV tool). Each vault clue gets a read condition (light/dark/sound/another player's perception) shown in the quest log without the answer. Alternate light-readable and dark-readable clues in the vertical chain. This turns the 60 world items and 80 buildings into a puzzle language, not a texture pass. [3][4] |
| **Endless Ocean** [8] | Vibrant but realistic underwater worlds; beautiful lighting; sun rays filtering onto divers; the flashlight is a beam whose brightness depends on the range of the object it is spotlighting. Light beams shimmer; water feels warmer at the surface than deeper; night diving reveals a foreboding ocean; each location (reef, wreck graveyard, caves, deep crevasse) has its own look. Below-water is the polished part; boat/character models are stiff/ugly — spend budget on the medium, not the vessel/avatar. [8] | Relaxed exploration; no time limits/failure; catalog species, photograph, feed, whistle, multisensor for buried treasure, dolphin companion/ride, free diving/air is depth-dependent rather than time-based; suits/upgrades extend dive time and reduce damage; guided tours, photo requests, map selling, private reef/aquarium, side quests. Air is a soft return-to-support clock; you can surface at any time. Tension is curiosity and rare-encounter awe, plus night/dark. [8] | One of the best Wii soundtracks; moody music; ambient water; flashlight/visual cues carry the dive. [8] | **Air as a return trip, not a countdown.** Make the dive's air/pressure a soft leash to the surface/support vessel with a visible turn-around point and an easy, non-punishing ascent; the real cost is time/opportunity (what you leave behind, fleet relay windows), not death. Add a turnaround line per dive: the richest haul is before it; crossing is optional but the fleet may lose a clue relay before someone else does. Guardrail: solo/asymmetric play needs a privacy option and a no-pressure "drift" mode. [8] |
| **Depth** [9] | Dark aquatic world; murky green/blue; diver view murky blue/survival-horror; shark view clear, bright, high-contrast with red accents. The visual difference is the point: each team's senses are sharper in its own perspective. Asymmetry: divers first-person (reduced perception) vs sharks third-person; sharks have sonar/pseudo-sonar showing divers across the map; divers have sonar beacons/buoys, tagging bullets, flares, sensor/metal detector; sharks detect divers' sonic pings, especially when moving fast. [9] | Asymmetrical multiplayer: divers scavenge treasure, use stealth/flares/sonar/mines; the shark stalks, waits, lunges; shark evolutions; switching sides changes the game. Tension is paranoia/ambush, not survival-air: the hunt/loot cycle and ambush windows. Sound is a primary sense; heartbeat accelerates near a shark; gunshots/sonar give away position; the extra Z axis changes tactics (sneak from below, clear areas differently). [9] | Heartbeat as proximity/fear meter; sonar pings; breathing; shark swim; gunshots; excellent sound design; headphones matter; audio is the best UI. [9] | **Sensory asymmetry as the co-op language.** Give each fleet role/vehicle a different perceptual model. The diver sees light/readable clues but is deaf to distant sound; the sonar/comms role sees pings/heat but not detail; the captain sees the fleet overlay. The 2D/social layer is a shared-senses board: the same event renders differently per role (diver sees a light pool; sonar tech sees a ping arc; captain sees a pressure/temperature plume). The team must merge them. For vault quests, one player can see the clue while another hears the vault's resonance. This is an original riff, not a copy. [9] |

---

## 3. Three TwoWords riffs

**Overall pitch:** TwoWords underwater is a real city remembered through water — you descend in light bands, read the drowned streets by silhouette, and leave with two words and coordinates. Calm by default; loud only when something is hunting.

### Riff 1 — Depth chapters, one living light *(Subnautica)*

- **Pitch:** Split the dive into descending light bands — harbor/shallow, street-canyon/mid, foundation-vault/deep — each with its own water color, fog density and audio band, so the city reads as a descent rather than a blue room.
- **Take from Subnautica:** depth as the organizing principle. Tactic: per-channel Beer–Lambert grading (red dies first, cyan survives) keyed to depth; bioluminescence as intermittent discovered traces, not ambient decoration; a cool dive-computer HUD with selective visibility so darkness withholds information instead of clearing it; one warm amber reserved for oxygen/raid/urgent only. [1][2]
- **Not copy:** the survival treadmill — oxygen as a fail timer, inventory/cycling, taming — and the habit of equating deep with threat. Curiosity must never be punished.
- **Owns:** the bands are real geography, not biomes — docks and harbor shallow, street canyons mid, foundations and vaults deep — so the metaphor is the map. Amber already exists in TwoWords (`#F4C95D`), so the HUD stays one language instead of gaining a new one.
- **First build:** one 200 m street segment with three fog/lighting states, one bioluminescent cluster, one amber alert, validated in Unity URP and the web three.js view. Compute fog in camera space with the floating origin, or ocean color will snap on origin re-anchor. Budget roughly 1–2 ms for fog plus a grade at 1080p on a mid-range GPU; raymarched volumetrics stay out of v1.

### Riff 2 — Silhouette first, label second *(ABZÛ)*

- **Pitch:** The city is read by outline before text — distant landmarks resolve as readable shapes, and the two-word hint only appears once you are inside that shape's silhouette range.
- **Take from ABZU:** the GDC art talk describes simple linear fog with tunable fall-off curves, a transition distance where fog goes fully opaque, and a silhouette range before it where lights are dimmed so silhouettes still read past the fog; portal cards and light-ray cards direct the eye and fake visibility; ~11,000 fish via static-mesh instancing and material motion with iconic low-contrast silhouettes; camera never rolls and never goes upside down even with full pitch, and motion is continuous with no one-frame pops. [3][4][11] Tactic: per-volume fog curves (docks, canyon, vault), rim/ambient dimming on silhouette edges, instanced low-detail silhouettes at distance, marker cards only at decision points, free pitch with locked roll and damped camera.
- **Not copy:** the first-person diver ballet, the storybook no-threat premise, and the assumption that clarity means more geometry. ABZU's legibility comes from restraint, not density.
- **Owns:** it turns the 4 nameplates and 12 tokens from sprites into a legibility system — a shape is recognized before its label resolves, which is the game's actual verb: read a place, then read its two words. It also keeps the 80-building/60-item parity scene readable instead of a texture wall.
- **First build:** a tuning scene with one block at three lighting/fog states (bright, silhouette, dark) plus a 90-degree flip test, using 500–1,000 instanced silhouettes and no skeletal rigs. Instancing is cheap; the real risk is over-dim fog, so instrument time-to-read-a-landmark as a playtest metric. In the web view, reuse the same fog/lighting constants and skip volumetric shadows.

### Riff 3 — Hub, dive, log: consequence-free by default *(Endless Ocean)*

- **Pitch:** The hub is the player's real home base, a dive is one submerged block, and the dive writes a two-word entry plus geo-locked coordinates into a log that feeds word mutations and co-op bridges.
- **Take from Endless Ocean:** hub-and-dive rhythm with a crew advisor, a log as downtime, no fail-state treadmill, camera/bait pointer interaction, and co-op diving with communication. Tactic: a calm audio bed that ducks for scan pings; a bait/pointer that aims at a token or building to request its two-word hint; a log card in the existing parchment UI; a shared log at the midpoint venue for co-op. [8]
- **Not copy:** fixed dive durations, the aquarium/photography trinity, and the total absence of stakes — TwoWords needs raid and danger states, just not as the default.
- **Owns:** the log is the bridge between the 2D social/word layer and the 3D GPS layer — an exploration act produces the semantic data the activity engine already consumes (two words plus coordinates), and the co-op midpoint becomes a shared dive instead of an abstract match.
- **First build:** hub, log card and bait pointer in 2D UI before any 3D, to test whether recording a two-word entry is satisfying; then one block with a second diver. Keep it additive and event-driven off GameManager, with no changes to SaveSystem; entries are geo-locked at creation and re-projected on origin shift.

Silt shows the opposite extreme: a monochrome ink world and camera-scale dread, the photographic negative of ABZU's color [10]. Use it for hero blocks/key plates and scale beats, not the whole city.

### Cross-checks, not riffs

- **Silt** [10]: a monochrome ink world with one reserved accent and camera-scale dread — the view tightening into tunnels and pulling back until the diver is a fleck beside something vast. Use it for hero blocks/key plates and scale beats, not the whole city; it is the photographic negative of ABZU's color, so it should not be the default underwater look.
- **Barotrauma** [7]: role/crisis thinking for the raid layer (navigator/sonar, engineer/power, mechanic/hull, scout), not a full submarine sim.
- **Depth** [9]: darkness and asymmetric stealth for raid states; the sensory asymmetry is a raid-state tool, not the exploration baseline.

### Style guardrails

- **Readability:** a landmark must be identifiable by silhouette at the fog cutoff; if it needs a label to be found, the layout failed, not the HUD.
- **No visual noise:** at most three luminous layers at once (ambient bioluminescence, scan/UI, alert); cap marine snow; do not caustify every surface.
- **One warm accent:** sodium amber only for oxygen/raid/urgent; rewards and progress stay parchment/emerald.
- **Consequence-free baseline:** ordinary exploration has no death or oxygen fail; tension is opt-in or raid-only.
- **Tension concentrated in danger/raid:** distortion, grain, chromatic aberration and heartbeat appear only then, so they read as a signal.
- **Camera:** never rolls, never flips, no one-frame pops; smooth damping throughout.
- **Geo-lock and budget:** every new prop, island, dock and POI via `GeoLocationAnchor` from lat/lon and re-projected on origin shift; one grade pass, cheap fog, instanced crowds, no raymarched volumetrics in v1, and shared palette/fog constants across Unity and web.

**One-line pitch:** *TwoWords is a fleet that explores a drowned city as a single pressurized hull — reading it with sonar, light, and sound, then deciding what to salvage, repair, or raid before the pressure turns the city against you.*

---

## 4. Minimal visual/interaction pass (web Three.js + Unity)

The shader references [5][6] supply the depth/light/color techniques below; the rest of this section is a synthesis of their published approaches. The existing stack already has much of the atmosphere: depth-band fog (`submergedWorld.ts:360-396`), additive procedural caustics on the seabed (`:825-897`), ACES + bloom (`gameEngine.ts:164-165, 252-256`), and a depth low-pass (`audioSfx.ts:108-112`). The gaps are one full-screen grade pass, a particle atmosphere, wiring the existing `DiveGauge` to HUD/audio, and a master audio bus (current SFX bypass the filter).

| Technique | Three.js (web) | Unity | Cost / risk | Starting recipe |
|---|---|---|---|---|
| **Exponential/depth fog (Beer–Lambert)** | `FogExp2` already driven by `DEPTH_BANDS`; keep single-color fog, add per-channel absorption only if a depth pass is affordable. | URP Exponential Fog via Volume/script; HDRP fog volume; per-channel absorption in a custom full-screen pass using `_CameraDepthTexture`. | Low (built-in, a few ALU/px). Risk: too dense erases the 80-building city. Existing 0.006 @ −60 m, 0.016 @ −120 m ≈ 15% visibility at 120 m — good. | Keep densities; stylized per-channel k ≈ (0.045, 0.018, 0.008)/m if adding (at 20 m: red 0.41, green 0.70, blue 0.85). |
| **Volumetric light shafts / god rays** | Screen-space radial blur from projected sun (8–12 taps, quarter-res, decay 0.95, threshold ~1) + 2–3 large additive shaft cones; raymarched 24–48-step volume only on high tier (28-step reference builds). | Same radial-blur full-screen pass or cones. URP has no built-in volumetrics; HDRP water/volumes can do real shafts but are heavy — and HDRP is on a deprecation path (supported through Unity 7 LTS). | Low–Med screen-space; High raymarch. Risk: radial blur breaks when the sun is off-screen or camera rolls. Use cones as the reliable layer. | Quarter-res, 10 taps, weight 0.15–0.35, only when blend > 0.3 and sun visible; mobile off. |
| **Caustics** | Existing additive floor plane at `SEABED_Y + 0.06` (`:825-897`): 5-iteration field, 2400 m, 64×64, scale 0.045, speed 0.16. Extract `causticField` and inject into 2–3 hero materials (roofs/street) via `onBeforeCompile`. Screen-space caustics are costlier and tile-prone. | Same procedural texture/Shader Graph on floors/ceilings; URP decals/light leak; HDRP water caustics if pipeline allows; full-screen mask usually artificial. | Low on floor; Med if per-pixel on all 80 buildings. Risk: floor/roofs animating at different rates reads as double shimmer. | Floor as-is; roofs additive 0.05–0.2, same 0.1–0.2 Hz, scale 0.03–0.06. |
| **Color grading / bloom / vignette / CA / grain** | Existing ACES 1.15 + UnrealBloom 0.15/0.2/0.92. Add one `ShaderPass` before `OutputPass`: mix to deep teal, desat 20–35%, lift, vignette 0.2–0.3, CA 0.15–0.3 px, grain 0.015–0.03; drop bloom threshold to ~0.8 underwater. | URP Volume (ACES, color adjustments, vignette, film grain) + custom CA; HDRP exposure/tonemapping. | Low (one full-screen pass). Risk: CA/grain shimmer on mobile; bloom haze. | Strength = `uUnderwaterBlend`; CA/grain 0 at surface; keep ACES; grain ideally after tonemap, otherwise accept pre-tonemap. |
| **Marine snow** | `Points` 3k–8k, 150–250 m camera-centered volume, size 0.03–0.12, opacity 0.15–0.35, drift 0.05–0.15 m/s, all shader-driven with camera-pos uniform (no CPU updates), `depthWrite:false`. | ParticleSystem 2k–5k or GPU instanced quads, soft particle shader, camera-centered. | Low (1–2 draw calls, tiny fill). Risk: too much reads as noise; distinguish from bubbles by size/motion. | 4k at 1080p, opacity 0.2, fall 0.05 m/s, wrap around camera. |
| **Bubbles / vent plumes** | 200–600 camera-facing sprites/points, rise 0.3–0.8 m/s, sine wobble, expand then pop at surface; spawn at vents and on ascent boost, reusing vent triggers. | ParticleSystem with bubble material, vent emission, 500–1000 active max. | Low–Med. Risk: sprite sorting/fog and "snow-like" look; keep bubbles brighter/faster. | 300, 0.5 m/s, radius 0.02–0.08, life 2–4 s, burst on ascent. |
| **Camera FOV / buoyancy / drift / waterline** | `updateCamera` has 60/70 FOV and 0.12 lerp; chase height is 4.5 m submerged. Add 66° deep FOV, 78° for ~1.2 s on vent boost, sway/bob, vertical drag/overshoot. Waterline blend is currently `(0.2 − camY)/3.2` (~3 m) — widen to 8–12 m cinematically but keep response <0.5 s; skip in AR/map. | Reuse existing 6DOF/underwater-transition scripts; buoyancy spring/damper, current force, turn roll; mirror `depthConstants.ts` (0/−60/−120). | Low CPU/GPU. Risk: motion sickness — cap FOV delta and sway (<0.3 m), add comfort toggle. | 60→66 over 2 s; +78 for 1.2 s on ascent; bob 0.15 m/1.5 Hz; sway 0.1–0.2 m; `v *= exp(-1.5 dt)`; 10 m waterline ramp. |
| **Audio: low-pass, bed, sonar, heartbeat** | `setDepth` only filters the ambient sine; `playCannon`/`playLoot` connect straight to destination. Add a master low-pass/gain before `destination` and route all SFX through it. Add looped filtered-noise bed (gain by depth), sonar ping with `ConvolverNode` reverb, persistent heartbeat oscillators. | AudioMixer group + `AudioLowPassFilter` cutoff scripted by depth; snapshots for surface/deep; convolution reverb for sonar; loop noise source; heartbeat AudioSource. | Low CPU. Risk: per-trigger nodes for bed/heartbeat; keep them persistent. | Cutoff 16k→240 over 0.25 s (existing), bed −28 dB with 300–800 Hz low-pass, ping 2.5 kHz/80 ms + 2.5 s reverb every 6–10 s below −40 m, heartbeat 50–70 Hz thumps 1/s → 2.5/s as air < 0.35, ascent whoosh bandpass 200→2 kHz. |
| **Oxygen / depth UI feedback** | `DiveGauge` (`:26-70`) computes pressure (1+depth/10), airRatio (1−depth/120), boost — but nothing subscribes yet. Bind to `animeHud` bar: width = airRatio, color teal→red below 0.3, pulse; show pressure/depth/boost; update ≤10 Hz. | TMP/Image bar with same math from depth; 10 Hz update; haptics optional. | Low. Risk: DOM layout thrash if per-frame; use width/transform only. | Bar color lerp #38bdf8→#f87171, pulse 1+0.03 sin when low, pressure 1–13 atm, boost icon during vent ascent. |

**Where it plugs in:**
- `submergedWorld.ts`: `DEPTH_BANDS`/`DepthAtmosphere` is the fog source; extract the duplicated `causticField` string so floor and hero materials share it; add a small `underwaterAtmosphere.ts` for snow/bubbles (camera-centered shader, no per-frame CPU particle work).
- `playerController.ts`: `DiveGauge` updates every frame at `:351` but has no HUD/audio subscriber; `updateCamera` (`:407-430`) is where deep FOV/boost/sway go. It uses lerp + `lookAt`, so add camera offset before `lookAt`, not after.
- `audioSfx.ts`: `setDepth` (`:108-112`) only touches the ambient oscillator. Create a master filter/gain chain and route the ambient and every `play*` call through it, otherwise depth muffling stays ambient-only.
- `animeHud.ts`: DOM HUD already uses `backdrop-filter: blur`; prefer simple bars/text and 5–10 Hz updates over more blur on mobile.
- `gameEngine.ts`: composer is `RenderPass → UnrealBloomPass → OutputPass` (`:252-256`); insert the grade pass before `OutputPass`. AR mode already disables underwater effects (`isCameraAr`) — keep that guard. No `postprocessing` package is installed, so use three's `ShaderPass` or add it deliberately.
- Unity: mirror `depthConstants.ts` in C# and reuse the existing submerged parity/6DOF/transition scripts. URP needs a Full Screen Pass Renderer Feature with `_CameraDepthTexture`; HDRP's water system has underwater rendering/caustics/volumetrics built in, but given its deprecation path, URP + custom pass is the safer parity route.

**Recommended minimal pass** (one extra full-screen pass + two particle systems + one audio bus):
1. `UnderwaterGrade` ShaderPass: `uUnderwaterBlend`, `uDepth`, `uTime` — desaturate 25–35%, mix toward `#06283a`, lift blacks slightly, vignette 0.25, CA 0.2 px, grain 0.02. Strength scaled by blend so the surface game is untouched.
2. Marine snow 4k points + vent bubbles ~300, both shader-driven and camera-centered; two draw calls total.
3. Master low-pass bus + filtered-noise bed + sonar ping/heartbeat; route all existing SFX through it.
4. Extend caustics to 2–3 hero surfaces (roofs/street), leave all 80 buildings clean.
5. Wire `DiveGauge` to the HUD and heartbeat at 5–10 Hz.

Use shafts as wayfinding toward the surface/vent, sonar pings as the vault-discovery cue, and bubble trails as movement feedback — that is the original TwoWords identity rather than generic underwater paste. Quality tiers: low = grade without CA/grain, 2k snow, no bubbles; medium = minimal pass; high = + shaft cones; desktop ultra = + half-res radial god rays. Skip raymarched volumetrics with shadow sampling, SSR/refraction, per-building caustics, and per-frame DOM/particle updates on web. Unity can afford a half-res volumetric shaft, but keep the same mobile tier.

**QA:** measure with `renderer.info`/Frame Debugger; target +≤1.5 ms for the full-screen pass at 1080p on mid-range GPU; test at −120 m with the full city, plus surface, dash, and AR. If building edges wash out, raise fog readability before adding effects.

---

## 5. First vertical slice (22–28 minutes)

**Baseline:** web `src/engine/submergedWorld.ts` renders 80 OSM buildings, 4 islands, 60 items, with 0/−60/−120 m depth bands, caustics, and `sampleDepthAtmosphere()`; `verticalClueQuests.ts` has 12 clue→vault quests and a v2 collection log. `idlePirateEngine.claimVerticalQuest()` currently marks a building salvaged on click with no proximity/depth/phrase check. Unity `UnitySubmergedWorldParity` mirrors all of it and rebuilds on origin shift; `Submerged6DOFMode` has full 6DOF but no oxygen/pressure/camera-roll safety; `UnderwaterVisualTransition` only lerps global fog/ambient. Worktree is dirty (`submergedWorld.ts`, untracked `midWaterLife.ts`, Unity `.meta` churn), so slice work needs a clean branch and no meta churn.

**Player fantasy:** you are a two-word diver-cartographer, not a submarine commander. Your chosen word pair is your sonar signature and log cipher; the flooded city is an archive you read by sound, silhouette, and memory. Tension comes from depth and a raid, not constant pressure.

**Core loop (5 steps):**
1. **Pair and plan at the surface dock.** Keep/choose `word_a`/`word_b`; reuse `/api/activities/local` to rank 3 routes by semantic fit + distance. Output: 3 ping targets, 1 vault clue, 1 safe return.
2. **Descend and listen.** Neutral-buoyancy 6DOF. Ping reveals geometry/street grid/life; scan a target to write a two-word log entry. Output: partial sonar map + 2–3 entries.
3. **Read and act.** Combine entries into a vault phrase; reach the shaft/vent; use role actions if co-op. Output: reward, collection update, next clue.
4. **Return with cost.** Ascend with air/stress; surface and sync. Output: results, unlock next route.
5. **Escalate.** Repeat one tier deeper or run a 2-player raid; recover the "second word" and unlock the next slice.

**15–30 minute vertical slice (aim 22–28 min; a 15-min cut skips Act 2 detail and uses 2 vaults):**

| Act | Time | Depth | Content | Teach | Danger / exit |
|---|---|---|---|---|---|
| 1 Shallow safe dive | 0–5 min | 0 to −25 m | One island/dock, 3 marker buoys, kelp/ruin scan, no threat | Ping/scan/log, buoyancy | None; exit by surfacing |
| 2 City approach | 5–11 min | −25 to −60 m | Street-grid edge, 80-building district below, −60 shelf, marine-life school, first shallow vault/clue | Sonar map, reading depth | None; exit via mid-level shaft |
| 3 Deep raid | 11–21 min | −60 to −115 m | −120 seabed vaults, low air/stress, one 2–3 min raid (collapse or predator pack), 2 vaults/relics | Pressure clock, role coordination, retreat | One soft fail to last station; keep log/scans |
| 4 Surface return | 21–28 min | −115 to 0 | Ascent rate, sonar trace back, log sync, results, unlock deeper route/2P raid | Ascent discipline | Low-air assist; no death |

**Sonar/scan/log and clue-to-vault connection:** three verbs, not one scan button.
- **Ping** (sonar): 60 m radius, 12 s fade, 2.5 s cooldown, 1 sonar energy. Reveals silhouettes, street grid, life, hazards — not the vault door. In raid, a ping adds "noticed" pressure.
- **Scan**: 4 m range, 1.5 s hold, tags a building/interactable and writes a log entry with depth, lat/lon, building id, and a two-word phrase slot.
- **Log**: new `diveLog_v1` entries (timestamp, position, scan id, word pair, phrase). Three entries yield a deterministic vault phrase. Keep collection v2 separate.
- **Connection:** `buildQuestBeacons()` already emits lat/lon/depth and feeds `GameEngine.spawnBeacon()` radar/2D pins. Sonar reveals the beacon blip; scan resolves the exact building; log confirms the phrase. Add `claimVerticalQuestVerified(clueId, {scanId, phrase, lat, lon, depth})`: require ≤8 m to the building, −120 ±2 m, and matching phrase. Keep the old click method for idle/offline or deprecate it behind a flag; do not renumber the 12 quests. Client-side gate is UX; move validation server-side if anti-cheat is needed later.

**Fleet roles (lightweight, not Barotrauma):** max 4, 2-player minimum, solo uses crew bots/toggles; use existing `/ws/fleet` and one shared session; no flooding/hull-sim cascade.

| Role | Action | What it changes | Failure cost |
|---|---|---|---|
| Navigator / Sonar | Ping, tag route, share map | Team ping range/cooldown, beacon visibility | Mis-tag sends team wrong way; retry |
| Engineer / Air-Power | Manage scrubber/surface line, transfer air | Air rate or +20 s; keeps sonar powered | Team drains faster if ignored |
| Mechanic / Hull | Repair hull, clear debris, seal breach | Opens route; reduces stress/collision damage | Blocked route until repaired, not permanent |
| Recordkeeper / Archivist | Scan, write log, resolve phrase | Vault access and reward multiplier | Vault stays locked until scanned |

Each role has one lever and one objective; no separate mini-games.

**Danger and pacing rules:**
- **Oxygen:** 120 s surface; multipliers 1.0× (0–30 m), 1.6× (30–70), 2.2× (70–110), 3.0× (<110). 20% reserve; auto-ascent assist below 25%. No death in the slice — soft fail returns to the last surface station, keeps log/scans, allows retry.
- **Pressure:** hull stress 0–100; +5/s below −100, −10/s per 10 m ascent; collisions/raid add. 100% forces ascent with a warning, not damage. Damage only from collision/raid.
- **Ramp only when:** player commits past −60, air <40%, stress >60, or raid active. One stressor at a time; 30 s calm after each danger beat; never stack low air + raid + total darkness.
- **Consequence-free:** 0–40 m always safe. Deep exploration is optional; failing a vault leaves it salvageable. Sonar risk is the choice: free-ish in safe water, costly/attention-grabbing in raid.
- Audio low-pass/heartbeat and distortion ramp with air/stress; reserve distortion for danger, not constant filter.

**Performance/visual budget:**

| Target | Web (Three.js/Vite) | Unity (URP) |
|---|---|---|
| FPS | 60 @1600×900 (M1/M2, RTX 3050); 30 floor @720p integrated | 60 @1080p (GTX 1660/RTX 3050); 30 floor @720p integrated |
| Cost | <120 draw calls, <700k tris | <150 draw calls, <1M tris, ≤32 shadow casters, ≤2 additional lights |
| Water/fog | Exponential-squared fog; no raymarched volumetrics; radial god rays at 1/4 res or fake shaft cards; projected caustics; separate transparent water pass; no refraction/reflection | Same palette/depth curve; URP Forward, no volumetric fog; fog + fake shafts; caustics shader; one post chain |
| Particles/effects | Marine snow 2k–5k points, bubbles ≤500; bloom 1/2 res; DOF off except low-air; grain/vignette optional; pixel ratio cap 1.5 | MSAA 2×/4×; bloom 1/2; DOF off/low; particles ≤3k; overdraw ≤2×; instancing for fish/tokens |
| LOD/fallback | 80/220/600 m LOD; Low = fog-only, no rays/DOF, 500 particles, 720p | Same; Low quality auto-step if <40 fps for 3 s |

Validate both renderers with shared depth constants and palette. If the Windows build stalls, use headless compile + smoke test, then lane-owned build; do not run concurrent Unity instances.

**Files/systems to touch:**
- **Web:** extend `src/engine/depthConstants.ts` (zones, air/pressure, ping); add `src/engine/underwaterSlice.ts` as the sonar/scan/log controller rather than bloating `submergedWorld.ts`; add scan/ping hooks in `submergedWorld.ts`; add scan/log/passphrase metadata to `verticalClueQuests.ts`; additive `claimVerticalQuestVerified`, `logScan`, `getDiveLog` in `idlePirateEngine.ts`; new `src/ui/diveLogHud.ts`, register interactables in `arInteractionManager.ts`, adjust `playerController.ts` only for dive/camera safety or add a separate `DiveController`; optional `storyline.ts` flavor. Use `server/pirateServer.js` only for shared session state, preferably not at all.
- **Unity:** new `Assets/Scripts/Underwater/` — `UnderwaterSliceController.cs`, `SonarPing.cs`, `ScanTarget.cs`, `DiveLogEntry.cs`, `DiveOxygenPressure.cs`, `UnderwaterCameraRig.cs`, `FleetRoleCrew.cs`. Extend `UnderwaterVisualTransition.cs` (not protected) for zone fog/light/audio. Minimal changes to `Submerged6DOFMode.cs` for camera-roll guard/dive plan; keep physics in new components. Add `Assets/Editor/UnderwaterSliceSmokeTest.cs` and a new `UnderwaterSliceCaustics.shader`. Use `GeoLocationAnchor`/`GeoCoordinateUtils`/`UnitySubmergedWorldParity`/`SubmergedCityFetcher`; add an `OriginShiftReProjector` only if rebuild cost is measurable. Regenerate `Generated/SubmergedBuildingTable.g.cs`; never hand-edit it.
- **Do not touch:** `Assets/Core/Managers/GameManager.cs`, `Assets/Scripts/ViewModeManager.cs`, `Assets/Scripts/BackendNetworkManager.cs`, `Assets/Systems/Save/SaveSystem.cs` (protected — consume events/API, don't rewrite); generated tables; `Packages/`; unrelated `.meta` churn; idle economy/2D timers. New components subscribe to `GameManager` events; keep 2D/3D decoupled. Every new POI/scan target uses lat/lon + `GeoCoordinateUtils`, never raw GPS meshes or hardcoded unanchored `Vector3`; re-project on origin shift.

**Acceptance checks:**
- **Loop:** 22–28 min script completes surface→−120→surface with 3 vaults/2 relics, 1 log phrase, ping/scan, one role action; save/load and offline pass; 2P co-op pass; no soft-lock.
- **Camera:** scripted 90°/180°/360° rolls and loops; camera roll 0, no upside-down view, no FOV pop, predictive yaw holds during loops, orientation HUD, waterline crossfade with no one-frame pop.
- **Readability:** key targets identifiable at 60/100/150 m; silhouette range works; sonar uses color + shape/pattern, not red/green alone; text legible.
- **Performance:** 5 min soak at −120; web/Unity FPS, draw calls, tris, frame time, memory measured; Low fallback hits 30 fps floor; no leak.
- **Build/smoke:** `node scripts/check-submerged-parity.cjs` PARITY OK; `npm run check`; `npm test` full suite; `pytest -q` 13; Unity batchmode compile 0 errors/0 warnings; `SubmergedParitySmokeTest.Run` PASS (80 buildings/roofs, 4 islands, 4 docks/nameplates, 12 tokens, 60 items); new smoke asserts ping radius/cooldown, air/stress curves, camera roll 0, out-of-range/phrase denial, origin-shift re-projection.
- **Geo/regression:** origin shift at 50/200 m re-projects all 80 buildings + 4 islands within tolerance; no raw GPS meshes; idle vault claim and collection v2 migration still work; no duplicate rewards; 2D/3D timers unchanged.

---

## 6. Build/verification status

- Unity headless submerged parity smoke: **PASS** — 80 buildings/roofs, 4 islands, 4 docks, 4 nameplates, 12 tokens, 60 items; heights 12.00–103.70; footprints 4×18 m / 76×12 m.
- Windows player build: two full attempts failed with Unity out-of-memory during shader-variant preparation. First PID 22155 at 900M / ~36238M prepared. Second PID 24445 (`Logs/player_build_hermes4.log` / `.stdout`) aborted with `Aborting batchmode due to fatal error: Could not allocate memory` and `Trying to allocate: 68719476736B` (64 GiB) with `MemoryLabel: Shader`, then `BUILD_EXIT:21`. No `Build/Windows` output. The empty `m_RenderPipelineGlobalSettingsMap` did not change the variant space (`Universal Forward` fp still 1.410M); the stripper did not visibly engage. The build is blocked; do not keep retrying full builds. Next: force Built-in/strip URP variants or build a minimal scene, and log `GraphicsSettings.currentRenderPipeline`/stripper invocation. Backup: `/c/Users/x/AppData/Local/hermes/cache/scratch/GraphicsSettings.asset.bak`.
- Worktree is dirty: modified `src/engine/submergedWorld.ts`, untracked `src/engine/midWaterLife.ts`, `SOUL.md`, the two new brief docs, Unity `.meta` churn (`link.xml.meta`, XR settings). The slice plan needs a clean branch and no meta churn; restore/commit unrelated Unity side effects before implementation.
- A clean compile/smoke pass proves compilation and paths, not that the look is right. The visual acceptance check needs a rendered frame/playtest (time-to-read-a-landmark, silhouette range, waterline crossfade) before calling the art direction validated.

---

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
[10] https://www.killscreen.com/silts-monochrome-abyss-reached-the-apple-design-finals/ — SILT monochrome abyss / camera-scale dread
[11] https://gameindustrylibrary.com/documents/creating-the-art-of-abzu — Creating the Art of ABZU (GDC 2017)

This file is a design synthesis, not a copy of any game's assets or code.