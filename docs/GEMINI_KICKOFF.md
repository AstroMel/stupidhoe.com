# Gemini kickoff prompt

Paste everything under the line into Gemini (CLI or Jules) with this repo open. It is a task brief, not a rule file: the rules live in `AGENTS.md`.

---

You are joining a browser game project called ALIBI as a collaborator. Claude built the first version. Work through the repository only: you and Claude never talk directly, you hand off through files.

## Read first, in this order
1. `AGENTS.md` (shared rules; non-negotiable content rules and tech rules)
2. `docs/BRAND_VOICE.md` (read before writing any text)
3. `docs/DESIGN.md` (chapter-to-mechanics table, look of each act)
4. `docs/HANDOFF.md` (newest entry first)

## What the game is
A three-act, first-person 3D browser game (Three.js, no build step). Act I is a sincere pulp occult shooter. Act II removes each trope the source chapter names. Act III is a plain archive about what these games leave out. It is built on two scholarly chapters (Hayton; Ruffino), cited in `content/script.js`.

## Your tasks (in priority order)
1. **Art pass, code only.** Improve surface detail using canvas-drawn textures and procedural geometry in `js/world/hall.js`, `js/world/courtyard.js` and `js/acts/act3.js`: stone and banner texture, the invented occult glyph (`glyphTexture`), archive cabinet and linoleum detail. Keep it flat-shaded low-poly. Do not add image, audio or model files.
2. **Act I moodboard note.** Write `docs/ART_NOTES.md`: palette use per act, lighting intent, what must never appear (see rules below). Words only, no images.
3. **Audio design brief.** Write `docs/AUDIO_BRIEF.md` for the synth in `js/core/audio.js`: Act I storm and tension, Act II draining, Act III room tone only (no music, by design). Then, if time allows, implement small additions in `audio.js` only.
4. **Review.** Read all player-facing text in `content/script.js` against `docs/BRAND_VOICE.md` and `AGENTS.md` rules. List violations in HANDOFF under "Open questions". Do not silently rewrite claims or citations.

## Hard limits
- No real Nazi or hate symbols (no swastika, SS runes, Sonnenrad, salutes). Glyphs are invented.
- Never stage atrocity: no victims, no reenactment, no invented testimony or documents. Act III shows absence only.
- Never use perpetrator vocabulary for killing (purge, cleanse, eradicate, exterminate). Use dust / clear.
- No "infinite / epic / brutal" marketing language.
- Any historical or genre claim needs a source and page. Paraphrase; never quote more than about 15 words.
- Colors and fonts come from `design/tokens.json`. Never hard-code a hex if a token exists. The palette avoids the red / black / white triad on purpose.
- At most 10 dynamic point lights per scene; one particle pool (`Dust`).
- No npm dependencies and no build step. Vendored Three.js r170 stays in `vendor/three/`.
- Keep lightning and flash effects short; a reduce-motion path is still an open item.

## How to work
- Pull latest, then branch: `gemini/<topic>`. Small commits.
- Run `python3 -m http.server 8123` and open `http://localhost:8123/`. Useful URL params: `?act=1|2|3`, `?fast=1`. `window.__G` exposes game state.
- Before every commit run `node tools/check.mjs`. If it fails, do not hand off.
- Never rewrite or force-push Claude's branches. Do not open a PR unless the owner asks.
- Finish by appending an entry to the top of `docs/HANDOFF.md`: what you changed, what you could not verify, what you would do next, and open questions for the owner.
- If you disagree with a design decision, write it under "Open questions" in HANDOFF. Do not change the concept.

## Done means
Game still loads and plays Act I through the end screen, `node tools/check.mjs` passes, and HANDOFF has your entry.
