# Audio brief

All sound is synthesized with WebAudio in `js/core/audio.js`. No audio files are committed. Written by Claude from the current build.

## Principle
Sound should follow the same arc as the image: sincere and cinematic in Act I, thinning in Act II, nearly silent in Act III. **Act III has no music and no score-like swells, by design.** Room tone only.

## What exists now
| Cue | Where | Notes |
|---|---|---|
| `shot`, `enemyShot` | Act I | Noise burst plus low square tone |
| `dust` | Enemy removed | Rising high-pass noise plus tone; deliberately light, not gory |
| `pulse` | Medallion | Low sawtooth sweep plus filtered noise |
| `thunder` | Lightning | Long low-pass noise; must not be startling at full volume |
| `hurt`, `step`, `click`, `ui`, `page`, `door`, `fade` | Various | Short, dry |
| Bed `storm` | Act I | Wind and rain from filtered noise plus a 55 Hz drone |
| Bed `cold` | Act II | Thin room tone, 50 Hz hum, as exhibits are read |
| Bed `hum` | Act III | 60/120 Hz fluorescent hum plus faint hiss |

## Intent per act
- **Act I:** weather, tension, hits with weight. A short, simple synthesized motif on the title or Act I card is fine if it stays under about 20 seconds and does not loop under gameplay.
- **Act II:** each exhibit removes a layer: coil hum falls silent, rain stops, the Gate's tone closes, a "reload" checkpoint cue never plays again. Silence is the effect. After the last exhibit only `cold` remains.
- **Act III:** `hum` and footsteps only. No stingers when a drawer is opened; a soft paper sound is enough. Silence at the end screen.

## Rules
- Respect `M` mute; keep master gain moderate (currently 0.55). Add no sudden loud peaks.
- Thunder and any flash cue stay short and pair with the reduce-motion setting once it exists.
- No voices, no recordings of real people, no sounds that evoke real events or victims.
- Do not use real marches, anthems or songs tied to the regime, even in altered form.
- Keep `audio.js` dependency-free and small. Everything stays generated at runtime.

## Open items
- Add a visible subtitle or caption path for the contact lines if voice is ever added (none now).
- Decide whether Act I gets a low synthesized pad; the current build has none.
- Test on a real device with speakers. Headless runs cannot judge audio, so this build's sound is unverified by ear.
