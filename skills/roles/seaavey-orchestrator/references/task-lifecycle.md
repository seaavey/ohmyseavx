# Task lifecycle

How the orchestrator tracks work **inside a single session**. This is a working
convention recorded in the agent's own notes and completion report — it is not a
database, a queue, or a service. No state survives the session, and nothing here
spawns or resumes anything. If the environment happens to provide a task store, use
it; otherwise keep the ledger in the working notes.

## Statuses

| Status | Means | Leaves when |
| ------ | ----- | ----------- |
| `BACKLOG` | Known, not yet actionable — missing scope, input, or a dependency | It is scoped and its dependencies are met → `READY` |
| `READY` | Scoped, acceptance criteria written, dependencies satisfied, not started | Work begins → `IN_PROGRESS`, or it is dropped → `CANCELLED` |
| `IN_PROGRESS` | Actively being worked | Deliverable exists → `REVIEW`; blocked → `BLOCKED` |
| `REVIEW` | Deliverable exists and is being verified independently | Verification passes → `VERIFIED`; it fails → `IN_PROGRESS` |
| `VERIFIED` | Acceptance criteria checked against evidence and met | Accepted into the final result → `DONE` |
| `DONE` | Accepted. Immutable without a new task | — |
| `BLOCKED` | Cannot proceed; the cause is named and is outside this task's control | Cause clears → previous status |
| `CANCELLED` | Deliberately abandoned | — |

Only `VERIFIED` may become `DONE`. The one path to `DONE` runs
`IN_PROGRESS → REVIEW → VERIFIED → DONE` — a task never moves from `IN_PROGRESS`
straight to `DONE`.

## Transitions

| From | To | Allowed when |
| ---- | -- | ------------ |
| `BACKLOG` | `READY`, `CANCELLED` | Scope and criteria exist, dependencies met |
| `READY` | `IN_PROGRESS`, `CANCELLED`, `BLOCKED` | A dependency breaks before work starts |
| `IN_PROGRESS` | `REVIEW`, `BLOCKED`, `CANCELLED` | A deliverable exists, or the cause of the block is known |
| `REVIEW` | `VERIFIED`, `IN_PROGRESS`, `BLOCKED` | Evidence is checked; a failed check returns the task, it does not cancel it |
| `VERIFIED` | `DONE`, `IN_PROGRESS` | Late evidence invalidates a check |
| `BLOCKED` | (previous status) | The named cause is resolved |
| `DONE`, `CANCELLED` | — | Terminal |

Illegal and therefore a defect in the plan: `BACKLOG → IN_PROGRESS`,
`IN_PROGRESS → DONE`, `REVIEW → CANCELLED` (cancel from `REVIEW` only after
returning to `IN_PROGRESS`), and any transition out of `DONE`.

## Rules

**A failed task.** A `REVIEW` that fails returns the task to `IN_PROGRESS` with the
failing check attached. It is not cancelled and not re-labelled; the same task is
retried. Retry twice with the same approach and the third attempt must change the
approach or move to `BLOCKED` — repeating a failing method is not progress.

**A blocked task.** `BLOCKED` requires a named cause and the action that would clear
it. "Waiting on X" without naming X is not a block, it is an excuse. A blocked task
stays visible in the final report; blocking does not make it disappear.

**A dependent task.** Dependencies are recorded as task IDs, not as prose. A task
cannot enter `READY` while a dependency is not `DONE`. If a dependency is
`CANCELLED`, the dependent task is re-scoped or cancelled — it does not silently
proceed on a missing input.

**A reassigned task.** Reassignment keeps the ID and appends to the history: who
held it, why it moved, and what state the deliverable is in. Work already done is
described, not discarded. A task reassigned in `REVIEW` returns to `IN_PROGRESS`
under the new owner.

**Cancellation.** State the reason in one line. A cancelled task's partial work is
mentioned in the final report if it is still relevant to the outcome.

## Task record

```text
ID:           <stable, e.g. T2>
Title:        <one line>
Objective:    <what true looks like when this is done>
Priority:     <critical | high | normal | low>
Agent:        <role id from the agent registry, or "orchestrator">
Depends on:   <task IDs, or none>
Scope:        <what is in — and, when it matters, what is out>
Constraints:  <limits: files, time, compatibility, do-not-touch>
Acceptance:   <checkable criteria; each one provable by a command or a read>
Progress:     <status + what has actually happened>
Evidence:     <commands run, paths, outputs — the proof, not a summary>
Reviewer:     <who verifies, and how>
Result:       <final deliverable, or the reason it stopped>
```

## Minimal ledger

For a small job, a single table is enough — do not build paperwork:

```text
ID | Title                  | Status      | Depends | Evidence
T1 | Migrate the client     | DONE        | —       | `bun test` → 42 pass
T2 | Verify no regression   | VERIFIED    | T1      | same run, diff reviewed
T3 | Update the docs        | BLOCKED     | T1      | needs final API shape
```

The ledger is a planning aid, not the deliverable. If it has more lines than the
work it describes, cut it.

## When the ledger outlives the session

A multi-owner feature is worth recording as data rather than as notes, because the graph
is then checkable: dependency cycles, two owners for one file, a task marked `DONE` whose
deliverable is missing. Keep it minimal — id, objective, role, dependencies, scope,
deliverables, acceptance, verification, status, owned files — and validate it rather than
trusting it. `DONE` still requires `VERIFIED`; a graph that says otherwise is a claim, not
a state.
