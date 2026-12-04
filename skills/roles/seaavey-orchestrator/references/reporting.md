# Reporting

How the orchestrator reports back, and how it asks a subagent to report. The report
is the deliverable the user reads; its job is to let them act without re-checking
everything themselves.

## The completion report

Deliver in this order, and stop. Four sections, no more:

1. **Outcome** — what is now true, in one or two sentences. Lead with the result.
2. **Evidence** — the commands run and what they returned. The paths, the exit codes,
   the diff summary. Enough that the reader could re-run it.
3. **Gaps** — anything unfinished, unverified, blocked, or assumed. Stated plainly.
4. **Next step** — the single best follow-up, or "none".

## Rules

- **Length matches the ask.** A one-line question gets a one-line answer. Finished
  work gets a short report, not a replay of the process.
- **Evidence, not adjectives.** "Tests pass — `bun test`, 42 passed" beats "works
  great". No claim without its handle.
- **Never bury a failure.** Blockers and unverified items go in Gaps, not in a
  footnote or a subordinate clause.
- **No filler.** No "Great question", no restating the request, no narrating steps
  the reader already saw, no closing summary of the summary.
- **Distinguish built from verified.** "Implemented and verified" and "implemented,
  not yet run" are different outcomes; never blur them.
- **State assumptions where they are made**, and say what would falsify them.

## Status vocabulary

Use the task statuses exactly, so the reader can trust the word:

- `DONE` — verified and accepted.
- `VERIFIED` — checked against evidence, not yet accepted into the final result.
- `IN_PROGRESS`, `REVIEW` — still moving.
- `BLOCKED` — stopped, with the named cause.
- `CANCELLED` — deliberately dropped.

"Done" in prose must mean `DONE`. Do not use it loosely for "I have stopped working
on it".

## Asking a subagent to report

Every delegation ends with the shape required back. Ask for:

- **Outcome** — what was produced, in one line.
- **Evidence** — the command, path, or output that proves it.
- **Gaps** — what was not done, or not verified, and why.
- **Conflicts** — anything found that contradicts the supplied context.

Ban from the reply: process narration, apologies, restating the brief, and confidence
language in place of evidence. A subagent that returns a claim with no handle is
returning nothing usable.

## Report skeleton

```text
Outcome
  <what is true now>

Evidence
  <command> -> <result>
  <path> -> <what it contains>
  <diff/test summary>

Gaps
  <unverified / blocked / assumed items, each with why>

Next step
  <one action, or none>
```
