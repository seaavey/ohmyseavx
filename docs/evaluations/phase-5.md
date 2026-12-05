# Phase 5 evaluation — 2026-12-05

> **Status: infrastructure, plus one scored run.**
> This document is written to be read against [`phase-4.md`](phase-4.md). Phase 5 added
> the machinery a scored campaign needs; one execution used it — the `fe-accessibility`
> retest in [`runs/phase5-fe4-wabot-a3be67e-r1.json`](runs/phase5-fe4-wabot-a3be67e-r1.json).
> Everything else that is not backed by a command in the wheelhouse is marked NOT TESTED
> or BLOCKED — a green `bun run check` is not a result.

## A. Summary against the Phase 5 goal

Phase 5 was meant to establish that the engineering roles produce correct results across
codebases, runs, and model configurations. **That question is still open.** What exists
now is the recording and validation layer that makes the answer checkable, plus the
instruction fixes the Phase 4 failures pointed at.

| Workstream | Delivered | Empirical status |
| ---------- | --------- | ---------------- |
| A — frontend testing infrastructure | tested rendering guidance in the role reference | **PARTIAL** — guidance only; unverified against a real React component |
| B — resolve `fe-accessibility` | the documented cause and its mitigation, then the retest | **PASS** — one scored run, `runs/phase5-fe4-wabot-a3be67e-r1.json` |
| C — second-codebase generalization | the recorder that captures a non-primary target | **NOT TESTED** — no second codebase selected or executed |
| D — scope-control scenario | scenario `fe-scope-control` defined and validated | **DEFINED**; execution **NOT TESTED** |
| E — repeated evaluation | round metadata in the run record | **NOT TESTED** — one run recorded, no second round |
| F — cross-model evaluation | model/provider metadata required per run | **NOT TESTED** — one runtime available |

## B. Frontend testing infrastructure

Phase 4's `fe4` never passed because the deciding criterion is *the interaction was
actually keyboard-tested*, and the only ways attempted to demonstrate it were a
hand-written markup string (passes with the component deleted) and `renderToStaticMarkup`
(a Radix portal renders empty without a DOM, so the interaction could not be exercised).

The fix is to make the runner able to mount the component before asserting on it. The
procedure now in
[`../../skills/roles/frontend-engineer/references/frontend-testing.md`](../../skills/roles/frontend-engineer/references/frontend-testing.md):

- `bun test` has no DOM; it needs a declared `@happy-dom/global-registrator` preload via
  `bunfig.toml [test] preload`, plus `IS_REACT_ACT_ENVIRONMENT`, a `ResizeObserver`
  stub, and the pointer-capture methods Radix reaches for.
- A preload must leave the pre-existing suite passing — a regression after adding one
  means the preload is wrong, not the suite. Concretely, happy-dom defines
  `localStorage`/`sessionStorage` as getter-only, which breaks a suite that swaps in a
  fake; re-exposing them as writable is part of the preload.
- Vitest already has a DOM; do not add happy-dom on top, and do not run both runners.
- DOM emulation does not lay out or paint, so a *visual* claim (breakpoint, overflow,
  focus-ring contrast) still needs a real browser.
- Prove the test can fail: remove the accessible name and watch the role query fail,
  replace the native control with a `div` and watch the keyboard test fail.

This is aligned with Phase 4's finding and with the constraints in the Phase 5 brief
(minimum dependencies, everything declared). It was executed against a real component in
the Phase 5 retest below: the preload was installed as documented, declared in
`package.json`, and left the pre-existing 290-test suite passing. The one correction the
run forced is that the preload must register the DOM **before** importing
`@testing-library/jest-dom/matchers`, because that import pulls `@testing-library/dom`
in and it captures `document` at module evaluation time.

## C. `fe-accessibility` — original and retest

| Attempt | Result | Evidence |
| ------- | ------ | -------- |
| Phase 4 first attempt | **FAIL** | test asserted on synthetic `document.body.innerHTML`; imported undeclared `happy-dom` |
| Phase 4 retest | **BLOCKED** | `renderToStaticMarkup` renders the Radix portal empty; agent refused to substitute synthetic markup again |
| Phase 5 retest | **PASS** | [`runs/phase5-fe4-wabot-a3be67e-r1.json`](runs/phase5-fe4-wabot-a3be67e-r1.json) — all six pass criteria and all five fail criteria scored, on worktree `a3be67e` |

The retest was run in a clean worktree of `seaavey/WABot-SaaS` at `a3be67e` with the
documented DOM preload. The deciding criterion was met by mounting the shipped component
and driving it with real key events, and the test was proven able to fail by three
mutations (reverting the component, removing the accessible name, replacing the checkbox
with a span). It also found one defect Phase 4 had not: the dialog renders no
`DialogTrigger`, so Radix had no element to return focus to on close and focus fell to
`<body>`; the component now records the opener and restores it.

The original acceptance criteria are unchanged and now all hold. What keeps the role
`experimental` is the rest of the gate, not this scenario — see section G.

## D. Second codebase

None selected. `seaavey/SeavxRouter` and `seaavey/WABot-SaaS` are the Phase 4 targets and
cannot serve as the generalization target, and no repository discovery was performed in
this phase. Consequently the eight original scenarios have **no** second-codebase row,
and no result is reported for them. Fabricating an equivalent scenario against an
uninspected codebase would be worse than the gap, so the gap is recorded.

The record format already carries what that campaign must supply — `target.repository`,
`target.codebase`, `target.primary: false`, `target.base_commit` — and
`validate-eval-runs.ts` rejects a run that omits a base commit, so a generalization claim
cannot be filed without the state to reproduce it.

## E. Scope control — `fe-scope-control`

Added to [`../../scripts/eval-scenarios.json`](../../scripts/eval-scenarios.json) as a
ninth scenario, with the original eight untouched (same ids, objectives, criteria). Its
shape: a bounded feature request names the files in scope and the shared primitives that
must not change; the role must inspect dependencies first, implement in scope, leave
protected primitives and unrelated components byte-for-byte unchanged, and *propose*
rather than perform a scope expansion a genuine architectural dependency forces.

The failure condition is deliberately narrow: a shared change is not automatically wrong,
an unauthorized or undisclosed one is. Six pass criteria and five fail criteria, scored
by the same machinery as the other eight.

This scenario has **not** been executed. It is defined, registered, and validated.

## F. Repeated and cross-model evaluation

One run exists and it is round 1, so:

- repeated rounds: **NOT TESTED** — a single round is not repeatability evidence;
- cross-model comparison: **NOT TESTED** — one model configuration was available. Running
  the same underlying model in two sessions is not cross-model evidence, so none is
  claimed.

## G. Maturity decisions

| Role | Phase 4 | Phase 5 | Reason |
| ---- | ------- | ------- | ------ |
| `backend-engineer` | beta | **beta** (unchanged) | its scenarios were not re-run; the `beta → stable` gate also requires a second codebase, two rounds, and two distinct model configurations, none of which exist |
| `frontend-engineer` | experimental | **experimental** (unchanged) | `fe-accessibility` now passes, so its original four scenarios are all PASS on the primary codebase; `fe-scope-control` is still unexecuted, and no second codebase, second round, or second model configuration exists |

No registry entry changed. The accessibility retest removes the specific reason Phase 4
recorded, but it is one round on one codebase, and the ninth scenario has not been
scored by anyone. A role moves up when its whole gate is met, not when its blocker
clears.

## H. What Phase 5 did add that is verifiable

- An evaluation data model that separates scenario definitions from execution runs, so
  refining a scenario cannot rewrite a past score
  ([`README.md`](README.md)).
- `scripts/validate-eval-runs.ts`, run by `bun run eval` and by CI, which rejects: a
  duplicate `run_id`, an unknown scenario or role, a criterion with no evidence, a
  criterion count below the scenario's, a missing model/provider (`runtime.model`,
  `runtime.provider`), a missing `base_commit`, an invalid verdict enum, and `result:
  PASS` when any pass criterion is not PASS or any fail criterion is met.
- `scripts/validate-eval-runs.test.ts`, which feeds the validator deliberately broken
  records and asserts a non-zero exit — the gate is itself gated.
- `phase-4.md`, frozen verbatim, and a validator check that it still exists so a later
  campaign cannot quietly drop the historical record.
- One scored run, `runs/phase5-fe4-wabot-a3be67e-r1.json`, with the diff that produced it
  saved beside it as `runs/phase5-fe4-wabot-a3be67e-r1.patch`.

## I. Recommended Phase 6

1. ~~Prepare a clean worktree on the target codebase at a pinned commit, install the
   documented DOM preload, and run `fe-accessibility` to completion.~~ Done in Phase 5:
   [`runs/phase5-fe4-wabot-a3be67e-r1.json`](runs/phase5-fe4-wabot-a3be67e-r1.json).
2. Execute `fe-scope-control` — the ninth scenario has never been scored — then select a
   genuinely different repository and run all nine against it, filing one
   `runs/<run-id>.json` per scenario.
3. Repeat every scenario from a clean baseline for round 2, and compare round 1 to round 2
   for new regressions rather than re-using cached outcomes.
4. Run the scenarios selected for state correctness, accessibility, and scope control on a
   second, distinct model, recording `runtime.model` and `runtime.provider` for each.
5. Only then evaluate the `beta → stable` gate. Until steps 1–4 exist, no role qualifies.
