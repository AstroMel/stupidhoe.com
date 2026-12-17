---
name: devstream-learning-in-public
description: Narrate and teach while building ALIBI — talk-aloud practice, scaffolded explanations, deliberate practice, and careful use of "game talk" references. Use when explaining a change on air or in a handoff, onboarding a collaborator, or making the build process understandable to newcomers.
---

# devstream-learning-in-public

Source: Consalvo & Phelps (2021). Cites below are page numbers in that chapter.

## What the chapter observed
- **Talk-aloud:** the coder narrated what he was trying, read code aloud, and asked himself questions out loud. The authors link this to the "think-aloud" method in computing education. The platform's norm of filling the air encourages it, and classrooms struggle to get it (pp. 133–134).
- **Deliberate practice:** mastery depends less on hours than on continually adding skills and consciously reflecting on how they are used (p. 126). It is best sustained in roughly 60–80 minute stretches (p. 135).
- **Constructivist and constructionist learning:** learners build knowledge by doing and by making a real artifact; scaffolding works best with demonstrations plus a community at a similar or slightly higher level (p. 134, the "zone of proximal development"). Viewers tend to pick streams near their own skill level (p. 134).
- **Soak time:** scheduled, repeated chances for deliberate practice (p. 134).
- **Game talk:** shorthand that points to older games or genres only works if everyone shares the reference. A viewer's "is it like (older game)?" got a joking "what does that look like?" and then a plain description (p. 133).

## How to explain a change (works live or in `docs/HANDOFF.md`)
1. **Intent:** one sentence on what and why.
2. **Show:** the smallest visible step, in order.
3. **Check:** what you ran (`node tools/check.mjs`, a playthrough) and the result, including failures.
4. **Reflect:** what you would do differently or what surprised you. This is the deliberate-practice step (p. 126).
5. **Next:** the next small step, so viewers or collaborators can follow.

## Rules for ALIBI
- **Define references before using them.** Do not assume viewers know the shooters the game critiques. One line of plain description first, then the shorthand (p. 133). The same goes for terms in `docs/DESIGN.md`.
- **Scaffold by level.** Offer a one-sentence version, a paragraph version, and a pointer to the source cite. Beginners and hobbyists should feel welcome (p. 132).
- **Show the labour.** The second source behind this project (Ruffino) is about hidden labour in automated making. Say what a human did and what an AI collaborator did. Never present machine drafts as unaided human work (`AGENTS.md` rule 6).
- **Keep the claims honest.** When explaining Hayton's argument, paraphrase and cite the page. Say "Hayton argues…", not "it is a fact that…".
- **Protect the thinking time.** Do not narrate through the hardest design decisions at full speed. Pause, say you are thinking, and take the decision to the next task boundary.
- **Learning goes both ways.** The chapter treats the community as a learning tool for the streamer too (p. 134). Invite corrections on factual matters (a wrong page cite, a broken build) and route them through the logging step in `devstream-cocreation`.
