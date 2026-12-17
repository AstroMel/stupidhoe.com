---
name: devstream-faq-docs
description: Build and maintain the FAQ, chat-bot answers, and pinned documentation for ALIBI so repeated viewer questions are answered without interrupting work. Use when the same questions recur, when preparing a channel or repo for visitors, or when asked for an FAQ.
---

# devstream-faq-docs

Source: Consalvo & Phelps (2021). Cites below are page numbers in that chapter.

## What the chapter observed
One streamer leaned heavily on bots, FAQs, and other written explanations to answer viewers. It took real effort to build, but ended up saving him labour, and it gave him a brand: the well-documented developer who has an answer somewhere (pp. 131–132). Knowledgeable viewers also answered newcomers' questions or triggered bots that did (p. 131). Chat stayed lively without toxicity in that stream (p. 131).

## Build `docs/FAQ.md`
Derive every answer from the repo, not from memory, and cite where a claim needs a source.

| Question viewers will ask | Answer comes from |
|---|---|
| What is ALIBI? | `README.md`, `docs/DESIGN.md` |
| Why are there no real Nazi symbols in the game? | `AGENTS.md` rule 1; the reasoning is in `docs/DESIGN.md` |
| Why does Act II take the gun away? | `docs/DESIGN.md` (chapter-to-mechanics table) |
| Why no atrocity on screen? | `AGENTS.md` rule 2 |
| Is it made with AI? Who made what? | `docs/HANDOFF.md`, credits line (owner decides wording; do not guess) |
| Where are the sources? | `content/script.js` end screen; Hayton and Ruffino cites |
| Can I read the source chapters? | Cite them; do not share the PDFs (licences) |
| How do I give feedback or report a bug? | `devstream-cocreation` policy and the chosen channel |
| Is this finished or releasable? | State real scope and status from `docs/HANDOFF.md`; mention the pending sensitivity review |

## Rules
- **No invented facts.** If the repo does not say it, the answer is "not decided yet" plus where the open question lives.
- **Cite, paraphrase, never block-quote** (about 15 words at most).
- **Match the voice** in `docs/BRAND_VOICE.md`: plain, direct, no marketing words, "dust / clear" for killing.
- **Short:** each answer is two to four sentences, so a bot or a moderator can paste it.
- **Keep it current:** after each session, check that answers still match `docs/HANDOFF.md`. A wrong FAQ answer costs more than none.
- **Bot commands:** map each FAQ entry to a short command name (for example `!sources`, `!ai`, `!feedback`). The chat platform's own bot setup is the owner's job; this skill does not configure it.

## Why it matters here
A visible, accurate FAQ is the project's brand in small: a developer who documents decisions and sources. It also protects the topic. Questions about the history get a cited answer instead of an improvised one.
