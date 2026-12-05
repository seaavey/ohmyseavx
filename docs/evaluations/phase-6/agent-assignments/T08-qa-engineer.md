# Assignment — qa-engineer / T08 + T09

**Input:** the integrated tree at `/tmp/phase6/integration`.
**Contract:** [`../feature-contract.md`](../feature-contract.md).

## Objective

Two jobs.

**T08 — verify acceptance.** Give each of contract §10's eight criteria a verdict backed
by a command and its output. Exercise happy path, `never`, `stale`, missing worker, and a
health response without the new fields.

**T09 — failure experiments.** In isolated copies only, prove the pipeline detects three
failures:

| Case | Setup | What must happen |
| ---- | ----- | ---------------- |
| A. Contract mismatch | Change the JSON field name on one side only, in a copy | The contract check (backend/frontend field comparison) fails and names the mismatched field |
| B. Incomplete builder deliverable | Apply only the backend patch, or remove a required behaviour, in a copy | The acceptance check fails; the incomplete deliverable is not reported as done |
| C. Integration regression | Reintroduce the hardcoded `tone="success"` / constant status in a copy | The added test for the behaviour fails |

## Rules

- Never run these experiments in the integration tree or the main clone.
- Capture the exact command and output for each case.
- A failure experiment passes only when the failure was **detected** and the handling
  recorded. Report `NOT TESTED` if it could not be reproduced.

## Deliverables

`../reports/T08-qa.md` and `../failures/A-contract-mismatch.md`,
`../failures/B-incomplete-deliverable.md`, `../failures/C-regression.md`.
