# CONSCIENCE.md — TwoWords Binding Guardrails

## Core Vision & Player Promise
- **What this product feels like**: A 90s retro anime sea-faring pirate MMORPG and GPS-anchored real-world exploration game where players sail across a cel-shaded ocean over a submerged real-world city, complete semantic Two-Word quests, disembark onto 3D islands, and form Co-op Bridges with nearby players.
- **Who it serves**: Explorers, anime/JRPG fans, and mobile/desktop players seeking real-world discovery, co-op fleet adventures, and offline-first semantic quests.
- **Non-goals**: No third-party ad/tracking SDKs, no generic placeholder SVGs replacing `public/assets/` art, and no unanchored fake coordinates.

## Non-Negotiable Guardrails
Agents must NEVER:
- Overwrite, stub out, or delete any file listed in `.agent/rules/protect-core-features.md` / `CLAUDE.md`.
- Edit files inside `C:\Users\x\.gemini\antigravity\scratch\twowords` or any temp directory.
- Alter authentication, Stripe payment guards, offline-first `localSave.ts`, or privacy guarantees without explicit approval.
- Mark a task complete without running `npm run check` and showing exact file paths, line numbers, and `git diff`.
