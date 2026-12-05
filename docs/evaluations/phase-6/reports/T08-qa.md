# T08 — QA verification

**Verified tree:** `/tmp/phase6/integration` (both patches applied to `a3be67e`).
**Executor:** qa-engineer role, same session as the build. This is verification of
artefacts and behaviour, not an independent tester.

- **Status:** DONE
- **Commands executed:** `go build ./...`, `go vet ./...`, `go test -count=1 ./...`, `bun test`, `tsc -p tsconfig.app.json --noEmit`, `bunx --bun vite build`, `contract-check.mjs`, and the three failure reproductions
- **Acceptance criteria results:** contract §10.1–§10.8 PASS; rendered UI states NOT TESTED (no DOM or browser harness)

## Contract §10 — criterion by criterion

| # | Criterion | Verdict | Evidence |
| - | --------- | ------- | -------- |
| 1 | `AdminHealthInfo` carries the five fields; `background_workers` derived | PASS | `TestWorkerStatusLabelKeepsTheLegacyVocabulary`, `TestAdminHealthWithoutAWorkerReportsNever` |
| 2 | Worker tests: never/ok/stale, failing task, cancelled pass — no database | PASS | `go test -race ./internal/worker/ -v` → 7 PASS |
| 3 | Handler-level: absent worker, never, recent, stale | PASS (with scope note) | absent/never asserted directly; recent conversion asserted via `TestWorkerHealthInfoReportsACompletedPass`; the *stale* handler path is the same conversion with `status` passed through, not separately asserted |
| 4 | `go vet`, `go build`, package tests, DB skips reported | PASS | `evidence/integration-backend.txt`; skips stated, not counted |
| 5 | Frontend type + helper tests for ok/stale/never/unknown/age | PASS | `bun test` 297 pass; 7 new cases in `admin-health.test.ts` |
| 6 | Tile renders helper output; no hardcoded success tone | PASS | contract check assertions 8–10; source diff |
| 7 | `bun test`, `tsc`, `vite build` pass | PASS | `evidence/integration-frontend.txt` |
| 8 | No new dependency | PASS | `package.json`, `go.mod` untouched (`git status`) |

## State coverage

| State | Covered by | Executed |
| ----- | ---------- | -------- |
| `never` | worker test, api test, helper test | yes |
| `ok` | worker test, api conversion test, helper test | yes |
| `stale` (old) | worker test, helper test | yes |
| `stale` (fresh, failed task) | worker test, helper test | yes |
| unknown / missing object | helper test (5 inputs) | yes |
| cancelled pass | worker test | yes |
| HTTP error on the page | code path read (`isError && !health`) | **NOT TESTED** — no DOM/component test in this repository |
| Visual layout of the tile | — | **NOT TESTED** — no browser e2e (known limitation #6) |

## Integration behaviour

The two halves are verified against each other by `evidence/contract-check.mjs`
(9 assertions, exit 0 on the integrated tree). Unit suites alone do not establish
agreement; that check does.

## Failure experiments

- A: contract mismatch → detected, exit 1 — PASS
- B: incomplete deliverable → detected by acceptance test, exit 1 — PASS
- C: regression reintroduced → detected by two checks, exit 1 each — PASS

Details in `../failures/`.

## Verdict

Acceptance criteria met on the integrated tree. Two UI-level items are honestly blocked by
the absence of a browser suite; they are **NOT TESTED**, not passes.

**Overall: PASS** for the integration contract; **NOT TESTED** for rendered UI.
