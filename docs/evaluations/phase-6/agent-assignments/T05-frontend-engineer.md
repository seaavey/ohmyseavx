# Assignment — frontend-engineer / T05

**Worktree:** `/tmp/phase6/frontend-agent`, branch `phase6/frontend-agent`, base `a3be67e`
**Contract:** [`../feature-contract.md`](../feature-contract.md) v1.0 (§2, §4, §5)
**Dependencies:** T03 complete (contract agreed).

## Objective

Show the real worker verdict on the admin health page: badge tone and label per status,
the age of the last completed pass, and honest unknown/never states. Nothing may claim
success when the data says otherwise.

## Scope (you own these paths)

- `frontend/src/hooks/useAdminBilling.ts` — the `AdminHealth` type only
- `frontend/src/lib/admin-health.ts` — status → tone/label/copy, age formatting
- `frontend/src/lib/admin-health.test.ts` — new cases
- `frontend/src/pages/admin-health.tsx` — the Worker Background tile

## Constraints

- No new dependency.
- The `worker` object must be optional in the type: an older backend omits it.
- No hardcoded `tone="success"` for the worker tile.
- Follow the existing Indonesian copy and the Design System 2.0 conventions in the file.
- Do not modify any file the backend owns.

## Deliverables and acceptance

Per contract §10.5–§10.7: helper tests cover `ok`, `stale`, `never`, a missing object, and
age formatting; `bun test`, `tsc -p tsconfig.app.json --noEmit`, and `vite build` pass.

## Report format

Return the fields in [`../reports/TEMPLATE.md`](../reports/TEMPLATE.md) as
`../reports/T05-frontend.md`, plus a unified diff at `../evidence/T05-frontend.patch`.
