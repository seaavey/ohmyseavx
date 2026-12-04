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
| `backend-engineer` | engineering | implemented | experimental | Implement server-side change in an existing codebase |
| `frontend-engineer` | engineering | implemented | experimental | Implement user-facing change in an existing web frontend |
| `code-reviewer` | quality | implemented | beta | Judge a change against its stated intent |
| `qa-engineer` | quality | implemented | beta | Establish whether the work behaves as specified |
| `security-reviewer` | quality | implemented | beta | Find exploitable weaknesses and rank them |
| `full-stack-engineer` | engineering | planned | — | A thin vertical slice across a boundary |
| `researcher` | research | planned | — | An open question answered from sources |

## The three groups

| Group | Roles | Owns |
| ----- | ----- | ---- |
| Build | `backend-engineer`, `frontend-engineer` | Producing a working, tested change |
| Verify | `code-reviewer`, `qa-engineer`, `security-reviewer` | Three distinct verdicts on that change |
| Lead | `seaavey-orchestrator` | The task graph, the seam, the final report |

The split is deliberate: **a builder never signs off on its own work.** The
engineering roles implement and hand over; the quality roles judge; the orchestrator
owns the result. A role that both builds and approves would collapse the check that
makes the collection worth installing.

### Why the engineering roles are experimental

Their procedures are complete and their expected output is defined, but they are newer
than the quality roles and their report shape has not been settled by repeated use.
`experimental` says exactly that — usable, expected to tighten — rather than
`stable`, which would be a claim the use history does not support.

### Why these two, and not the rest

`backend-engineer` and `frontend-engineer` were built first because each encodes a
real procedure an agent otherwise improvises: reconnaissance before change, a contract
before code, four build states, keyboard operability, test levels chosen by the bug
they must catch. Both encode *how to decide*, not general good practice.

`full-stack-engineer` stays planned: it is a slice across the boundary, and with both
ends now implemented the orchestrator can compose them directly, which is the same
work with a clearer seam. `researcher` stays planned because no task in this
collection yet needs it. Adding either as a file today would produce an installable
skill with nothing in it the other roles do not already cover.

## Composition

```text
                       seaavey-orchestrator
                  (owns the request, task graph, report)
                                │
      ┌─────────────────────────┼─────────────────────────┐
      │                         │                         │
  BUILD                     VERIFY                     LEAD
      │                         │
 ┌────┴─────┐      ┌──────────┼──────────┐
 │          │      │          │          │
backend-  frontend- code-     qa-       security-
engineer  engineer reviewer  engineer  reviewer
(server)  (browser) (correct) (behaviour)(exploit)
```

The orchestrator delegates; the engineers implement; the quality roles produce
verdicts; the orchestrator verifies and owns the final result. Neither the engineers
nor the quality roles approve their own work — that check belongs to a different role
every time.

## Delegating across the seam

When a change touches both ends, the contract is settled and written down **before**
either engineer starts, and one side owns the shared type. The orchestrator verifies
the seam itself by running the client against the server. The full procedure is in
[`agent-registry.md`](../skills/roles/seaavey-orchestrator/references/agent-registry.md#delegating-to-both-the-contract-first).

## Adding a role

Write the skill, add the registry entry with `status: "implemented"` and a `maturity`,
then run `bun run check` and `bun run catalog`. See
[`governance.md`](governance.md) for the standards the role must meet.
