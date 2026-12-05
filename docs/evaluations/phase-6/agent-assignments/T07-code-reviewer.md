# Assignment — code-reviewer / T07

**Input:** the integrated tree at `/tmp/phase6/integration` and both patches in
`../evidence/`.
**Contract:** [`../feature-contract.md`](../feature-contract.md).

## Objective

Judge the integrated change against the contract: correctness, scope compliance, error
handling, maintainability, regression risk, unnecessary dependencies.

## Rules

- Review only. Do not edit the integration tree; every finding gets a disposition.
- Check scope against the contract's ownership table, not against what the agent claimed.
- A finding without evidence (file:line, command, or diff hunk) is not a finding.
- State plainly that the review is a sequential self-review, not an independent review.

## Deliverable

`../reports/T07-code-review.md` with findings as
`severity / finding / evidence / disposition`.
