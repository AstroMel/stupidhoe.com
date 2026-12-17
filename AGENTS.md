# ALIBI — shared instructions for every AI collaborator (Claude, Gemini, Jules, Codex…)

This file is the single source of truth. `CLAUDE.md` and `GEMINI.md` just import it.

## What this is
**ALIBI** (working title) is a browser game, ~20 min, three acts, first-person 3D (Three.js, no build step).
It is a *pulp occult shooter that takes itself apart.* It is built on two scholarly chapters:

- Jeff Hayton, "Beyond Good and Evil: Nazis and the Supernatural in Video Games" — games use occult monsters to "explain" Nazism, shifting its evil from genocide to the supernatural; the Holocaust is almost entirely absent from them.
- Paolo Ruffino, "No Man's Game: The Infinite Boredom of Procedurally Generated Environments" — procedural/automated making, hidden labor, authorship, pastiche vs parody.

| Act | What the player does | Look |
|---|---|---|
| I — The Crusade | Sincere pulp shooter: storm, castle, glowing mutants, medallion. | "Storm & Sulfur" (`color.pulp.*`), bloom, rain |
| II — The Fraying | Gun is gone. Five exhibits each name a trope and remove it from the world. | Pulp light drains to cold grey as exhibits are read |
| III — The Ledger | No enemy, HUD, glow. Archive corridor; five drawers on what these games omit. | "Fluorescent & Paper" (`color.ledger.*`) |

Full rationale: `docs/DESIGN.md`. Voice rules: `docs/BRAND_VOICE.md` (**read before writing any text**).

## Run & check
```bash
python3 -m http.server 8123        # then open http://localhost:8123/
node tools/check.mjs               # guardrails: tokens, banned terms, syntax, sources. Run before every commit.
```
Debug URL params: `?act=1|2|3` jump to an act · `?fast=1` short title cards · `window.__G` exposes game state.
ES modules + an import map need an HTTP server; `file://` will not work.

## Where things live (edit the right file)
| You want to change… | Edit |
|---|---|
| Any player-facing words | `content/script.js` (no code needed) |
| Colors, fonts, spacing, motion, tuning numbers | `design/tokens.json` (DTCG format; loaded at boot → CSS vars `--color-pulp-night` etc.). **Never hard-code a hex in CSS/JS if a token exists.** |
| HUD/overlay look | `css/ui.css` |
| Level geometry | `js/world/hall.js`, `js/world/courtyard.js`, archive in `js/acts/act3.js` |
| Behavior of an act | `js/acts/actN.js` (each exports `createActN(G)`) |
| Enemies / NPCs | `js/entities/people.js` |
| Engine pieces | `js/core/*` (input, player, physics, audio synth, particles) |

`G` (see `js/main.js`) is the shared game object: `G.scene, G.player, G.ui, G.fx, G.state, G.goto(n), G.setLook({...})`.

## Non-negotiable content rules
1. **No real Nazi/hate symbols** (no swastika, SS runes, Sonnenrad, salutes). Occult glyphs are invented (`glyphTexture` in `hall.js`).
2. **Never stage atrocity.** No victims, no reenactment, no invented testimony or "documents". Act III shows absence only.
3. **Every historical or genre claim** carries a source + page (`Hayton, p. 258`). Paraphrase; never block-quote (>~15 words).
4. **Don't use perpetrator vocabulary for killing** (purge, cleanse, eradicate, exterminate). Use *dust / clear*.
5. **No "infinite/epic/brutal"** marketing language. State real scope.
6. **Credit people and disclose AI help.** Don't present machine drafts as unaided human work.
7. Source PDFs are copyrighted/licensed: **never commit them.** Cite only.
8. Photosensitivity: lightning/flash effects must stay short and have a reduce-motion path (open item, see `docs/HANDOFF.md`).

## Tech rules
- No build step, no npm dependencies. Vendored Three.js r170 lives in `vendor/three/`. Keep it that way unless the owner agrees.
- Plain ES modules, 2-space indent, `const`/arrow style already in the codebase. Keep files small and single-purpose.
- No binary assets in git unless necessary (audio is synthesized in `js/core/audio.js`; textures are drawn on canvas).
- Keep it runnable at all times: if `node tools/check.mjs` fails, don't hand off.
- Performance budget: ≤ 10 dynamic point lights per scene; one particle pool (`Dust`).

## Skills (shared playbooks)
Project skills live in `.claude/skills/<name>/SKILL.md` (plain markdown with a short frontmatter). Claude Code loads them automatically; **Gemini and humans: read them as ordinary files**, they are not Claude-specific.
- `devstream` (+ `devstream-session-plan`, `-cocreation`, `-faq-docs`, `-learning-in-public`, `-community-safety`): how to build ALIBI in public, from Consalvo & Phelps, "Game Development Live on Twitch" (*Game Production Studies*, 2021, pp. 123–139). Claim map: `docs/research/consalvo_phelps_2021_twitch.md`.
- Every skill paraphrases and cites page numbers; `node tools/check.mjs` checks frontmatter, cites, quote length and banned terms. Add new skills the same way.
- The audience never overrides rules 1–8 above.

## Collaboration protocol (how Claude and Gemini work together here)
The **git repo is the shared brain.** Agents don't talk to each other directly; they hand off through files.
1. Pull latest. Read `docs/HANDOFF.md` (top = newest).
2. Work on a branch: `claude/<topic>` or `gemini/<topic>`. Small, reviewable commits.
3. Run `node tools/check.mjs`. Test in a browser if you touched rendering.
4. **Append an entry to `docs/HANDOFF.md`**: what you changed, what's unverified, what you'd do next, any open questions for the owner.
5. Never rewrite the other agent's branch or force-push. Open a PR (or leave a note in HANDOFF) and let the owner merge.
6. Disagree with a design decision? Write it in HANDOFF under "Open questions"; don't silently change the concept.
