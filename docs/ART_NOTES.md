# Art notes

Words only. Colors live in `design/tokens.json`; never hard-code a hex if a token exists. Written by Claude from the current build; Gemini or a human may revise.

## Intent
The look does the argument. Act I must feel sincere and good, because the game is about how well that style hides things. Act II drains it. Act III shows what was never there. The blue glow is "the alibi": the supernatural that stands in for human choices.

## Per act
| Act | Palette (tokens) | Light | Surfaces | Feeling |
|---|---|---|---|---|
| I — The Crusade | `color.pulp.night`, `storm`, `slate` for stone and sky; `thule` / `thule-glow` for everything supernatural; `sulfur` for torches; `bone` for UI text | Low storm key, warm sulfur torches, blue point lights on coils and the Gate (max 10 dynamic lights) | Flat-shaded low poly, canvas stone, banners with the invented glyph | Heroic, theatrical, a little too tidy |
| II — The Fraying | Same hall, tokens interpolated toward `color.ledger.*` as exhibits are read | Torches go out, glow dims, fog grey rises, bloom falls | Same geometry; banner glow and coils removed one by one | Cold, quiet, exposed. The men are just standing there |
| III — The Ledger | `color.ledger.linoleum`, `paper`, `fluor`, `filing`, `ink`, `stamp` | Even fluorescent light; no bloom, no HUD, no glow | Linoleum floor, filing cabinets, paper labels, rules | Bureaucratic, plain, institutional. Absence, not spectacle |

Deliberately **not** the red / black / white triad.

## Texture and detail ideas (canvas-drawn, no image files)
- Stone: mortar lines and value noise in two or three `storm` / `slate` steps. Keep it low-contrast so the blue glow stays the brightest thing.
- Banners: the invented glyph (`glyphTexture` in `js/world/hall.js`) on cloth with a frayed bottom edge. The glyph is a ring eclipsed by a slash. Keep it that way.
- Act III: linoleum speckle, faint scuffs, typed paper labels. Labels stay generic ("Drawer 3"); no invented documents, names or testimony.

## Must never appear
- Any real Nazi or hate symbol, rune, slogan or salute, even as a "wrong" version of one. Occult glyphs are invented.
- Bodies, victims, camps, uniforms of victims, reenactment of any atrocity. Act III shows empty drawers, labels and light.
- Gore as spectacle. Act I enemies dissolve to dust.
- Warm, appealing glow in Act III.

## Technical limits
- At most 10 dynamic point lights per scene; one particle pool (`Dust`).
- No binary assets in git. Textures are drawn on canvas.
- Lightning and flashes stay short and need a reduce-motion path (open item in `docs/HANDOFF.md`).

## Open
Does the Gate name "Black Sun" stay (it is also a real extremist symbol name)? See `docs/HANDOFF.md`.
