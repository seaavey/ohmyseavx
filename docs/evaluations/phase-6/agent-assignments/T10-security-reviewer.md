# Assignment — security-reviewer / T10

**Input:** the integrated tree, the handler diff, and the route table.

## Objective

Answer four questions with evidence:

1. Did the change alter who can read this endpoint?
2. Does any new field expose data about a tenant, device, or person?
3. Can a client influence the new values (input validation at the boundary)?
4. Does the client now trust a server-provided verdict in a way that grants authority?

## Rules

- Findings need severity, evidence, and disposition.
- If the answer to a question is "unchanged", say which line/route proves it.
- Do not propose hardening outside the feature's scope; the repository's CSP, metrics and
  alerting gaps are already recorded in `docs/wiki/Known-Limitations.md` and are not part
  of this task.

## Deliverable

`../reports/T10-security-review.md`.
