# CONSCIENCE.md — TwoWords Binding Guardrails

## Core Vision & Player Promise
- **Feel**: A 90s retro anime sea-faring pirate MMORPG and GPS-anchored real-world exploration game where players sail across a cel-shaded ocean over a flooded real-world city, complete semantic Two-Word quests, disembark onto 3D islands, and form Co-op Bridges with nearby players.
- **Visual Direction**: 90s Retro Anime Pirate + Parchment RPG + Hokusai Ukiyo-e (`#1d4ed8`, `#dc2626`, `#6b21a8`, `#10b981`, `#f5e6c8`, `#0f172a`) using `public/assets/` art instead of generic inline SVG placeholders.

## Non-Negotiable Guardrails
Agents must NEVER:
- Overwrite, stub out, or delete any file in `.agent/rules/protect-core-features.md` or `CLAUDE.md`.
- Edit files inside `C:\Users\x\.gemini\antigravity\scratch\twowords`.
- Add online runtime API calls to `activity_engine/` (must stay 100% offline-first).
- Add third-party tracking SDKs, alter Stripe 503 guards, or break offline `localSave.ts`.
- Mark any task done without passing `npm run check` / `pytest -v` and verifying `git diff`.
