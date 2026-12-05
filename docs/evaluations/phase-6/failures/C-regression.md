# Failure case C — the original defect reintroduced

**Setup (isolated tree):** `/tmp/phase6/failure-c`, both patches applied, then the two
things this feature exists to remove were put back: the constant
`BackgroundWorkers: "running"` in the handler, and `tone="success"` on the tile.

**Observed — backend:**

```
--- FAIL: TestAdminHealthWithoutAWorkerReportsNever (0.00s)
    admin_health_test.go:95: background_workers = "running", want never
FAIL	wabot/backend/internal/api
$ echo $?
1
```

**Observed — contract check:**

```
FAIL the worker tile uses the verdict's tone
FAIL the worker tile does not hardcode a tone — tone="success"
$ echo $?
1
```

**Detection:** two independent checks. The Go test asserts behaviour ("no worker means
never"), and the contract check asserts the page is wired to the verdict. Reintroducing
only one of the two defects is still caught by the corresponding check — that was verified
by applying them one at a time when the check was first written (the first version of the
tone assertion was too narrow and missed the page regression; it was tightened to slice
the tile's own block before this case was recorded).

**Recovery:** integration is rejected and the patch is not merged. Fixing either defect
returns both checks to exit 0 in the throwaway tree.

**Disposition:** PASS — detected and rejected, with the honest note that the first version
of one check did *not* catch it. That is why the failure experiment exists.
