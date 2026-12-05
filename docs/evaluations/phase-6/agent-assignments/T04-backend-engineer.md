# Assignment — backend-engineer / T04

**Worktree:** `/tmp/phase6/backend-agent`, branch `phase6/backend-agent`, base `a3be67e`
**Contract:** [`../feature-contract.md`](../feature-contract.md) v1.0 (§3, §5, §6, §7)
**Dependencies:** T03 complete (contract agreed).

## Objective

Record the outcome of each completed scheduled pass in the process that runs the worker,
and report it from `GET /api/v1/admin/health` as the `worker` object plus a derived
`background_workers` value. No fabricated timestamp ever.

## Scope (you own these paths)

- `backend/internal/worker/worker.go` — pass state, `Health()` snapshot
- `backend/internal/worker/health_test.go` — new
- `backend/internal/api/admin_billing_handlers.go` — response shape
- `backend/internal/api/admin_health_test.go` — new

Read-only: `backend/internal/api/routes.go`, `backend/internal/api/server.go`.

## Constraints

- No database migration, no new table, no persisted state.
- No route change; the endpoint and its `RequireRole("admin", …)` wrapper stay as they are.
- `go vet ./...` and `go build ./...` clean; new tests must not require
  `TEST_DATABASE_URL`, because that gate is absent on this machine.
- Do not modify any file the frontend owns.

## Deliverables and acceptance

Per contract §10.1–§10.4. In particular: `never` → `ok` → `stale` transitions are
covered by worker tests that need no database; an absent worker reports `never`, not
"running"; a pass stopped by a cancelled context is not recorded.

## Report format

Return the fields in [`../reports/TEMPLATE.md`](../reports/TEMPLATE.md) as
`../reports/T04-backend.md`, plus a unified diff at `../evidence/T04-backend.patch`.
