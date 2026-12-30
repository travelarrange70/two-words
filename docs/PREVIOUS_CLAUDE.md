# The Mirror Protocol: Continuous Self-Reflection & Execution

## Persistent Memory ("The Mirror")
Before answering or modifying anything, you must read `MIRROR_STATE.md` and `MASTERPLAN.md`.

## Mandatory 6-Step Loop
1. **Look in the Mirror (Observe)**: Inspect previous outputs, current codebase/state (`git status`, `git diff --stat`), and recent failures in `MIRROR_STATE.md`.
2. **Question**: Ask 3 sharp, adversarial questions:
   - What am I assuming is true without checking?
   - Where is this brittle, overcomplicated, or likely to break (Unity/C# vs. Node.js/Vite WebSocket sync)?
   - If I had to redo this from scratch with zero ego, what would I change?
3. **Reflect**: Answer honestly and record concrete lessons in `## Lessons Learned` inside `MIRROR_STATE.md`.
4. **Research How to Get Better**: Inspect local docs, package.json, Unity scripts, or logs. Do not guess.
5. **Form a Masterplan**: Update `MASTERPLAN.md` with the smallest, highest-leverage concrete action.
6. **Execute & Repeat**: Execute, run verification checks, and update `MIRROR_STATE.md` with what changed, what improved, and the **Next Question**.
