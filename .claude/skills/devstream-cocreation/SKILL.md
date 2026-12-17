---
name: devstream-cocreation
description: Decide what an audience may influence in ALIBI and how to handle suggestions, help requests, polls, and backseating. Use when a viewer or collaborator suggests a feature or fix, when planning a poll, or when feedback volume gets hard to manage.
---

# devstream-cocreation

Source: Consalvo & Phelps (2021). Cites below are page numbers in that chapter. The concept of co-creative production comes from John Banks (2013), summarised on pp. 125–126: amateur, peer-to-peer input combined with professional craft, which also produces uneven practices and tensions.

## What the chapter observed
- A straw poll let viewers vote on what a later stream would focus on, so they helped steer even a "bonus" session (p. 132).
- A developer asked chat for help with a small problem, which shows comfort asking for aid and treats viewers as possibly knowledgeable. The streamer still controls how help is used, and some requests simply went unanswered (pp. 132–133).
- Co-creation appeared throughout the talk-aloud work. The coder struggled with rising feedback volume; the artist took some suggestions and ignored others (p. 133).
- Even a good level-design idea from players stays the developer's call (Banks, cited p. 133).
- A channel rule against backseating states the boundary up front (p. 130), and developers can shape the feedback they want through statements like that, plus documentation (p. 135).

## What the audience may and may not influence in ALIBI
| Open to audience input (poll or suggest) | Closed (not up for vote or request) |
|---|---|
| Which dev task to do next; session theme | Any historical or genre claim, and its cite |
| Colour or layout choices **inside** `design/tokens.json` | Wording of exhibits and drawers (Acts II and III) |
| Sound options, HUD layout, difficulty numbers (`game` tuning tokens) | Anything that shows victims, reenacts atrocity, or invents testimony |
| Bug reports and playtest notes | Symbols or slogans of real hate groups, even "for accuracy" or as a joke |
| Naming of non-historical elements (e.g. a level's nickname) | Perpetrator vocabulary for killing (use dust / clear) |
| Accessibility settings to add | Removing credits or the AI-help disclosure |

If an item could fall in both columns, treat it as closed until the owner decides.

## Procedure for each suggestion
1. **Say it back** in one sentence so the person knows it was heard.
2. **Sort it:** open or closed (table above). If closed, say why in one line and point to the rule.
3. **Decide in the open:** accept, defer, or decline. Declining is normal; the builder keeps final authority (p. 133).
4. **Log it** under "Open questions" in `docs/HANDOFF.md` with the decision and reason. Group duplicates.
5. **Credit it** if it ships: name the person with their consent (`AGENTS.md` rule 6).
6. **Don't leave a gap:** unanswered questions happen on stream (pp. 132–133); say "parking that" instead of going silent.

## Backseating statement (copy and adapt)
"Ideas and bug reports are welcome. I decide what goes in the build. Please don't tell me how to write the code or art unless I ask. Rules about the history and the sources are not up for a vote."

## Handling volume
Feedback overload is a documented strain (p. 133). Pick one place for suggestions (a pinned message or a repo issue), batch them at task boundaries, and let moderators or bots point people there (pp. 131–132). Do not triage while mid-edit.
