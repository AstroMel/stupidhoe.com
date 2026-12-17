---
name: devstream
description: Entry point for building ALIBI in public — live-streaming development, taking audience input, documenting for viewers, teaching while building, and keeping a stream safe. Use when the owner mentions streaming, Twitch, going live, an audience, viewers, chat, or "building in public"; it routes to the other devstream-* skills.
---

# devstream — building ALIBI live, with an audience

Source: Mia Consalvo & Andrew Phelps, "Game Development Live on Twitch: Observations of Practice and Educational Synergies," in *Game Production Studies*, eds. Olli Sotamaa & Jan Švelch (Amsterdam University Press, 2021), pp. 123–139. Cited below as "Consalvo & Phelps, p. N". The PDF is CC BY-NC-ND and is never committed; this skillset paraphrases and cites only. Claim-by-claim notes: `docs/research/consalvo_phelps_2021_twitch.md`.

## What the chapter gives us
Two professional developers (one coder, one artist) were observed streaming their work, two hours each, plus the authors' wider streaming research (Consalvo & Phelps, pp. 128–129). Developers stream for accountability, for feedback or help, and for company while working alone (p. 128). The authors read those streams as practice in public: talking aloud, asking the audience, and learning in a community (pp. 133–134).

## Which skill to use
| Situation | Skill |
|---|---|
| Planning or running one live session | `devstream-session-plan` |
| A viewer suggests something; running a poll; deciding what the audience may influence | `devstream-cocreation` |
| The same questions keep arriving; building an FAQ or chat-bot answers | `devstream-faq-docs` |
| Explaining a change on air; teaching while building | `devstream-learning-in-public` |
| Moderation, hate in chat, session length, burnout, crunch | `devstream-community-safety` |

## Ground rules (apply to every devstream skill)
1. **Project rules outrank the audience.** `AGENTS.md` content rules 1–8 are not up for a vote, a poll or a request. The audience never gets a say over historical claims, citations, or anything about the genocide.
2. **The developer decides.** Audience ideas are input; the person building keeps final authority over what ships (Consalvo & Phelps, p. 133).
3. **Keep sessions short.** Deliberate practice works best in roughly 60–80 minute stretches; platforms nudge streamers to go much longer, which mirrors crunch (Consalvo & Phelps, p. 135). Plan breaks and stop times.
4. **Disclose AI help on screen.** If Claude, Gemini or another model is writing code or text during a session, say so (`AGENTS.md` rule 6).
5. **Never show source PDFs on stream.** They are copyrighted or licensed. Show the paraphrase and the cite instead.
6. **Treat the findings as hypotheses.** Two streams and two hours each is an exploratory sample; the authors say so and call for more research (Consalvo & Phelps, pp. 128–129, 133). Do not present these practices as proven rules.

## Output habit
After any live session, append an entry to `docs/HANDOFF.md`: what changed, what viewers suggested and what was decided, what is unverified, what comes next.
