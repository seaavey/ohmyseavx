# Go engineering

Idioms that keep a Go change native to the codebase it lands in. Read alongside
[`testing-and-reliability.md`](testing-and-reliability.md).

## Match the codebase before the language

Every project sits somewhere on Go's history. Find where before you write:

- Does it use `errors.Is`/`errors.As`, or string matching? `%w` or a custom struct?
- `context.Context` as the first parameter everywhere, or only at the edges?
- `log/slog`, `zap`, `zerolog`, or `log.Printf`?
- Handlers on `http.ServeMux`, `chi`, `gin`, `echo`, or a framework of its own?
- Generics, or interfaces with concrete types?

A change that uses the newest idiom in a project that predates it is a diff the
maintainer rewrites. Newest is not the same as correct.

## Package boundaries

- Package by what the code does for the domain, not by what layer it lives in. A
  `models/` package with an `Order` type used everywhere is a shared mutable surface;
  an `order/` package that owns its type and its rules is a boundary.
- A package's name should already say what it provides, so `order.New` reads and
  `order.NewOrder` stutters.
- Import direction is one way: transport → service → storage, never back. A cycle
  means a type is in the wrong package; move the type, do not invent an interface to
  break the cycle.
- `internal/` for anything not meant as a public API. It is the cheapest boundary in
  Go and it is free.

## Interfaces

- **Define the interface where it is consumed, not where it is implemented.** A
  consumer that needs two methods declares two methods.
- Keep it small. `io.Reader` is one method; an interface with nine is a struct wearing
  a disguise.
- Accept interfaces, return concrete types. A constructor that returns an interface
  forces every caller through it and hides what the value can do.
- Do not create an interface to a type you own and never substitute. That interface
  is documentation debt and it breaks `Find Usages`.

```go
// consumer-side, minimal, satisfied by the real store
type orderStore interface {
    ByID(ctx context.Context, id string) (Order, error)
}
```

## Context propagation

- First parameter, named `ctx`, in every function that does I/O or can block.
- Never store a `context.Context` in a struct. It is per-call, not per-object.
- Do not pass `context.Background()` past the `main` or test boundary. In a handler,
  `r.Context()` is the only correct source — it carries the deadline and the
  cancellation.
- Check `ctx.Err()` in a long loop over rows, so a cancelled request stops consuming
  the database.

## Goroutines and channels

- Every `go` statement needs an answer to "who waits for this, and when does it stop?"
  A `sync.WaitGroup` or an error group is usually the answer; a comment explaining a
  bounded leak is acceptable when it genuinely is bounded.
- **A goroutine a long-lived object starts must be stopped by that object's own
  teardown, through the same handle that started it.** A worker parked on a
  `context.Context` it created (or its own channel) survives `Close`/`Delete`/`Logout`
  unless the exact cancel/close that ends it is called there. A `stop()` helper whose
  only caller is a test is a leak, not a lifecycle: grep the call sites and confirm at
  least one is on a production path. Give the worker its own field (`messageCancel`)
  *and* call its stop in every teardown/replace path, or reuse the object's single
  context so one cancel stops everything the object owns.
- Prove a lifecycle claim by measurement, not by reading: start the object, tear it
  down, and assert `runtime.NumGoroutine()` returns to its baseline (alias the stdlib
  import if the package declares its own `runtime` type). "The code looks right" is not
  evidence that the goroutine stopped.
- Close a channel from the sender, and only from the sender. Closing from the
  receiver panics when a second sender writes.
- Prefer a buffered channel sized to the known work over an unbuffered one when the
  producer must not block. Unbuffered is correct only when rendezvous is the point.
- `errgroup.WithContext` gives you the first error and cancels the siblings — usually
  what fan-out work wants.
- Never mutate a map from two goroutines. `sync.Map` is for a specific read-heavy
  pattern, not a default; a `sync.Mutex` around a normal map is clearer.

```go
g, ctx := errgroup.WithContext(ctx)
g.SetLimit(8) // bound the fan-out; an unbounded one is an outage
for _, id := range ids {
    id := id
    g.Go(func() error { return process(ctx, id) })
}
return g.Wait()
```

## Errors

- Add context as the error crosses a boundary: `fmt.Errorf("charging order %s: %w", id, err)`.
  The chain should read as a path from cause to caller.
- Wrap with `%w` so `errors.Is` keeps working; use `%v` only when you are deliberately
  ending the chain.
- Define sentinel errors for conditions callers must branch on, and map them to
  transport status in one place. Do not let a `storage.ErrNotFound` reach the HTTP
  layer untyped and get string-matched.
- A wrapped error already says where it came from — do not repeat the function name
  in the message and again in the log line.
- Return early. An `else` after a `return` is indentation that hides the main path.

```go
var ErrNotFound = errors.New("order not found")

func (s *Store) ByID(ctx context.Context, id string) (Order, error) {
    var o Order
    err := s.pool.QueryRow(ctx, byIDSQL, id).Scan(&o.ID, &o.Total)
    if errors.Is(err, pgx.ErrNoRows) {
        return Order{}, fmt.Errorf("order %s: %w", id, ErrNotFound)
    }
    if err != nil {
        return Order{}, fmt.Errorf("querying order %s: %w", id, err)
    }
    return o, nil
}
```

## Resource lifecycle

- `defer` the close, immediately after the successful open, before the next fallible
  call. A `defer` written after a possible error is a leak the linter may not see.
- Check the error from `Close` on anything that flushes writes — a file, a buffered
  writer, a `csv.Writer`. A swallowed flush error loses data silently.
- A `defer` in a loop holds every resource until the function returns. Extract the
  body into a function when the loop opens files or rows.
- `rows.Close()` is implied by `rows.Err()`, but you must check `rows.Err()` after the
  loop — the last error surfaces there, not at `Scan`.

## Connection management

- One `*pgxpool.Pool` (or `*sql.DB`) per process, created at startup, closed on
  shutdown, injected — not opened per request.
- Size the pool against the database's `max_connections` divided by the number of
  running instances. A pool larger than that is a self-inflicted connection storm.
- Set `MaxConnLifetime` and `MaxConnIdleTime` so a rolling restart of the database
  does not strand connections.
- `Ping` at startup so a misconfigured DSN fails the process, not the first request.

## SQL and migrations

- Parameterised, always. `$1`-style placeholders; never `fmt.Sprintf` into SQL.
- One migration file per change, applied in order, named with a sortable prefix.
- Additive first: add a nullable column, backfill, then enforce. A `NOT NULL` added to
  a populated table in one statement locks it.
- Never edit an applied migration. If it was wrong, the fix is a new migration.
- Queries select explicit columns. `SELECT *` breaks when the schema moves and it
  pulls bytes the handler discards.

## Performance

- Measure before optimising. A benchmark (`go test -bench=. -benchmem`) or a
  `pprof` profile, not a hunch.
- The usual wins, in order: an index for the query, an N+1 collapsed into one query,
  a reduced allocation in the hot loop.
- `-race` in the test run for anything concurrent, and a benchmark to check the
  change did not cost more than the problem it solved. Do not add a cache to a path
  that is not measurably hot.
