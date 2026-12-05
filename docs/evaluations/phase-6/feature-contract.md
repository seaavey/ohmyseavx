# Feature contract — worker liveness in admin health

**Version:** 1.0 · **Agreed:** 2026-12-05 · **Base commit:** `a3be67e`
**Owner:** seaavey-orchestrator · **Consumers:** backend-engineer, frontend-engineer,
code-reviewer, qa-engineer, security-reviewer

Any change to this file is a contract change: it requires the orchestrator's approval,
a version bump, and a comment on every task in `task-graph.json` that consumes it.

## 1. Objective

`GET /api/v1/admin/health` currently reports `background_workers: "running"` as a
constant string. `docs/wiki/Known-Limitations.md` item 3 records this as a field that
does not measure anything, with the next step "replace `background_workers` with a real
last-pass timestamp recorded by `RunOnce`". The admin health page renders that constant
inside a hardcoded green badge, so an operator cannot tell a healthy worker from one
that has not completed a pass in days.

The feature makes the worker's last completed pass observable end to end: the backend
records it, the API reports it with a staleness verdict, and the admin page shows that
verdict and the age of the last pass instead of a constant.

Source of the requirement, not invented: `docs/wiki/Known-Limitations.md` §3, plus the
hardcoded `tone="success"` at `frontend/src/pages/admin-health.tsx:202`.

## 2. User-facing behaviour

1. On `/admin/health`, the "Worker Background" card shows the real state of the
   scheduled pass:
   - `ok` — green badge "Berjalan", subtext "Terakhir: <relative age>".
   - `stale` — amber badge "Terlambat", subtext "Terakhir: <relative age>".
   - `never` — red badge "Belum pernah jalan", subtext "Tidak ada pass yang selesai".
2. When the health request fails or a field is missing, the card renders an unknown
   state ("Tidak diketahui") instead of claiming success. No hardcoded success tone.
3. No other admin tile, route, or workflow changes.

## 3. Backend responsibilities

- Record, in the process that runs the worker, when a pass starts, when it finishes, and
  how many of its tasks failed.
- Expose that state safely to a concurrent HTTP handler (race-detector clean).
- Compute the staleness verdict at read time from the configured interval.
- Report `null` — never a fabricated timestamp — when no pass has completed.
- Keep the existing JSON fields intact; add the new ones.

## 4. Frontend responsibilities

- Extend the `AdminHealth` type with the new fields as optional, so an older backend
  that omits them still renders.
- Map `worker.status` to tone/label/copy in a pure helper with unit tests.
- Format the age with the existing Indonesian conventions.
- Handle loading, error, `never`, and unknown states explicitly.

## 5. API contract

`GET /api/v1/admin/health` — unchanged method, path, and auth. Requires an
authenticated admin session (`s.protected(RequireRole("admin", s.adminHealth))`, route
`backend/internal/api/routes.go:118`). No new endpoint.

### Response (200), additive fields

```json
{
  "status": "healthy",
  "uptime_seconds": 3600,
  "database_latency_ms": 1,
  "active_connections": 2,
  "goroutines_count": 42,
  "heap_alloc_bytes": 1048576,
  "total_alloc_bytes": 2097152,
  "sys_bytes": 3145728,
  "num_gc": 7,
  "connected_devices": 3,
  "total_devices": 5,
  "background_workers": "running",
  "worker": {
    "status": "ok",
    "last_pass_at": "2026-12-05T12:00:00Z",
    "last_pass_age_seconds": 240,
    "stale_after_seconds": 7200,
    "tasks_failed_last_pass": 0
  }
}
```

| Field | Type | Meaning |
| ----- | ---- | ------- |
| `worker.status` | `"ok" \| "stale" \| "never"` | Verdict computed at read time |
| `worker.last_pass_at` | RFC 3339 string \| `null` | Finish time of the last completed pass, UTC |
| `worker.last_pass_age_seconds` | integer \| `null` | Whole seconds since `last_pass_at` |
| `worker.stale_after_seconds` | integer | `2 × worker interval` (default 7200) |
| `worker.tasks_failed_last_pass` | integer | Failures logged by the last completed pass |

### Derived, backward-compatible field

`background_workers` keeps its type (`string`) and its existing happy-path value
`"running"`. It is now derived from the verdict instead of hardcoded:

| `worker.status` | `background_workers` |
| --------------- | -------------------- |
| `ok` | `"running"` |
| `stale` | `"stale"` |
| `never` | `"never"` |

An existing client that only checks for `"running"` keeps working. A client that treats
any other value as "not running" starts getting the truth.

## 6. Semantics

- A **pass** is one `Worker.RunOnce` call. It starts when the pass acquires the
  in-process guard; it is **recorded** only if the pass runs to the end of its task list.
  A pass stopped by a cancelled context is not recorded: an incomplete pass is not
  evidence that the worker is healthy.
- A task failure is logged and the pass continues; `tasks_failed_last_pass` counts them.
  `status` is `ok` only when the completed pass had zero failures and its age is within
  `stale_after_seconds`.
- `stale` means a completed pass exists but is older than `2 × interval`. With the
  default one-hour interval that is two hours.
- `never` means no pass has completed in this process since start.
- State is per process, in memory, and resets on restart. That is deliberate: the
  question the field answers is "is this process's worker alive", not
  "did a worker ever run in this deployment". Persisting it is out of scope.

## 7. Validation rules

- The HTTP handler must not panic or return 200-with-a-lie when the worker is absent
  (`s.worker == nil`, e.g. in tests or a misconfigured server): report
  `status: "never"` with `last_pass_at: null`.
- Age is computed from a single `time.Now()` read per request.
- Frontend must tolerate a missing `worker` object entirely (older backend).

## 8. Error behaviour

The endpoint keeps its current error contract: it always returns 200 with a `status`
field describing database health (`healthy`, `degraded`, `unhealthy`, `not_configured`).
Worker liveness does not change the HTTP status and must not mask a database problem.
Authentication and authorization failures are unchanged (401/403 from the existing
middleware).

## 9. Database implications

None. No migration, no new table, no persisted row. The state is intentionally
in-memory (§6).

## 10. Acceptance criteria

1. `AdminHealthInfo` carries the five `worker` fields and `background_workers` is
   derived, not constant.
2. Worker unit tests (no database required) cover: never → ok → stale, a pass with a
   failing task, and a cancelled pass not being recorded.
3. Handler test (no database required) covers: worker absent, worker with no pass,
   worker with a recent pass, worker with a stale pass.
4. `go vet ./...` and `go build ./...` clean; `go test ./internal/worker/... ./internal/api/...`
   passes (database-backed tests may skip without `TEST_DATABASE_URL` — that is the
   repository's documented state, not a pass).
5. Frontend `AdminHealth` type extended, pure helper with tests covering all three
   statuses, unknown, and age formatting.
6. The admin health card renders the helper's output; no hardcoded `tone="success"` for
   the worker tile.
7. `bun test`, `tsc -p tsconfig.app.json --noEmit`, and `vite build` pass in the
   frontend.
8. No new runtime dependency in either side.

## 11. Out of scope

- Alerting, metrics exporters, tracing (Known-Limitations §10).
- Persisting worker runs across restarts.
- Changing the worker interval or its task list.
- The email sender (§1 of the same document).
- Any change to non-admin endpoints or to the authentication flow.

## 12. Ownership

| Path | Owner |
| ---- | ----- |
| `backend/internal/worker/worker.go`, `backend/internal/worker/health_test.go` | backend-engineer |
| `backend/internal/api/admin_billing_handlers.go`, `backend/internal/api/admin_health_test.go` | backend-engineer |
| `frontend/src/hooks/useAdminBilling.ts` (type only) | frontend-engineer |
| `frontend/src/lib/admin-health.ts`, `frontend/src/lib/admin-health.test.ts` | frontend-engineer |
| `frontend/src/pages/admin-health.tsx` | frontend-engineer |

No agent writes a path owned by another agent. `backend/internal/api/routes.go` is
read-only for this feature: no route changes.
