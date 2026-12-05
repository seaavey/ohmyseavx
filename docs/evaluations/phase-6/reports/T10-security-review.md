# T10 — security review

**Input:** integrated tree, `backend/internal/api/routes.go:118`, the handler diff, the
frontend type and tile.

- **Status:** DONE
- **Commands executed:** `grep` on the route table and the handler diff; `git diff` on the integrated tree; the handler test `TestAdminHealthWithoutAWorkerReportsNever`
- **Acceptance criteria results:** authorization unchanged, no tenant/personal data in the new fields, no client-controlled input, no client trust that grants authority — PASS

## Questions

### 1. Did the change alter who can read this endpoint?

No. The route registration is untouched:
`m.HandleFunc("GET /api/v1/admin/health", s.protected(RequireRole("admin", s.adminHealth)))`.
`s.protected` still wraps the handler, and the role gate is unchanged. `routes.go` does not
appear in the diff. **Unchanged — verified by diff and by reading the route table.**

### 2. Does any new field expose tenant, device, or personal data?

No. The `worker` object carries a status word, an RFC 3339 timestamp of the server's own
scheduled pass, two integer durations/counters, and a task-failure count. There is no
per-tenant, per-device, or per-person value, no identifier, and no message content. The
timestamp is the server's own clock, not a user's activity time. **No exposure.**

### 3. Can a client influence the new values?

No. They are computed from process memory and the configured interval. The request has no
body, no query string, and no header used by the handler. Nothing the client sends reaches
`worker.Health()`. **No client-controlled input.**

### 4. Does the client now trust a server verdict in a way that grants authority?

No. `getWorkerStatusInfo` chooses a colour and a label. The backend remains authoritative
for every business rule; the badge grants nothing and is not used for access decisions.
A spoofed response could only mislead an admin's eyes, which is already true of every
field on that page.

## Additional observations

- Error behaviour does not leak: the worker fields are not connected to the database error
  path, so a database failure cannot be masked by a healthy worker label (contract §8).
- The new state is in-memory only. There is no new persistence surface, no injection
  vector, and no serialisation of untrusted input.
- The frontend tolerates a missing object rather than defaulting to a privileged-looking
  "running" state — fail-visible, not fail-open.

## Findings

None at or above low severity. No change requested.

**Verdict:** no security impact; authorization path unchanged.
