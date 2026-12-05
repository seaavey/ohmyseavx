# Delegation protocol

How the orchestrator hands work to a subagent and takes it back. The orchestrator
stays accountable for the result; delegation transfers the work, not the
responsibility.

## The delegation brief

Every delegation carries all of these. A missing field is the usual cause of a
useless result, so fill them before sending, not after a bad reply.

```text
Objective:      One concrete outcome, phrased so "done" is unambiguous.
Context:        Everything needed, restated. Subagents do not see this
                conversation: file paths, prior findings, constraints, the
                exact source material, and any decision already made.
Role:           The role id from the agent registry whose expected output
                matches this task. Name it, so the subagent works the right
                procedure.
Boundaries:     What it must not touch, and where its authority ends. Files,
                systems, and decisions that are off-limits.
Deliverables:   The shape of the answer — a patch, a file at a known path, a
                list of findings, a diff — not "the analysis".
Acceptance:     The criteria that decide pass or fail, checkable by the
                orchestrator.
Evidence:       The exact command output, path, URL, or quote that proves the
                work happened. A claim without a handle is not evidence.
Report format:  Outcome, evidence, gaps. Short. No process narration.
```

Two rules that prevent most failures:

- **Restate shared context in every brief.** Parallel subagents cannot see each
  other; a subagent that has to infer the background will infer it differently.
- **Ask for a handle, not an assertion.** "Include the command and its output" gets
  a verifiable result; "confirm it works" gets a sentence.

For images or documents, give a vision-capable subagent the asset itself and a
text-only one its path or URL. State the reading of the image you are relying on.

## Handling situations

| Situation | What the orchestrator does |
| --------- | -------------------------- |
| **Parallel tasks** | Send independent briefs together. They share no state, so each restates its own context. Merge results only after verifying each separately. |
| **Sequential dependencies** | The dependent brief carries the predecessor's *verified* output as context. Do not start it on unverified output — if the predecessor is wrong, the dependent work is wasted. |
| **Failed subagent** | Retry once with a tighter objective and more context. Fails again → do it directly, or mark the task `BLOCKED` with the reason. Report it; do not quietly drop it. |
| **Empty or partial reply** | Treat a brief with missing sections as failed. Extract what is usable, re-ask for the missing part once, then fall back. |
| **Conflicting implementations** | Do not average and do not pick the more confident one. Find the smallest input that reproduces the difference, run it yourself, adopt the side the evidence supports. Persisting after that is a finding — report both with the reproducer. |
| **Incomplete report** | The unproven part is unverified, not done. The task stays in `REVIEW` until the evidence arrives or the gap is reported. |
| **Missing capability** | Neither the orchestrator nor any available role can do it → say so plainly and name what would be needed. Never simulate the missing capability or invent its output. |
| **Context limitations** | If a task exceeds what one subagent can hold, split it by boundary rather than by size. Pass each piece the state it needs explicitly. |
| **No subagents at all** | Do the work directly and disclose the limitation in the report. Do not fabricate a delegation that did not happen. |
| **Two engineers on one seam** | Settle the contract before either starts, give one side ownership of the shared type, and verify the seam yourself. See [`agent-registry.md`](agent-registry.md#delegating-to-both-the-contract-first). |
| **A subagent reports work it did not run** | Treat the whole report as unverified. Re-run the command yourself. If the output does not reproduce, the task returns to `IN_PROGRESS` with the difference recorded — not to `REVIEW`. |
| **A builder's own test suite passes and nothing else does** | A builder passing its own tests proves nothing about the requirement. Send it to `qa-engineer` before accepting, and run the project's full suite yourself. |

## Accountability

- The orchestrator owns the final result no matter who produced a piece of it.
- **A completion report is a claim, not proof.** Re-verify anything with an external
  side effect (a write, an upload, a push) before accepting it.
- Conflicting results are resolved by evidence, and never by deferring to the
  louder subagent.
- Delegating is not a way to reduce responsibility; it is a way to increase
  throughput on independent work.
- If verification is impossible, mark the item unverified and say why.

## When the runtime cannot delegate

Delegation assumes a mechanism that can start another agent. Confirm it exists before
writing a brief: a missing mechanism changes the plan, not the wording.

Without one, the honest options are:

1. **Do the work yourself**, applying each role's instructions in turn, and say so in the
   report. Separate worktrees and separate patches still buy real isolation.
2. **Report the capability as `BLOCKED`**, with the observation that established it ("the
   tool surface has no spawn tool").

Never simulate it: a single agent writing "backend agent reports…" is a fabrication, and
it destroys the one thing delegation is for — a result you did not produce and can check.

Three claims are especially easy to fake and must be evidenced separately: *independence*
(the reviewer was not the author), *concurrency* (two roles ran at once, with timings) and
*cross-model* (a different model actually produced the second result).
