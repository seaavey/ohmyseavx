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

## The criteria the eight scenarios score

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

## Status of the record

No scored run has been performed for either engineering role. They are `experimental`
for exactly that reason: the specification is complete and machine-checked, and the
performance is unmeasured. `stable` would be an unsupported claim until the scenarios
have been run and their results recorded here.

When a run is performed, record it here as: the role, the scenario id, the date, the
verdict per criterion, and the change the diagnosis produced. A role moves to `beta`
when it has passed its scenarios on a real task more than once with a stable report
shape; the maturity gates are in [`governance.md`](governance.md).
