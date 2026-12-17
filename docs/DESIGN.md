# ALIBI — Design Document

Working title. Three acts, ~20 minutes, first-person 3D, runs in a browser.

## Premise
You play Agent Vance, 1943, sent to seal a "Black Sun Gate" under Schloss Ravenmoor. The pulp is sincere: storms, a glowing medallion, wired-up soldiers who dissolve to dust. Then the game removes the pulp one trope at a time until what is left is what the genre never wanted to show.

**Thesis (Hayton):** when games use the supernatural to "explain" Nazism, "video games shift the historic evil of the Third Reich from genocide to the supernatural" (p. 250). ALIBI makes that shift *playable, then reverses it.*

## Chapter → mechanics map

| Hayton's argument (page) | Act I: shown as fun | Act II: named and removed | Act III |
|---|---|---|---|
| The Manichean crusade; endless enemies justify slaughter (p. 254) | Enemies dissolve to dust; HUD counts "DUSTED" | **Exhibit 5, The Reload:** checkpoints/immortality crack | HUD gone; no score |
| The monstrous body as moral index: coils, grafts (pp. 256-257) | Glowing Tesla-coil soldiers | **Exhibit 1, The Monster:** coils go dark; the men remain | — |
| Gothic castle, storms, occult architecture (p. 259) | Courtyard, rain, lightning, torchlit hall | **Exhibit 2, The Castle:** storm stops, torches out | Fluorescent archive |
| Wonder weapon / portal / forbidden knowledge (pp. 250, 259-260) | The Black Sun Gate | **Exhibit 3, The Gate:** it closes | "There was no Gate." |
| The "good" opposition that cannot die (p. 258) | Ally NPC; bullets pass through him | **Exhibit 4, The Good German:** silhouette fades | — |
| The Holocaust is absent; games must be winnable (pp. 260-262) | (absence is the point) | — | **Drawers 1-2**; no enemy, no win state |
| Leaving it to neo-Nazis; "Nazi evil is a consequence of the Holocaust" (pp. 262-263) | — | — | **Drawers 3-4** |
| Understanding ≠ condoning; the occult hides contemporary society (pp. 263-265) | — | — | **Drawer 5** + reading list |
| (Sexualized deviance as evil, Nazisploitation, pp. 257-258) | Deliberately **not** reproduced | Not shown | Mentioned only in sources if added |

## Ruffino → process rules
- *Pastiche vs parody (p. 428):* Act I recombines genre parts **with a motive**; otherwise it is blank mimicry.
- *Hidden labor (pp. 426-428):* credit contributors; disclose AI/tool help; don't make one person the face of credit or blame.
- *Overpromise (pp. 416-418):* state the real scope; no "infinite" claims; handcrafted acts, procedural only for small variation (rain, lightning, spawn jitter).

## Argument structure (diagram)

```mermaid
flowchart TD
  H[Hayton: games use the occult to explain Nazism] --> A1[Crusade needs endless irredeemable enemy]
  H --> A2[Monstrous body as proof of evil]
  H --> A3[Gothic castle + occult setting]
  H --> A4[Wonder weapon / Gate]
  H --> A5[Good opposition that cannot die]
  H --> A6[Holocaust absent: games must be winnable]
  A6 --> A7[Left to neo-Nazis: 'Nazi evil is a consequence of the Holocaust']
  A7 --> A8[Understanding is not condoning]
  R[Ruffino: authorship, labor, pastiche] --> P1[Credit people, disclose AI]
  R --> P2[Parody with a motive]
  R --> P3[Promise real scope]

  A1 --> X5[Act II Exhibit 5: The Reload]
  A2 --> X1[Act II Exhibit 1: The Monster]
  A3 --> X2[Act II Exhibit 2: The Castle]
  A4 --> X3[Act II Exhibit 3: The Gate]
  A5 --> X4[Act II Exhibit 4: The Good German]
  A6 --> D12[Act III Drawers 1-2]
  A7 --> D34[Act III Drawers 3-4]
  A8 --> D5[Act III Drawer 5 + sources]
  P1 --> C[Credits + AI disclosure]
  P2 --> I[Act I played sincerely, then dismantled]
  P3 --> M[Marketing: finite, specific]
```

## Flow

```mermaid
flowchart LR
  T[Title + content note] --> I[Act I: courtyard → Hall → seal Gate]
  I -->|flash| II[Act II: read 5 exhibits, world strips]
  II -->|door opens| III[Act III: read 5 drawers]
  III --> E[End: 'There was no Gate.' + reading list]
```

## Look (brand kit)
Tokens in `design/tokens.json` (importable to Figma). Figma brand kit: https://www.figma.com/design/N2Wzn5bCefNHd7fY4eahov (variables mirror the tokens; keep them in sync by hand when `tokens.json` changes). Palette deliberately avoids the red/black/white triad.
- **Pulp "Storm & Sulfur":** night `#0b0e1a`, storm `#1b2140`, slate `#2a3150`, **thule `#46b6ff`** (the supernatural), thule-glow `#9be3ff`, **sulfur `#f0b13c`** (human firelight), ember `#e0703a`, violet `#6a4aa0`, bone `#ece0c4`.
- **Ledger "Fluorescent & Paper":** paper `#d9d4c3`, ink `#2b2f33`, filing `#7d8a80`, linoleum `#8f968c`, fluor `#e8efe4`, rule `#9aa39b`, **stamp `#3d5a73`** (single accent), dust `#b9b6a8`.
- **Type:** pulp = Bebas Neue (display) + Special Elite (body); ledger = Source Serif 4 (display) + IBM Plex Mono (body).
- **Rule of the kit:** blue glow = the occult alibi. When the glow leaves, the world gets plainer and the type gets quieter. Motion: pulp is sharp and glowing; ledger is flat and still.

## Systems
- **Rendering:** Three.js r170, flat-shaded low-poly, MSAA render target, `UnrealBloomPass` (strength tweened to 0 in Act II), ACES → Neutral tone mapping.
- **Combat (Act I only):** hitscan pistol (head=3 dmg, chest=1; enemies have 3 hp), medallion pulse (F, 14 s cooldown) dusts enemies in 13 m. Enemies telegraph shots by brightening their eyes. Death respawns at the last checkpoint with enemies unchanged (the immortality Exhibit 5 names).
- **Strip system (Act II):** five levels `coil, torch, gate, ally, reload` damp to 0 as exhibits are read; world color, fog, bloom and UI skin move toward the ledger look.
- **Audio:** all synthesized (no files): storm bed, room tone, fluorescent hum, shots, dust, thunder, pulse, page turn.

## Known gaps / next
See `docs/HANDOFF.md`.
