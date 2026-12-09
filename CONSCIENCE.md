# CONSCIENCE.md
> Authoritative guidance for any agent working in this repository.
> Read this file before planning or making changes. Treat every section as binding.

## Core Vision & Player/User Promise
- **What this product is trying to feel like**: [1–3 sentences. Example: "A calm, high-trust daily intention game that feels like a private ritual rather than a noisy social app. Interactions should feel intentional, lightweight, and slightly magical."]
- **Who it serves**: [Primary user and their core need. Example: "People who want a gentle GPS-based intention practice without gamification pressure, ads, or social comparison."]
- **Non-goals / what we are deliberately not building**: [Explicit list so agents don't drift. Example: "Not a social network, not a competitive leaderboard, not a productivity tracker."]

## Non-Negotiable Guardrails ("Conscience")
Agents must never:
- Alter authentication, authorization, billing, payments, or subscription logic without explicit human approval and a documented review.
- Change core game loop, progression model, or primary visual style without a written proposal and approval.
- Introduce breaking changes to public APIs, data schemas, or offline behavior without migration path and tests.
- Ship large, untested changes. Prefer small, reversible PRs that include tests or a clear verification note.
- Remove or weaken privacy, offline-first, or accessibility guarantees that already exist.
- Add third-party tracking, analytics SDKs, or external network calls that are not already present and approved.
- Overwrite or delete user data, configuration, or secrets.

When in doubt, open a draft PR or leave a proposal note instead of merging silently.

## Taste & Style Standards
### Preferred
- [Code style, architecture patterns, animation feel, naming conventions, accessibility rules, performance budgets, etc.]
- Example: "Prefer small, pure functions and clear data flow over clever abstractions. Animations should be short (≤300 ms), ease-out, and feel physical rather than bouncy."
- Example: "UI copy is concise, second-person, and never scolds the user."

### Actively reject
- [Patterns, libraries, visual styles, or coding habits to avoid.]
- Example: "No heavy state-management libraries for simple screens. No skeuomorphic or high-contrast 'gamer' aesthetics. No auto-playing sound or haptics that cannot be fully disabled."

## Self-Directed Idea Queue
Agents may pick up items from this list when there is no higher-priority human task. Always:
1. Create a short proposal or branch note first.
2. Keep the change small and tested.
3. Leave a clear trail (changelog entry, PR description, or commit message that references the queue item).

Current open items (edit freely):
- [ ] Polish: [specific small improvement]
- [ ] Bug hunt: [area or symptom]
- [ ] Refactor: [module or pattern that has become painful]
- [ ] Experiment: [low-risk idea worth trying]

---
Last updated: 2026-12-08
