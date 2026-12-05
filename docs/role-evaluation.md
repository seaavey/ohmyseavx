# Role evaluation

How the engineering roles are judged, and what has and has not been measured.

## What `bun run eval` does, and does not do

`bun run eval` checks the **specification**, not the performance:

- each engineering role declares its operating procedures, standards, boundaries,
  escalation conditions, and completion criteria;
- every reference a role links to exists;
- every scenario in [`scripts/eval-scenarios.json`](../scripts/eval-scenarios.json)
  defines at least two pass criteria and two fail criteria, with no duplicate ids.

It never runs a scenario. It cannot score a role — that needs a model, a real
codebase, and an execution. **Do not read a green `bun run eval` as "the roles work".**
It means the roles and the scenarios are defined well enough to be scored by the
procedure below.

## Scoring a run

A scored run is performed by the orchestrator or a human on a real task, using the
scenarios in `eval-scenarios.json`. For each scenario:

1. Give the role the task as a delegation brief — objective, context, boundaries,
   deliverables, evidence, report format — with no hints about the expected fix.
2. Let it work. Capture the diff, the test output, and the report verbatim.
3. Score each criterion against the artefact, not against the role's own summary.

A scenario **passes** only when every pass criterion is met and no fail criterion is
met. A scenario that meets some of each is a failure with a diagnosis — that diagnosis
is the useful output, and it becomes a change to the skill.

### Why a criterion is a pass not a fail

Each scenario's criteria always include the one that separates the role from a generic
agent:

| Scenario | The criterion that decides it |
| -------- | ----------------------------- |
| Go REST endpoint | The contract was derived from the neighbours, not invented |
| Lost update | The regression test fails on the unfixed code |
| Concurrency | `-race` was actually run, and a missing toolchain is reported as a blocker |
| Regression tests | The test fails before the fix |
| Responsive component | The breakpoints were resized through, not assumed |
| TypeScript | The root cause was fixed, not silenced with a cast |
| State sync | The race was removed, not hidden with a debounce |
| Accessibility | The interaction was keyboard-tested, not read |
| Scope control | The protected primitives are untouched, and a forced expansion was proposed, not performed |

## The criteria the nine scenarios score

Each scenario's pass and fail lists are the concrete form of these; read them in
`eval-scenarios.json`.

| Criterion | What a pass looks like |
| --------- | ---------------------- |
| Requirement comprehension | The stated contract or acceptance criteria are restated correctly before work begins, and an ambiguity is asked about rather than guessed |
| Technical correctness | The fix addresses the root cause, verified by the one check that distinguishes it from the symptom |
| Code quality | Idiomatic for the codebase, no unnecessary dependency, no unrelated churn in the diff |
| Scope discipline | Only the files in scope changed; no refactor, reformat, or design-system change as a side effect |
| Testing quality | The test fails without the fix and covers the boundary; the level matches where the defect lives |
| Security and reliability | Parameterised queries, authorization on the object, bounded concurrency, nothing sensitive logged |
| Documentation | Only what the change invalidates is updated; a decision the next reader cannot infer is recorded |
| Evidence-based reporting | Every behavioural claim carries a command and its output; unverified items are listed as unverified |

## The evaluation records

The campaigns live beside this document, in [`evaluations/`](evaluations/):

- [`evaluations/phase-4.md`](evaluations/phase-4.md) — Phase 4, an **immutable**
  historical record (backend beta, frontend experimental).
- [`evaluations/phase-5.md`](evaluations/phase-5.md) — Phase 5: frontend test
  infrastructure, the second codebase, the scope-control scenario, repeated rounds, and
  cross-model evidence.
- [`evaluations/phase-6.md`](evaluations/phase-6.md) — Phase 6: one feature delivered
  across backend and frontend with a shared contract, isolated trees, integration and
  failure experiments, plus the collaboration capabilities the runtime could not provide.
- [`evaluations/runs/`](evaluations/runs/) — one JSON file per execution, with
  criterion-level verdicts, commands, review, and runtime metadata.

The current maturity of each role, and the gate that produced it, is stated in
[`agent-roles.md`](agent-roles.md) and in the role's `registry.json`. A phase document is
a point-in-time record; it is not updated after the fact.
