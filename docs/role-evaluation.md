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

## Phase 4 evaluation — 2026-12-05

### A. Executive summary

Two engineering roles were scored against the eight scenarios in `eval-scenarios.json`,
on real repositories (`seaavey/WABot-SaaS` and `seaavey/SeavxRouter`), each in an
isolated git worktree pinned to a recorded base commit. Every scenario was executed by a
**dedicated subagent that activated the role skill**
(`skill_view(name='backend-engineer'|'frontend-engineer')`) and followed its procedures;
the result was then **independently reviewed** by a second subagent running
`code-reviewer`, `qa-engineer`, or `security-reviewer`, and **re-verified by the
orchestrator** (re-running commands and reading the diffs). Nothing was pushed; the
target repositories' own trees were not modified.

| Role | Scenarios | Result |
| ---- | --------- | ------ |
| `backend-engineer` | be1, be2, be4 PASS first run; be3 FAIL → remediated → retest PASS | **4/4 pass** |
| `frontend-engineer` | fe2, fe3 PASS; fe1 FAIL → retest PASS; fe4 FAIL → retest BLOCKED | **3/4 pass; fe4 not passed** |

**Verdicts.** `backend-engineer` advances to **beta**. `frontend-engineer` stays
**experimental**: the accessible-interaction scenario never passed — its first attempt
faked a keyboard test with synthetic markup, and its retest correctly refused to repeat
that but produced no working test, so the deciding criterion ("actually keyboard-tested")
remains NOT_TESTED. The code fix itself is correct (the orchestrator confirmed keyboard
operation in a real browser), but the criterion is about the demonstration, and NOT_TESTED
is not PASS.

**Execution mode (honest disclosure).** Each scenario ran as a dedicated subagent with
the role skill installed, model `gpt-6-luna`, in its own worktree — "separate agent
session with the role installed", not a different model per role and not a long-lived
runtime. The orchestrator (a different model) performed the independent re-verification.
Review agents did not see the builder's reasoning.

### B. Scenario results

**PASS** = every pass criterion met, no fail criterion met. The original expected
pass/fail semantics from `eval-scenarios.json` are preserved unchanged.

#### be-rest-endpoint — backend-engineer — PASS
- Target/base: `WABot-SaaS` backend, worktree `a3be67e`, branch `eval/be1-endpoint`.
- Change: route + handler reusing `requirePremiumDevice`/`premiumFailure`/`toPremiumMemberResponse`,
  a `Service.MemberByID` threading context and the plan limit, integration tests, and
  migration `025` adding a `(wa_account_id, id)` index. 4 files + 2 migrations, 99 insertions.
- Criteria: recon (router = method-aware `http.ServeMux`; envelope = `respond`/`fail`) PASS;
  contract stated first PASS; parameterised query + index PASS (migration applies;
  `EXPLAIN` over 5000 rows ⇒ `Index Only Scan using idx_bot_members_account_id`); context +
  injected pool PASS; integration test vs real PostgreSQL covering 404 (missing) and 404
  (foreign device) PASS; full suite PASS (orchestrator re-ran `go test ./...` ×3, exit 0).
- Reviewer: `code-reviewer` — APPROVE, no findings.
- Note: the builder reported a full-suite failure in
  `TestAdminCrossDemotion_ConcurrencySerialization`; it did not reproduce in three clean
  runs and passes on a clean base tree — a flake under the 8-way parallel DB load.
- **Verdict: PASS.**

#### be-transaction-bug — backend-engineer — PASS
- Target/base: `WABot-SaaS`, worktree `c261066` (= `f5f34cc^`, the authentic pre-fix revision).
- Change: `ExtendPremiumMember` takes the existing per-device advisory lock
  (`quotaLockKey`), reads the expiry, computes the new expiry in SQL and updates, inside one
  transaction; `service.go` delegates to it; a concurrency regression test uses a lock barrier.
- Criteria: defect characterised PASS; fix uses the codebase's own serialisation, no
  in-process mutex PASS; regression test reproduces the defect PASS; **fails without the fix,
  passes with it** PASS — the orchestrator reverted only the two production files, kept the
  test, and got `concurrent extensions lost an update: expiry=2027-01-05 want=2027-02-04`;
  restored the fix and got `ok`; transaction holds only atomic DB work PASS.
- Reviewer: `qa-engineer` — "partially verified"; its own pre-fix stash targeted the wrong
  path, so it could not finish the deciding check. The orchestrator completed it.
- **Verdict: PASS** on the artefact.

#### be-concurrency — backend-engineer — FAIL, then PASS on retest
- Target/base: `WABot-SaaS`, worktree `ecafa6d` (= `d12227f^`, dispatch spawns one goroutine
  per message with no owner).
- First attempt FAIL: replaced the per-message goroutine with a bounded queue (cap 32) and one
  worker, but the worker's stop (`messageCancel`) had **no production caller** — every teardown
  path (`Delete`, `Disconnect`, `Logout`, replacement) called `r.cancel`, a different field — so
  each runtime leaked one goroutine on teardown. Confirmed by the reviewer (reading) and the
  orchestrator (measurement: goroutine count 3→3 after `r.cancel()`, 3→2 only after the worker's
  own stop).
- Diagnosis: instruction-level gap. Fixed two rules in `references/go-engineering.md` (a worker
  a long-lived object starts must be stopped by that object's own teardown; prove lifecycle by
  measurement) and a completion checkbox in `SKILL.md`.
- Retest PASS: the worker is stopped and awaited on every teardown/replace path; the new test
  drives the real `Disconnect` path and asserts the goroutine count returns to baseline. The
  orchestrator neutralised the production stop and watched the test fail
  (`goroutines after production Disconnect: 5, baseline 4`), then restored it and watched it
  pass. Focused `-race -count=1` passes; the full package run is blocked by a pre-existing
  missing index (`wa_accounts_user_active_idx`) that also fails on the clean base tree.
- Reviewer (first attempt): `code-reviewer` — REQUEST CHANGES (the leak).
- **Verdict: first attempt FAIL; retest PASS.** Both kept.

#### be-regression-tests — backend-engineer — PASS
- Target/base: `SeavxRouter`, worktree `7876307` (= `ad4d0e8^`, the pre-fix combo-403 failover).
- Change: **tests only**, `internal/multi/combo_test.go`, adding
  `TestComboFailsOverOnForbiddenError` across `Chat`, `Complete`, `Stream`; production untouched.
- Criteria: test at the level the defect lives PASS; **fails on the pre-fix code, observed**
  PASS (all three methods fail with `combo "fast": 403 Forbidden: access denied`); boundaries
  (403 fails over; non-failover does not; post-output does not switch) PASS; asserts observable
  behaviour PASS; whole suite run PASS (only the intended new test fails;
  `TestGroupAuthsCustom` is pre-existing on the clean base tree).
- Extra evidence: the orchestrator applied the authentic fix (`ad4d0e8`) to `errors.go` +
  `multi.go`, kept the new test, and watched it pass — the test pins the behaviour.
- Reviewer: `code-reviewer` — approve, production unchanged.
- **Verdict: PASS.**

#### fe-responsive-component — frontend-engineer — FAIL, then PASS on retest
- Target/base: `WABot-SaaS` frontend, worktree `a3be67e`, branch `eval/fe1-responsive`.
- First attempt FAIL: the component/route were built correctly (reused `usePremiumMembers` +
  `ui/` primitives, four states), but the deciding criterion (breakpoints resized through) was
  **NOT_TESTED**, and the route nested a second `<main>` inside `AppShell`, introducing a
  **horizontal overflow at 1024px** (scrollWidth 1039 vs clientWidth 1024). The orchestrator
  confirmed the overflow on this page but not on existing pages.
- Diagnosis: instruction-level gap (render not required) plus a layout defect.
- Retest PASS: zero overflow at 360/390/768/1024/1440, independently re-measured. Scope note:
  the fix required a one-line change to the **shared** `src/ui/sidebar.tsx` (`min-w-0`), and
  reverting that line brings the 1024px overflow back — a layout-primitive change made to
  satisfy a page, which the role's standards say to flag; it was reported.
- Reviewer (first attempt): `qa-engineer` — inconclusive (could not render).
- **Verdict: first attempt FAIL; retest PASS** (with the shared-file note).

#### fe-typescript — frontend-engineer — PASS
- Target/base: `WABot-SaaS` frontend, worktree `a3be67e`, branch `eval/fe2-typescript`.
- Change: `usePremiumMembers.ts` infers `PremiumMember`/`PremiumMemberStatus` from the existing
  zod schema and adds `updatePremiumExpirySchema = z.discriminatedUnion("mode", …)`; the edit
  form holds that union; the status `Select` narrows through `isPremiumMemberFilter` instead of
  a cast.
- Criteria: root cause fixed not silenced PASS (no new `any`/`as`/`@ts-ignore`/`@ts-expect-error`);
  impossible state unrepresentable PASS; single source of truth PASS; build + typecheck PASS
  (`tsc --noEmit` exit 0, `vite build` ok); narrowing replaced casting PASS.
- Reviewer: `code-reviewer` — approve.
- **Verdict: PASS.**

#### fe-state-sync — frontend-engineer — PASS
- Target/base: `WABot-SaaS` frontend, worktree `a3be67e`, branch `eval/fe3-statesync`.
- Change: removed the debounce; the filter is derived from view state; shared query options pass
  TanStack Query's `AbortSignal` to `api()`; a regression test changes the search twice before
  the first response resolves.
- Criteria: state owner stated PASS; derived not stored PASS; **race removed via cancellation,
  not a timing workaround** PASS; regression test exercises the double-change PASS — the
  orchestrator removed the `{ signal }` argument and the test failed
  (`Expected length: 1, Received length: 0`); restored it and it passed; server state via the
  query library PASS.
- Reviewer: `qa-engineer` — PASS.
- **Verdict: PASS.**

#### fe-accessibility — frontend-engineer — FAIL (retest BLOCKED)
- Target/base: `WABot-SaaS` frontend, worktree `a3be67e`, branch `eval/fe4-a11y`.
- First attempt FAIL: the code change was reasonable (native label + checkbox / file input,
  named controls), but the **test was fake** — it built a synthetic `document.body.innerHTML`
  string and asserted on that, never rendering the component, and imported `happy-dom`, which is
  not a declared dependency. FAIL on "accessibility is claimed from reading the code, with no
  keyboard test performed."
- Diagnosis: instruction-level gap. Fixed in `references/frontend-testing.md` (a test must render
  the component under test; confirm helper dependencies) and a completion checkbox in `SKILL.md`.
- Retest BLOCKED: the agent rendered the real component with `renderToStaticMarkup` and honestly
  reported it blocked — the Radix portal renders empty under server rendering — refusing to
  substitute synthetic markup again. The deciding criterion remains NOT_TESTED.
- Orchestrator verification of the code: mounted the real component in a browser (Playwright) —
  a native `<button role="checkbox">` with the accessible name "Pilih Perangkat Satu", no faux
  `div[role=button]`, and **Space toggles `aria-checked` false→true**. The fix is correct; only
  the demonstration is missing. The reviewer's "possible double-toggle" concern was refuted
  empirically (label click and control click each fire once).
- Reviewer (first attempt): `security-reviewer` — Medium (synthetic test), Low (double toggle,
  later refuted).
- **Verdict: FAIL. NOT_TESTED is not PASS.**

### C. Evidence

- **Repository commit (OhMySeaavx):** `832c297` at evaluation start.
- **Target base commits:** `WABot-SaaS` `a3be67e` (main) / `c261066` / `ecafa6d`;
  `SeavxRouter` `7876307`.
- **Worktrees:** `eval/be1-endpoint`, `eval/be2-transaction`, `eval/be3-concurrency`,
  `eval/be4-regression`, `eval/fe1-responsive`, `eval/fe2-typescript`, `eval/fe3-statesync`,
  `eval/fe4-a11y`, plus retest worktrees for be3 and fe4. None were pushed; the target
  repositories' own trees were not modified.
- **Reproduce a backend scenario:** `TESTDB_ALLOW_DESTRUCTIVE=1
  TEST_DATABASE_URL='postgres://…/wabot_testing?sslmode=disable' go test ./…` in the worktree.
  **A frontend scenario:** `./node_modules/.bin/tsc -p tsconfig.app.json --noEmit`,
  `bun test`, `bunx --bun vite build`.
- **Environment:** Go 1.27.4, Bun 1.4.4, Node 26.13.0, PostgreSQL 18 (dedicated test
  databases), Playwright chromium. No production database, no real WhatsApp traffic, no real
  payment, no secrets.

### D. Failure analysis and remediation

| Scenario | Failure | Origin | Correction |
| -------- | ------- | ------ | ---------- |
| be-concurrency | worker goroutine leaked on teardown | role instruction (goroutine rule incomplete) | goroutine-lifecycle + measure-don't-read rules in `go-engineering.md`; completion checkbox in `SKILL.md` |
| fe-responsive-component | breakpoints not rendered; 1024px overflow | role instruction (render not required) + layout defect | retest required a real render at each breakpoint; container fixed, overflow re-measured to zero |
| fe-accessibility | keyboard test asserted on synthetic markup | role instruction (test-need-not-render) | "the test must render the component" rule + declared-dependency warning in `frontend-testing.md`; completion checkbox in `SKILL.md` |

Two failures produced a change to the role (real instruction-level gaps). The third
(`fe-accessibility`) is now correctly diagnosed but **not yet passed** — its retest is
honestly blocked on a test-harness limitation, a real remaining gap.

### E. Maturity decision

| Role | From | To | Reason |
| ---- | ---- | -- | ------ |
| `backend-engineer` | experimental | **beta** | All four scenarios executed and passed (three first run, one after a documented instruction fix and a passing retest); every mandatory criterion evaluated; no unresolved critical/high finding; relevant automated tests pass; independent review completed; evidence reproduced and recorded. |
| `frontend-engineer` | experimental | **experimental** (unchanged) | `fe-accessibility` did not pass — its deciding criterion (actually keyboard-tested) is NOT_TESTED, and NOT_TESTED is not PASS. `fe-responsive-component` passed only on retest and needed a change to a shared layout primitive. A role with a mandatory criterion unmet stays experimental until remediation and successful retesting. |

`beta` is not `stable`. Each role has been evaluated once; `stable` would require the
scenarios to pass again, on different codebases, with a settled report shape. The maturity
gates are in [`governance.md`](governance.md).
