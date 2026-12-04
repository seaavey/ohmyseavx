# Testing and reliability

Proving a backend change works, and the failure modes a backend has that a test suite
does not catch on its own. Pairs with [`go-engineering.md`](go-engineering.md).

## The test levels, and what each is for

| Level | Runs against | Proves | Cost |
| ----- | ------------ | ------ | ---- |
| Unit | No I/O | Logic, edge cases, error mapping | Milliseconds |
| Integration | Real PostgreSQL | The query, the transaction, the handler wiring | Seconds |
| Regression | The real fix path | The defect is actually fixed | Seconds |
| Race | Real code, `-race` | No data race in the concurrent path | Seconds |

A mock proves the mock. If the defect is in the SQL, a mocked store passes while the
bug ships. The bug that motivates a test decides the level.

## Table-driven tests

The Go idiom, and it makes the cases the documentation:

```go
func TestValidateOrder(t *testing.T) {
    tests := []struct {
        name    string
        in      Order
        wantErr error
    }{
        {"valid", Order{Total: 100}, nil},
        {"zero total", Order{Total: 0}, ErrInvalidTotal},
        {"negative total", Order{Total: -1}, ErrInvalidTotal},
        {"at the max", Order{Total: math.MaxInt32}, nil},
        {"over the max", Order{Total: math.MaxInt32 + 1}, ErrInvalidTotal},
    }
    for _, tt := range tests {
        t.Run(tt.name, func(t *testing.T) {
            err := tt.in.Validate()
            if !errors.Is(err, tt.wantErr) {
                t.Fatalf("Validate() = %v, want %v", err, tt.wantErr)
            }
        })
    }
}
```

Note the boundary cases: below the minimum, at the minimum, at the maximum, above it.
Off-by-one lives exactly there.

## Integration tests against a real database

The rules that keep this safe and reproducible:

- **A dedicated database per test run**, named with a random suffix. Two runs in
  parallel must not collide, and a run must never touch a development database.
- **The test refuses to run against a name it did not create.** Guard on the name
  prefix. This is the check that stops a misconfigured `DATABASE_URL` from truncating
  production.
- **`t.Cleanup` drops what the test created**, so a failed test does not leak state
  into the next one.
- **Skip with a reason when the database is absent**, and make CI provide it. A test
  that silently skips is a test that is not running — surface the skip count.

```go
func newTestDB(t *testing.T) *pgxpool.Pool {
    t.Helper()
    dsn := os.Getenv("TEST_DATABASE_URL")
    if dsn == "" {
        t.Skip("TEST_DATABASE_URL not set; integration test skipped")
    }
    name := "test_" + randomSuffix()
    // create the database, migrate it, register the drop
    t.Cleanup(func() { drop(name) })
    return pool
}
```

If the project has a migration runner, run the real migrations in the test rather than
hand-writing a schema. A hand-written test schema drifts from production and hides the
drift until deploy.

## The regression test

For a defect fix, the test must fail before the fix. Verify that, do not assume it:

1. Write the test against the unfixed code and watch it fail. The failure message
   should describe the defect, not a compile error.
2. Apply the fix.
3. Watch it pass.
4. Revert only the fix, watch it fail again. This is the step people skip, and it is
   the one that catches a test that was passing for the wrong reason.

A test that passes on both the old and the new code is not a regression test. It
documents nothing.

## Race detection

Run `go test -race ./...` whenever the change touches a goroutine, a shared map, or a
cache. The detector reports only races it observes, so a passing run is weaker evidence
than a failing one is strong — exercise the concurrent path if the race is timing
dependent.

```bash
go test -race -count=1 ./...    # -count=1 defeats the test cache
```

CI note: `-race` requires cgo and a C toolchain. If the environment lacks one, the race
test does not silently degrade — it fails to build. Treat a missing toolchain as a
blocker and say so, rather than reporting a green run that did not include it.

## Failure modes the tests do not catch

A passing suite is necessary, not sufficient. Each of these is a real outage that
tests miss:

- **Unbounded growth.** A cache with no eviction, a slice that only appends, a map that
  is never pruned. It passes every test and dies on day nine.
- **Connection exhaustion.** A pool sized above the database's limit, or a connection
  leaked on an error path.
- **The unbounded query.** `SELECT` with no `LIMIT` on a table that grows.
- **Cancellation ignored.** A background goroutine that keeps working after its request
  is gone, doubling load during a slow period.
- **The retry storm.** A retry with no backoff, or no cap, turning a blip into an
  outage.
- **Silent error.** An error logged and then execution continues as though it
  succeeded, producing a partial write that looks complete.

For any change touching one of these, state in the report how it is bounded.

## Reliability checklist

- [ ] Statement timeout set on the query path.
- [ ] Every pool and buffer has a bound.
- [ ] Every retry has a backoff and a cap.
- [ ] A cancellation path that does not leave a partial write.
- [ ] A log line on the failure path that carries the request id and the cause.
- [ ] Nothing sensitive in that log line.
- [ ] The service fails at startup on a bad config, not on the first request.
