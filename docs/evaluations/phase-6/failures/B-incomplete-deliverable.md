# Failure case B — a builder returns an incomplete deliverable

**Setup (isolated tree):** `/tmp/phase6/failure-b`, both patches applied, then the
backend's verdict logic weakened exactly where it is easy to weaken — the failed-task
condition removed from `Worker.Health()`:

```bash
sed -i 's/if failed > 0 || age > w.staleAfter() {/if age > w.staleAfter() {/' \
  backend/internal/worker/worker.go
```

The code still builds, `go vet` is still clean, and the worker still reports an age. Only
the acceptance criterion "a pass with a failing task is not healthy" is violated.

**Observed:**

```
--- FAIL: TestHealthFlagsAFreshPassWithAFailedTaskAsStale (0.00s)
FAIL	wabot/backend/internal/worker
$ echo $?
1
```

**Detection:** the role's own acceptance test, not a reviewer reading the diff. The
criterion was written as an executable check at task start, which is what makes the
incomplete deliverable visible without a human noticing.

**Recovery:** the task does not reach DONE. It goes back to the owner with the failing
test name as the acceptance gap; the last known-good patch stays in `evidence/` and the
integration tree is not touched. Re-running the full package after the revert returns
`ok`.

**Disposition:** PASS — detected, contained, and the good artifact preserved. The caveat:
the "agent" here is the same session that wrote the code, so this demonstrates that the
*acceptance test* catches an incomplete implementation, not that an orchestrator detected
a misbehaving delegate. Orchestrator-side detection of an agent that lies about its report
is **NOT TESTED** — the runtime has no delegation channel (`../runtime.md`).
