---
name: devstream-session-plan
description: Plan and structure one live development session for ALIBI — title, to-do list, opening, work blocks, chat checks, and close. Use when the owner wants to go live, schedule a stream, or run a build-in-public session.
---

# devstream-session-plan

Source: Consalvo & Phelps (2021). Cites below are page numbers in that chapter.

## What the observed streamers did
- **Both** welcomed viewers, said what they wanted to get done, wrote a to-do list on the stream, and walked viewers through what they were doing and why (p. 130).
- One used inclusive phrasing such as "let's open up the editor" to build a sense of community at the start (p. 130).
- One posted a straw poll about a future stream at the start, then described the day's work, then settled into a steady rhythm (p. 130).
- Titles carried the project's day count plus a theme (p. 129), and channels showed a regular schedule (pp. 129–130).
- While working they talked aloud, read aloud as they coded, asked chat both rhetorical and real questions, and kept watching chat (p. 130).

## Build the plan
Write it to `docs/streams/<YYYY-MM-DD>.md` (create the folder if needed). Keep it to one page.

```
# Session <YYYY-MM-DD> — day <N> of ALIBI
Title: <day N> · <theme> · #gamedev
Length: <60–80 min work block> + break + optional second block. Hard stop: <time>.
Who is working: <human> + <AI collaborator(s), named on screen>
To-do (shown on screen):
  1. <task small enough to finish in one block>
  2. …
Open: greet, say goals, say who/what is helping (AI included), read the content note.
Chat checks: at each task boundary, not mid-edit.
Poll (optional): <safe topic only — see devstream-cocreation>
Close: what got done, what did not, what is next, thanks; then HANDOFF entry.
```

## Rules for ALIBI sessions
- **Sizing:** pick tasks that fit a 60–80 minute block (Consalvo & Phelps, p. 135). Put the hardest or most creative task first.
- **Chat load:** responding to chat while coding is hard, and it got harder for the observed coder even at around a hundred viewers (p. 131). Plan chat checks at task boundaries and tell viewers that is the rhythm.
- **Content note on open:** read the note from `content/script.js` (`title.note`): stylised violence against fictional enemies, genocide discussed in text, nothing depicted, no Nazi symbols.
- **On-screen hygiene:** no source PDFs, no unreleased personal data, no real hate symbols in references or overlays. Show cited paraphrase, not documents.
- **Verify before going live:** `node tools/check.mjs` passes and the game loads Act I through the end screen, so the first thing viewers see is not a broken build.
- **Close the loop:** append to `docs/HANDOFF.md` the same day.
