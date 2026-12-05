# Evaluations

Evaluation records for the engineering roles, kept in Git as reproducible JSON and
Markdown. There is no database and no external service: a run is a file, and the
history is the diff.

## The pieces

| Artifact | Holds | Written by |
| -------- | ----- | ---------- |
| [`scripts/eval-scenarios.json`](../../scripts/eval-scenarios.json) | The scenario definitions: id, role, intent, pass criteria, fail criteria | Humans, versioned |
| [`runs/<run-id>.json`](runs/) | One execution: criterion-level verdicts, commands, review, runtime metadata | `bun run eval` writers |
| [`phase-4.md`](phase-4.md) | The Phase 4 campaign narrative — **immutable historical record** | Frozen |
| [`phase-5.md`](phase-5.md) | The Phase 5 campaign narrative | Current |

The scenario definitions and the runs are deliberately separate. A scenario's
acceptance criteria can be refined; a past run keeps the criteria it was actually
scored against, so editing a definition never rewrites history.

## Run record

One file per execution, `runs/<run-id>.json`. The `run_id` is unique across every
file; the validator rejects a duplicate, so a run cannot silently overwrite another.

```jsonc
{
  "run_id": "phase5-fe4-wabot-a3be67e-r1",
  "phase": 5,
  "campaign": "phase-5",
  "round": 1,
  "role": "frontend-engineer",
  "scenario_id": "fe-accessibility",
  "target": {
    "repository": "seaavey/WABot-SaaS",
    "codebase": "wabot-saas",
    "primary": true,
    "base_commit": "a3be67e"
  },
  "environment": { "bun": "1.4.4", "node": "26.13.0", "os": "linux" },
  "runtime": {
    "model": "tokenharbor/deepseek-v4.1-flash:free",
    "provider": "custom:SeavxRouter",
    "skill_activated": ["frontend-engineer"]
  },
  "criteria": [
    { "kind": "pass", "criterion": "…", "verdict": "PASS", "evidence": "…" }
  ],
  "commands": [{ "command": "…", "result": "…" }],
  "review": { "reviewer_roles": ["code-reviewer"], "findings": [] },
  "result": "PASS",
  "artifacts": ["docs/evaluations/phase-5.md#fe4"]
}
```

`result` and every criterion `verdict` are one of **PASS**, **FAIL**, **NOT_TESTED**,
**BLOCKED**. Only PASS counts toward maturity. A run with any criterion not PASS has a
`result` that is not PASS, and the report says why.

## What `bun run eval` checks

- Every `runs/*.json` parses, has a unique `run_id`, and a valid `result`/verdict enum.
- Its `scenario_id` exists in the scenario registry.
- Criterion completeness: the run carries one verdict per pass criterion and one per
  fail criterion of its scenario (by count; a wording change is a warning, a missing
  criterion is an error).
- Every criterion has non-empty `evidence`.
- `runtime.model` and `runtime.provider` are present (cross-model metadata).
- A run against a non-primary codebase names `repository` and `base_commit`.
- `phase-4.md` still exists, so a later campaign cannot drop the historical record.

It does not score anything. Scoring is done by an agent or a human against a real
task, following [`../role-evaluation.md`](../role-evaluation.md).
