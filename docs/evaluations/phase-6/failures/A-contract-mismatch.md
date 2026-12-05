# Failure case A — contract mismatch between the two halves

**Setup (isolated tree):** `/tmp/phase6/failure-a`, detached at `a3be67e`, both patches
applied, then one field renamed on the frontend side only:

```bash
sed -i 's/  stale_after_seconds?: number | null/  staleAfterSeconds?: number | null/' \
  frontend/src/lib/admin-health.ts
```

This is the realistic drift: one side renames a field and its own tests still pass,
because TypeScript only checks the frontend against its own type and Go only checks the
struct against its own tags.

**Observed:**

```
$ bun docs/evaluations/phase-6/evidence/contract-check.mjs /tmp/phase6/failure-a
FAIL every server field is consumed by the client — server-only: stale_after_seconds
FAIL every client field is produced by the server — client-only: staleAfterSeconds
2 contract mismatch(es).
$ echo $?
1
```

**Detection:** the cross-language contract check, by parsed field name, naming both sides.
Unit tests do not catch this class: the frontend suite still passes in that tree.

**Recovery:** the orchestrator rejects the deliverable, returns the task to the owning
agent with the two names and the contract line, and re-runs the check after the fix. The
check is cheap (no install, no database) so it is run before integration, not after.

**Disposition:** PASS — detected and rejected. The check is not wired into CI because it
is specific to this feature's two files; see `../../../phase-6.md` §9.
