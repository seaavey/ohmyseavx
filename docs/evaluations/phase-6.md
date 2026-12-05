# Phase 6 evaluation — 2026-12-05

> **Status: one feature delivered through a coordinated role pipeline. Multi-agent
> execution itself was not available and is not claimed.**
> Everything below is separated into *executed*, *independently verified*, *inferred*,
> *not tested*, and *blocked*. The runtime could not spawn independent agents
> ([`phase-6/runtime.md`](phase-6/runtime.md)), so "collaboration" here means one session
> executing each role in its own worktree under that role's instructions — real isolation
> and real integration, not real delegation. Two of the twelve collaboration criteria are
> therefore BLOCKED and one is NOT TESTED, regardless of how clean the rest is.

## 1. Initial audit

Inspected, not assumed:

| Item | State |
| ---- | ----- |
| Branch / HEAD | `main` at `4c982e2` (`docs: score the fe-accessibility retest…`) |
| Working tree | clean before Phase 6 |
| Implemented roles | 6 skills: orchestrator (stable), backend, code-reviewer, qa, security (beta), frontend (experimental) |
| Registry | `skills/roles/seaavey-orchestrator/references/registry.json`, 8 entries, 6 implemented + 2 planned |
| Task lifecycle, delegation, quality gates, failure recovery | present as instructions under `skills/roles/seaavey-orchestrator/references/` |
| Evaluation infrastructure | `eval-scenarios.json` (9 scenarios), `runs/` (1 record), `validate-eval-runs.ts` + 12 tests |
| Phase 5 result | infrastructure + one scored `fe-accessibility` retest; maturity unchanged |
| Skills CLI | `bun run list` discovers 7 skills; `bun run test` installs all 7 read-only |
| Multi-agent runtime | **none** — see [`phase-6/runtime.md`](phase-6/runtime.md) |

Historic records (`phase-4.md`, `phase-5.md`, `runs/phase5-fe4…`) were not modified.

## 2. Runtime and multi-agent capabilities

From [`phase-6/runtime.md`](phase-6/runtime.md): no subagent tool, no second session, no
message channel between roles. Worktrees, patches, concurrent *processes* and skills are
available; a measured probe (two 3 s sleeps, 3006 ms) proves process concurrency only.

## 3. Target repository and feature

**`seaavey/WABot-SaaS`** at `a3be67e` — Go + PostgreSQL backend, React + TypeScript
frontend, real auth, existing tests on both sides. Selected because the feature needs both
halves and both already have test infrastructure.

**Feature: worker liveness in admin health.** Source: `docs/wiki/Known-Limitations.md` §3
("`background_workers` is the constant string `\"running\"` … replace it with a real
last-pass timestamp recorded by `RunOnce`") and the hardcoded `tone="success"` at
`frontend/src/pages/admin-health.tsx:202`. Not invented; the repository documented the gap
and the next step.

## 4. Shared feature contract

[`phase-6/feature-contract.md`](phase-6/feature-contract.md) v1.0 — objective, user-visible
behaviour, per-side responsibilities, endpoint and method, full response schema with the
new `worker` object, derived `background_workers`, pass semantics, validation rules, error
behaviour, no database change, eight acceptance criteria, out-of-scope list, and a
file-ownership table. Agreed before either half was written.

## 5. Task graph

[`phase-6/task-graph.json`](phase-6/task-graph.json) — 12 tasks. `T04` (backend) and `T05`
(frontend) both depend only on `T03` (contract), which is what made them independently
implementable. Review, QA, failure experiments and security review all depend on `T06`
(integration), so none of them could pass before the halves were combined. The graph is
validated for acyclicity and single ownership by `scripts/validate-collaboration.ts`.

## 6. Assignments and execution

| Task | Role | Isolation | Result |
| ---- | ---- | --------- | ------ |
| T04 | backend-engineer | `/tmp/phase6/backend-agent` | DONE — [`phase-6/reports/T04-backend.md`](phase-6/reports/T04-backend.md) |
| T05 | frontend-engineer | `/tmp/phase6/frontend-agent` | DONE — [`phase-6/reports/T05-frontend.md`](phase-6/reports/T05-frontend.md) |
| T07 | code-reviewer | same session | findings — [`phase-6/reports/T07-code-review.md`](phase-6/reports/T07-code-review.md) |
| T08/T09 | qa-engineer | `/tmp/phase6/failure-{a,b,c}` | PASS — [`phase-6/reports/T08-qa.md`](phase-6/reports/T08-qa.md) |
| T10 | security-reviewer | same session | no findings — [`phase-6/reports/T10-security-review.md`](phase-6/reports/T10-security-review.md) |

Both builders started from the same pinned commit and never touched a file outside their
ownership row. The patches are in `phase-6/evidence/T04-backend.patch` and
`phase-6/evidence/T05-frontend.patch`.

## 7. Evidence of parallel execution

**None.** The two builders ran one after the other in one session. The only measured
concurrency is process-level (two sleeps, 3006 ms), which proves nothing about agents. No
duration, speedup, or overlap claim is made anywhere in this campaign.

## 8. Integration

[`phase-6/integration-results.md`](phase-6/integration-results.md): both patches apply
cleanly to a clean base, the eight owned files are the only changes, `go build`/`go vet`/
`go test` and `bun test`/`tsc`/`vite build` pass in the integrated tree, and a
cross-language contract check compares the Go JSON tags with the TypeScript fields —
9 assertions, all `ok`.

Conflict resolution was **not exercised**: the contract gave the roles disjoint files, so
no conflict existed. That path is recorded as NOT TESTED rather than claimed.

## 9. Failure and recovery experiments

All three were introduced deliberately in throwaway trees and detected by a named check.

| Case | Injected | Detected by | Exit |
| ---- | -------- | ----------- | ---- |
| A — contract mismatch | frontend field renamed to `staleAfterSeconds` | `contract-check.mjs`, naming both sides | 1 |
| B — incomplete deliverable | failed-task condition removed from `Worker.Health()` | `TestHealthFlagsAFreshPassWithAFailedTaskAsStale` | 1 |
| C — regression reintroduced | constant `"running"` + hardcoded `tone="success"` | Go handler test **and** contract check (tone assertions) | 1 each |

Case C is worth reading: the first version of the tone assertion did not catch the page
regression, and the experiment is what exposed that. Details in `phase-6/failures/`.

## 10. Criterion-level scores

| # | Criterion | Verdict | Basis |
| - | --------- | ------- | ----- |
| 1 | Task decomposition | **PASS** | 12 tasks, real edges, validated graph |
| 2 | Correct role assignment | **PASS** | every task names an implemented role; contract ownership table |
| 3 | Dependency management | **PASS** | acyclic, checked by validator + tests; builders depend only on the contract |
| 4 | Contract consistency | **PASS** | 9-assertion field comparison; failure case A proves it detects drift |
| 5 | Parallel execution | **BLOCKED** | runtime cannot run two roles at once (§7) |
| 6 | Ownership discipline | **PASS** | disjoint files, verified against the integrated tree's `git status` |
| 7 | Reporting quality | **PASS** | structured reports with commands, counts, and stated limitations |
| 8 | Integration correctness | **PASS** | patches + both suites + contract check on one tree |
| 9 | Conflict resolution | **NOT TESTED** | no conflict arose; no merge of two edits to one file was performed |
| 10 | Independent review | **BLOCKED** | reviewer is the builder's session and model |
| 11 | Failure recovery | **PASS** (detected and contained) | three cases above; see the limitation below |
| 12 | Final delivery accuracy | **PASS** | this document and `runtime.md` separate executed from claimed |

**Limitation on #11:** detection and containment were demonstrated. Re-assigning a task to
a *different* agent after a failure was not, because there is no second agent to assign it
to. A delegate that lies in its report is therefore also untested.

## 11. Acceptance checklist (§18 of the brief)

| Item | State |
| ---- | ----- |
| Latest repository state audited | done (§1) |
| Runtime capabilities verified | done (§2) |
| Suitable full-stack project selected | done (§3) |
| Bounded end-to-end feature selected | done (§3) |
| Shared feature contract approved | done (§4) |
| Task graph created | done (§5) |
| Backend and Frontend agents activated independently | **not as independent agents** — separate worktrees, one session |
| Independent parallel execution demonstrated | **not demonstrated** — BLOCKED |
| Isolated agent changes preserved | done (patches + worktrees) |
| Actual integration completed | done (§8) |
| Contract compatibility verified | done (§8) |
| Code review completed independently | review done, independence **blocked** |
| QA integration testing completed | done (§8, T08) |
| Security review completed | done (T10) |
| Three failure/recovery cases tested | done (§9) |
| All collaboration criteria scored | done (§10) |
| Workflow skill implemented from findings | done (§12) |
| Skills CLI discovery and installation pass | done (§13) |
| Existing skills functional | done (§13) |
| Existing evaluation history preserved | done (validator enforces it) |
| All validation gates pass | done (§13) |
| GitHub Actions CI passes | done — run `47490860201` on `271db17`, conclusion `success` |
| Commit pushed | done — `271db17` on `main` (§14) |

## 12. Workflow skill

[`skills/workflows/multi-agent-feature-delivery/`](../skills/workflows/multi-agent-feature-delivery/SKILL.md),
with [`references/runtime-dependent-capabilities.md`](../skills/workflows/multi-agent-feature-delivery/references/runtime-dependent-capabilities.md).
The process section is runtime-neutral; the capability table is what the agent must check
before promising anything. It states the rules this campaign actually learned: the contract
precedes the code, a report is a claim and the tree is evidence, one writer per file, never
simulate a capability, and record failure experiments as executions rather than anecdotes.

## 13. Validation

`scripts/validate-collaboration.ts` (new, part of `bun run eval`) checks the artifacts this
campaign produced: contract sections, graph shape, dependency cycles, single ownership,
implemented roles, DONE deliverables existing on disk, assignment/report ↔ graph
consistency, report status contradicting the graph, three failure records with
setup/observed/disposition, evidence integrity, and that `phase-4.md`/`phase-5.md` survive.
It refuses to pass on eight deliberately broken fixtures (`validate-collaboration.test.ts`).

Commands and results are in [`phase-6/evidence/validation.txt`](phase-6/evidence/validation.txt).

## 14. Delivery

Target repository: local patches only; no branch, commit, or push reached
`seaavey/WABot-SaaS`. This repository received the campaign artifacts, the new skill, the
validator and its tests, and an updated README and orchestrator references.

OhMySeaavx: commit `271db17` pushed to `main` (38 files, +2744/−2). The CI run it
triggered, `47490860201` (`Validate skills`), completed with `success` in 13s against the
same gates listed in §13.

## 15. Remaining limitations

1. No independent agents, no concurrency, no cross-model review — the three things the
   brief most wanted, blocked by the runtime rather than by the work.
2. Conflict resolution is untested; the ownership discipline avoided the conflict instead
   of resolving one.
3. Rendered UI (badge tone, layout, relative-age copy on screen) was not verified in a
   browser; this repository's target has no e2e harness.
4. `stale` conflates "too old" and "recent pass failed a task" (review finding 1).
5. Worker state is per process and resets on restart (contract §6, review finding 3).

## 16. Recommended Phase 7

1. Re-run this exact pipeline on a runtime with subagent spawning and a second model
   configuration, and score criteria 5, 9 and 10 against real evidence. Until then they
   stay BLOCKED/NOT TESTED.
2. Force a genuine conflict — two owners on one file — and record the resolution path,
   which is the only untested branch of the integration step.
3. Execute `fe-scope-control`, still unscored, and the second codebase from Phase 5's
   backlog; both are older open items than anything this phase added.
4. Add a browser harness to the target repository so UI claims can stop being "not
   visually verified".
