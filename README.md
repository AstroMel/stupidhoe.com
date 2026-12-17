# ALIBI

*A pulp occult shooter in three acts that takes itself apart.* First-person 3D, runs in a browser, ~20 minutes.

Built on Jeff Hayton's critique of Nazis and the supernatural in video games (games use the occult to avoid saying why Nazism was evil) and Paolo Ruffino's work on procedural generation, authorship and hidden labor. Every exhibit in the game cites a page. **Content note:** stylised pulp violence against fictional occult enemies; genocide is discussed in text; no atrocity is depicted; no Nazi symbols appear.

## Play
```bash
python3 -m http.server 8123
# open http://localhost:8123/
```
`W A S D` move · mouse/arrow keys look · click or `Space` fire · `F` medallion · `E` use/read · `Shift` run · `M` sound.
Touch devices get on-screen buttons. Debug: `?act=2` jumps to an act, `?fast=1` shortens title cards.

## Working on it (humans, Claude, Gemini)
- **Start here:** [`AGENTS.md`](AGENTS.md) (rules, file map, handoff protocol) → [`docs/DESIGN.md`](docs/DESIGN.md) → [`docs/BRAND_VOICE.md`](docs/BRAND_VOICE.md).
- Words: `content/script.js`. Colors/fonts: `design/tokens.json` (imports into Figma). Check before committing: `node tools/check.mjs`.
- Handoffs between agents are logged in [`docs/HANDOFF.md`](docs/HANDOFF.md).

## Previous version
The earlier Miami "South Beach 1990" game was removed in the rebuild; it remains in git history at commit `0983ff6`.

## Sources
Hayton, "Beyond Good and Evil: Nazis and the Supernatural in Video Games," in *Revisiting the "Nazi Occult"* (Camden House). Ruffino, "No Man's Game," in *Ecogames* (Amsterdam University Press, 2024, CC BY-NC-ND 4.0). The PDFs are not included in this repository.
