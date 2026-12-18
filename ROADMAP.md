# Autonomous Game Dev Roadmap

## Next Up (Pick highest priority unchecked item)
- [ ] Enable Tailscale Funnel one-time admin toggle for public HTTPS access (`Start-PermanentTunnel.ps1`)
- [ ] Expand Unity 3D AR parity with Web 3D Anime Island & Submerged City layers

## Completed
- [x] Fix crystal-clear see-through anime water (`uOpacity` uniform) & opaque illuminated submerged city (`submergedWorld.ts`)
- [x] Add direct HUD view-mode toggle buttons (`3D Chase`, `Sea Chart`, `First Person`, `2D Map`, `Street View`, `AR View`) + `Disembark (G)` button in `animeHud.ts`
- [x] Add 4 named 3D Islands with docks/nameplates, 28+ tokens/items, and Island Exploration Game View (`locationScreenModal.ts`)
- [x] Add live Island/Store/Token pins to 2D Map layer (`viewModeLayers.ts`) and permanent tunnel script (`Start-PermanentTunnel.ps1`)
- [x] Add Anime Cel-Shaded Rim Lighting & Wind Trail Particles
- [x] Add Accessibility & Reduced-Motion Mode Toggle (prefers-reduced-motion & HUD contrast)
- [x] Add Keyboard Controls Legend Overlay (`H` key) for quick discovery
- [x] Add Persistent Local Save/Load for Upgrades & Doubloons (Offline-First)
- [x] Add Live Minimap Radar Overlay for Nearby Peers, Beacons & Harbors
- [x] Add Dynamic Weather & Day/Night Ocean Lighting Cycle
- [x] Add Voice/Audio SFX & Sea Shanty Ambient Toggle
- [x] Add Ship Upgrades & Cosmetic Skins Shop (Spend Doubloons)
- [x] Add Daily Bounty Quests & Fleet Co-op Raid Bosses
- [x] Add Live Player Profile Popovers & Direct Whisper/Duel Challenges
- [x] Add Guild/Faction Wars & Territory Capture progress on the 3D map
- [x] Add Crew/Party invites & shared treasure beacons on the 3D map
- [x] Add Social Networking: Live Fleet Chat, Quick Emotes/Flares, and Leaderboard panel
- [x] Audit `index.html` / core game loop for performance bottlenecks and memory leaks
- [x] Refine combat feel: implement hit-stop frames, input buffering, and stepped animation timing
- [x] Modularize rendering and state-machine logic into clean, reusable files
- [x] Improve UI responsiveness, HUD feedback, and visual polish
- [x] Add automated sanity checks / console error verification
- [x] Initial project setup and CLAUDE.md rules