# T07 — code review

**Reviewer:** code-reviewer role, executed in the same session as the build (sequential
self-review, **not** an independent reviewer — see `../runtime.md`).
**Input:** the integrated tree, both patches, the contract.

- **Status:** DONE
- **Commands executed:** `bun docs/evaluations/phase-6/evidence/contract-check.mjs /tmp/phase6/integration` (exit 0); `git status --short` in the integration tree; `git apply --check` on both patches
- **Acceptance criteria results:** findings carry severity, evidence and disposition (5); scope compliance checked against the contract's ownership table — PASS

## Scope compliance

| Contract ownership row | Changed | As specified |
| ---------------------- | ------- | ------------ |
| `backend/internal/worker/worker.go` | yes | yes |
| `backend/internal/worker/health_test.go` | new | yes |
| `backend/internal/api/admin_billing_handlers.go` | yes | yes |
| `backend/internal/api/admin_health_test.go` | new | yes |
| `frontend/src/hooks/useAdminBilling.ts` (type only) | yes | yes — one import and one optional field |
| `frontend/src/lib/admin-health.ts` | yes | yes |
| `frontend/src/lib/admin-health.test.ts` | yes | yes |
| `frontend/src/pages/admin-health.tsx` | yes | yes |

No file outside the table changed. `routes.go`, `server.go`, `package.json`, `go.mod`,
migrations: untouched. No new dependency. **PASS.**

## Findings

| # | Severity | Finding | Evidence | Disposition |
| - | -------- | ------- | -------- | ----------- |
| 1 | medium | `stale` conflates "pass is too old" with "recent pass failed a task", so the UI says "Terlambat" for a pass that just ran and failed. An operator reads a scheduling problem where the truth is a failing task. | `worker.go` `Health()`: `if failed > 0 \|\| age > w.staleAfter()`; `admin-health.ts` stale branch | Accepted for v1: contract §6 defines one verdict, the subtext carries the failure count. Follow-up recorded in `../phase-6.md`. |
| 2 | low | `workerStatusLabel` maps any unrecognised status to `"never"`, so a future status value would read as "worker stopped" rather than "unknown". | `admin_billing_handlers.go` `workerStatusLabel` default branch | Accepted: the vocabulary is closed by the struct and covered by a table test; `never` is the safe direction (it never claims health). |
| 3 | low | After a restart the endpoint reports `never` for up to one interval, and the page shows the red "Belum pernah jalan" badge for a worker that is merely starting. | In-memory state, contract §6 | Accepted: process-local is the contract's stated question. A "starting" state would be a contract change. |
| 4 | low | `workerHealthInfo` is the only conversion path from the worker snapshot to the wire shape; a future caller could bypass it and build a `WorkerHealth` by hand. | `admin_billing_handlers.go` | No change: unexported, one caller, tested. |
| 5 | info | `TasksFailedLastPass` stays 0 for the `never` state, indistinguishable from a clean pass on the wire. | `workerHealthInfo` early return | Accepted: `status` and `last_pass_at: null` disambiguate. |

## Correctness checks performed

- `recordPass` is only reached after the task loop; the cancelled-context `return` precedes
  it — confirmed by `TestCancelledPassIsNotRecorded`.
- The mutex covers the write and the read; `-race` run clean.
- Negative age is clamped.
- `last_pass_at` is rendered only when `HasPass`, so no fabricated timestamp.
- The nil-worker path is tested.

## Regression risk

Low. Additive JSON, unchanged route and auth, existing helper signatures untouched, and the
frontend keeps its 290 baseline tests plus 7 new ones.

## Verdict

No blocking findings. Two items are recorded and none requires a change before delivery.
**Approved for integration** — by the builder's own session, which is the limitation this
campaign records rather than hides.
