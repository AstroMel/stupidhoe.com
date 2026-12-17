# Handoff log (newest first)

Append an entry every time an agent (Claude, Gemini, human) stops. Format: **who · when · branch** → changed / unverified / next / questions.

---

## 2026-12-17 · Claude · `claude/epic-goodall-63cqdq` — initial rebuild
**Changed**
- Wiped the previous Miami "Pearl Pony / South Beach 1990" game (still in git history: commit `0983ff6`).
- New game: three-act 3D first-person browser game (Acts I-III), design tokens, UI, synthesized audio, content in `content/script.js`.
- Docs: `AGENTS.md` (shared rules), `docs/DESIGN.md`, `docs/BRAND_VOICE.md`, this log. Guardrail script: `tools/check.mjs`.

**Verified**: scripted headless-Chromium playthrough Act I → II → III → end screen; no console errors. (Software renderer ≈ 4 fps, so animation timing was not judged.)

**Unverified**: real-GPU framerate; mobile touch controls; audio (can't be heard in headless); Google Fonts rendering (sandbox has no font access, fallbacks were shown).

**Next (suggested split)**
- *Gemini:* art pass (banner/glyph textures on canvas, stone/cabinet surface detail), reference moodboard for Act I, audio design brief (music is absent by design in Act III), full-repo review against `docs/BRAND_VOICE.md`.
- *Claude:* photosensitivity setting (reduce lightning/flash), subtitles toggle & rebinding, pause menu, enemy variety, performance pass on a real GPU, Act II "men" micro-animation.
- *Human:* sensitivity review of Acts II-III by a Holocaust-education or museum-studies reader **before any public release**; decide credits + AI-disclosure line; decide licensing plans (Ruffino chapter is CC BY-NC-ND).

**Open questions for the owner**
1. Keep working title "ALIBI"? 2. Keep protagonist "Agent Vance"? 3. Is this commercial, educational or free? 4. Who gets credited, and how should AI help be worded?
