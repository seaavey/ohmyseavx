# API and database

Designing the two ends of a backend change: the HTTP contract and the schema it reads.
Pairs with [`go-engineering.md`](go-engineering.md) for the code and
[`testing-and-reliability.md`](testing-and-reliability.md) for proving it.

## API design

### Fit the existing surface

Read three neighbouring endpoints before writing one. Match:

- The route shape and naming — `/v1/orders/{id}` or `/orders/:id`, plural or singular.
- The error envelope — `{"error": {"code": ..., "message": ...}}` or a bare string.
- Pagination — cursor or offset, and which field carries the next page.
- The status codes in use, including which one this API returns for a validation
  failure (400 and 422 are both defensible; only one is this project's answer).

A consistent bad convention beats a new good one introduced by one endpoint.

### The contract

Write it down before implementing:

```text
GET /v1/orders/{id}

200  {"id": "...", "total_cents": 4200, "status": "paid", "created_at": "..."}
404  {"error": {"code": "not_found", "message": "order not found"}}
403  {"error": {"code": "forbidden", "message": "..."}}

Auth:    bearer; the order must belong to the caller
Limits:  none
```

Decide deliberately:

- **What is nullable** and what the client sees when it is — the field present and
  null, or absent. Pick one and keep it.
- **Money and time formats.** Integer minor units and RFC 3339 are the safe defaults;
  a float for money is a defect.
- **Idempotency** for anything that creates or charges. A retried POST must not create
  a second order; a client-supplied key is the usual mechanism.
- **What the status code means** for each failure class, and which are retryable.

### Validation

- Validate at the boundary, return a field-level error, and do not repeat the check in
  the service. Two validators drift and disagree.
- Reject unknown fields when the client is machine-generated; tolerate them when it is
  hand-written. Whichever, be consistent with the rest of the API.
- Bound every collection input. An endpoint that accepts an unbounded id list is a
  denial-of-service vector.

### Versioning and change

- Adding an optional field is compatible. Removing a field, tightening validation,
  changing a status code, or changing a type is breaking.
- Flag every breaking change explicitly in the delivery report; do not slip it in with
  a feature.
- If the API versions in the path, a breaking change goes to a new version. If it does
  not, the breaking change needs the caller updated in the same change.

## Data model and queries

### Schema

- Constraints are documentation that the database enforces. `NOT NULL`, `UNIQUE`,
  `CHECK`, and foreign keys go in the migration, not only in the Go struct.
- Name the index after the query it serves, and add it in the same migration as the
  query that needs it — otherwise the query ships and the index is a follow-up nobody
  remembers.
- Prefer a `timestamptz` for time, storing UTC. A naive `timestamp` is a timezone bug
  waiting for a support ticket.
- Store money as an integer type in minor units, or `numeric` — never `float`.

### The read-modify-write race

This is the most common backend correctness defect, and it passes every single-threaded
test:

```sql
-- Lost update: two requests read 100, both write 90, one decrement is gone.
SELECT balance FROM accounts WHERE id = $1;      -- both read 100
UPDATE accounts SET balance = $2 WHERE id = $1;  -- both write 90
```

Fix it in one of three ways, and pick the one the codebase already uses:

```sql
-- 1. Conditional write, no lock, no read
UPDATE accounts SET balance = balance - $2 WHERE id = $1 AND balance >= $2;
-- affected rows = 0 means insufficient funds; that is the check

-- 2. Lock the row for the duration of the transaction
SELECT balance FROM accounts WHERE id = $1 FOR UPDATE;

-- 3. Optimistic: a version column
UPDATE accounts SET balance = $2, version = version + 1
WHERE id = $1 AND version = $3;  -- 0 rows means someone else won; retry or 409
```

### Transactions

- The transaction wraps the smallest set of writes that must all happen or none do.
- Do not hold a transaction across an HTTP call to another service. The lock is held
  for the duration of a network timeout you do not control.
- `defer tx.Rollback(ctx)` immediately after `Begin`. After a successful `Commit` it
  returns an error the code ignores — that is expected, not a swallowed failure.
- A transaction that only reads usually does not need to be one unless it needs a
  consistent snapshot across statements.
- Deadlocks come from inconsistent lock ordering. If two transactions lock A and B in
  opposite orders, they will eventually deadlock under load. Order the writes.

```go
tx, err := pool.Begin(ctx)
if err != nil {
    return fmt.Errorf("begin: %w", err)
}
defer tx.Rollback(ctx) // no-op after a successful commit

if _, err := tx.Exec(ctx, debitSQL, from, amount); err != nil {
    return fmt.Errorf("debit %s: %w", from, err)
}
if _, err := tx.Exec(ctx, creditSQL, to, amount); err != nil {
    return fmt.Errorf("credit %s: %w", to, err)
}
if err := tx.Commit(ctx); err != nil {
    return fmt.Errorf("commit: %w", err)
}
```

### Isolation levels

The default (`READ COMMITTED` in PostgreSQL) is correct for most work. Raise it only
for a named anomaly:

| Anomaly | What it looks like | Level that prevents it |
| ------- | ------------------ | ---------------------- |
| Lost update | Two writers overwrite each other | `REPEATABLE READ` or a conditional write |
| Non-repeatable read | The same row read twice differs | `REPEATABLE READ` |
| Phantom read | A range query returns new rows mid-transaction | `SERIALIZABLE` |
| Write skew | Two transactions each check a condition the other violates | `SERIALIZABLE` |

`SERIALIZABLE` and `REPEATABLE READ` can fail with a serialization error and must be
retried. A retry loop that does not exist is a latent 500 under load.

### Migrations

- Additive, and one change per migration.
- For a new required column: add nullable → backfill in batches → add the constraint.
  A single `ALTER TABLE ... SET NOT NULL` on a large table locks it and takes the
  service down for the duration.
- Build an index `CONCURRENTLY` on a live table, and remember that it cannot run
  inside a transaction block.
- The down-migration is either written or explicitly declared impossible. "We will
  restore from backup" is a decision, not a plan, and someone should make it knowingly.

## Reviewing your own SQL

Before the change is done, read each new query and answer:

- Is every value a parameter?
- Does it have an index for its `WHERE` and `ORDER BY`? Confirm with `EXPLAIN` on
  realistic row counts, not on a seeded table of ten.
- Does it return a bounded number of rows?
- Does it hold a lock longer than it must?
- Does it access a column the caller is not authorized to see?
