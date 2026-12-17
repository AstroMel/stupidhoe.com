# Handoff log (newest first)

Append an entry every time an agent (Claude, Gemini, human) stops. Format: **who · when · branch** → changed / unverified / next / questions.

---

## 2026-12-17 · Claude · `claude/epic-goodall-63cqdq` — content review + devstream skillset
No Gemini branch existed when the owner asked for the review to happen now, so **Claude did the review task itself; Gemini has not contributed yet.**

**Changed**
- **Source check of `content/script.js`** against the Hayton PDF (page = PDF page + 247). All 10 cites (pp. 254–265) match the text, the one direct quote (p. 263) is 12 words, and the "unwinnable", "bullets pass through", "after 1942" and Nietzsche claims are all there. One overreach fixed: Drawer 3 said the *only* games that show the genocide are neo-Nazi; Hayton says a "tiny segment" (p. 262). Reworded.
- Renamed internal "purge" identifiers (`purged`, `setPurged`, `purgedN`) to `dusted` so the code matches the vocabulary rule.
- New skillset `devstream` (6 skills in `.claude/skills/`) from Consalvo & Phelps, "Game Development Live on Twitch" (2021, pp. 123–139): session plan, co-creation, FAQ/docs, learning in public, community safety. `.gitignore` now tracks `.claude/skills/`. Claim map: `docs/research/consalvo_phelps_2021_twitch.md`. `tools/check.mjs` checks skills (frontmatter, cites, quote length, banned terms). `AGENTS.md` has a Skills section.

**Verified**: `node tools/check.mjs` passes (6 skills). Scripted playthrough Act I → end screen passes with no errors. Note the script is timing-sensitive on a cold container: with a 9 s wait after the Act II card it fell one exhibit behind; with 18 s it passed. That is the test harness, not the game.

**Unverified**: the skills have not been used in a real stream; the moderation policy and the open/closed audience table are our design decisions, not the authors'. Skills do not configure any chat platform.

**Also done from `docs/GEMINI_KICKOFF.md` (by Claude)**: `docs/ART_NOTES.md`, `docs/AUDIO_BRIEF.md`, and a small art pass: grayscale flagstone floors in the hall and courtyard and a speckled linoleum floor in the archive (`js/world/surfaces.js`; they multiply token colors, so the palette is unchanged). Checked in headless screenshots; no console errors. **Still open for Gemini or a human**: wall and banner detail, ceiling and cabinet surfaces, any audio additions beyond the brief, and a real-GPU look (software renderer only so far).

**Open questions for the owner**
1. The Gate is named "Black Sun". That is also a real extremist symbol (Goodrick-Clarke, *Black Sun*, is on the reading list). The glyph is invented and the name is the trope being critiqued, but a sensitivity reviewer should decide whether the name stays.
2. Credits and AI disclosure: the title screen credits Hayton only. Nothing yet says AI helped, and Ruffino is not credited in-game. `AGENTS.md` rule 6 needs wording from the owner.
3. The Twitch chapter is CC BY-NC-ND: the skills paraphrase and cite, but confirm that is acceptable for a public repo.

---

## 2026-12-17 · Claude · `claude/epic-goodall-63cqdq` — initial rebuild
**Changed**
- Wiped the previous Miami "Pearl Pony / South Beach 1990" game (still in git history: commit `0983ff6`).
- New game: three-act 3D first-person browser game (Acts I-III), design tokens, UI, synthesized audio, content in `content/script.js`.
- Docs: `AGENTS.md` (shared rules), `docs/DESIGN.md`, `docs/BRAND_VOICE.md`, this log. Guardrail script: `tools/check.mjs`.

**Verified**: scripted headless-Chromium playthrough Act I → II → III → end screen; no console errors. (Software renderer ≈ 4 fps, so animation timing was not judged.)

**Figma brand kit**: https://www.figma.com/design/N2Wzn5bCefNHd7fY4eahov (file "ALIBI — Brand Kit"). Collections: `Primitives` (17 colors), `Skin Pulp`, `Skin Ledger` (bg/surface/fg/accent/accent-alt/line/radius, aliased to primitives), `Space` (xs..xl). 8 text styles (Pulp/*, Ledger/*). Page "Brand Kit": palettes, type specimens, HUD + plaque samples, rules. The Starter plan allows only 1 mode per collection, so the two skins are two collections instead of one two-mode collection; on a paid plan merge them into one `Skin` collection with Pulp/Ledger modes. **Not visually checked**: the Figma tool-call limit ran out before the final screenshot. Code syntax on variables is `var(--bg)` etc. and matches the CSS vars loaded from `design/tokens.json`.

**Unverified**: real-GPU framerate; mobile touch controls; audio (can't be heard in headless); Google Fonts rendering (sandbox has no font access, fallbacks were shown).

**Next (suggested split)**
- *Gemini:* art pass (banner/glyph textures on canvas, stone/cabinet surface detail), reference moodboard for Act I, audio design brief (music is absent by design in Act III), full-repo review against `docs/BRAND_VOICE.md`.
- *Claude:* photosensitivity setting (reduce lightning/flash), subtitles toggle & rebinding, pause menu, enemy variety, performance pass on a real GPU, Act II "men" micro-animation.
- *Human:* sensitivity review of Acts II-III by a Holocaust-education or museum-studies reader **before any public release**; decide credits + AI-disclosure line; decide licensing plans (Ruffino chapter is CC BY-NC-ND).

**Open questions for the owner**
1. Keep working title "ALIBI"? 2. Keep protagonist "Agent Vance"? 3. Is this commercial, educational or free? 4. Who gets credited, and how should AI help be worded?
