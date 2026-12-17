@./AGENTS.md

## Gemini-specific
- Good fits to hand to Gemini: art direction and reference images, texture/pattern ideas drawn on canvas, level-layout critiques, music/sound design briefs (audio is synthesized, see `js/core/audio.js`), long-context reviews of the whole repo against `docs/BRAND_VOICE.md`, accessibility and playtest write-ups.
- When you propose visuals, express them as **tokens** (`design/tokens.json`) or as canvas-drawn textures, not as binary files.
- If you generate or draft text, run `node tools/check.mjs` and append to `docs/HANDOFF.md` so Claude can pick up exactly where you stopped.
