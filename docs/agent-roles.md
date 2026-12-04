# Agent roles

The initial role architecture: what each role is for, and which blocks the
orchestrator hands to which role. The machine-readable catalog is
[`registry.json`](../skills/roles/seaavey-orchestrator/references/registry.json);
run `bun run catalog` to print it.

## Roles are instructions, not processes

A role is a `SKILL.md` that tells an agent how to work on one kind of task. It is not
a worker, a daemon, or a permission grant. Nothing here spawns an agent, and a role
does not confer any capability the environment lacks — if the environment has no
subagent mechanism, the orchestrator does the work directly and says so.

`status: planned` means the role is designed but not written. It has no skill file and
is not installable.

## The catalog

| Role | Category | Status | Maturity | Mission |
| ---- | -------- | ------ | -------- | ------- |
| `seaavey-orchestrator` | orchestration | implemented | stable | Own a multi-step request end to end and deliver a verified result |
| `code-reviewer` | quality | implemented | beta | Judge a change against its stated intent |
| `qa-engineer` | quality | implemented | beta | Establish whether the work behaves as specified |
| `security-reviewer` | quality | implemented | beta | Find exploitable weaknesses and rank them |
| `backend-engineer` | engineering | planned | — | Server-side behaviour: data, APIs, background work |
| `frontend-engineer` | engineering | planned | — | User-facing interfaces and their state |
| `full-stack-engineer` | engineering | planned | — | A thin vertical slice across a boundary |
| `researcher` | research | planned | — | An open question answered from sources |

## Why the implemented set is these four

The orchestrator is the entry point. The three quality roles exist because
**verification is the part that fails silently**: work gets reported as done without
being checked, and nothing catches it. Each owns a distinct verdict:

- `code-reviewer` — "is this change correct against its intent?"
- `qa-engineer` — "does it actually behave as specified?"
- `security-reviewer` — "can this be exploited?"

They are different questions, answered by different procedures, and combining them
into one role produces vague output for all three. All three are `beta` because their
output shape may still tighten with use.

## Why the engineering and research roles are planned

A role earns its place by owning a procedure an agent would otherwise improvise. The
engineering roles currently would mostly restate general good practice, and the
quality roles already cover reviewing and verifying their output. Writing them now
would add installable files whose content adds nothing over the reviewer roles — the
placeholder-role failure this project exists to avoid.

They become useful once the collection targets specific stacks (a runtime's idioms,
its tooling, its common defects), at which point each has real procedure to encode.
Until then their registry entries stay `planned`, which is why the registry validator
refuses an `implemented` role whose skill file does not exist.

## Composition

```text
                   seaavey-orchestrator
              (owns the request, task graph, report)
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
   code-reviewer       qa-engineer       security-reviewer
   (correctness)      (behaviour)          (exploitability)
```

The orchestrator delegates; the quality roles produce verdicts; the orchestrator
verifies and owns the final result. A quality role never approves its own producer's
work as a substitute for the orchestrator's verification.

## Adding a role

Write the skill, add the registry entry with `status: "implemented"` and a `maturity`,
then run `bun run check` and `bun run catalog`. See
[`governance.md`](governance.md) for the standards the role must meet.
