# Agent registry

Which roles the orchestrator can delegate to, what each one owns, and how to read a
role record without over-reading it.

The canonical data is [`registry.json`](registry.json), beside this file, so it ships
with the skill and travels with it when installed. This file explains how to use it.
`bun run validate` checks it against the repository; `bun run catalog` prints it.

## Identity is not capability

A role record describes **how a role works and what it is accountable for**. It does
not describe what the environment can do.

- `mission` — the outcome the role exists to produce.
- `responsibilities` — outcomes the role owns.
- `capabilities` — what the role knows how to do. Competence, not permissions.
- `constraints` — what the role must not do.
- `status` — `implemented` (a matching skill exists) or `planned` (designed, no skill).
- `maturity` — `experimental` to `deprecated` for implemented roles.

Nothing in a role record grants a tool, a permission, or an ability to spawn or
schedule anything. A role is instructions, not a process. Do not read "Backend
Engineer" as "this environment can run a backend build" — check whether the tooling
exists, and report it as missing if it does not.

Read the roster from `registry.json` rather than from a copy in prose; the table
below is a summary and the JSON is authoritative.

| Role | Category | Status |
| ---- | -------- | ------ |
| `seaavey-orchestrator` | orchestration | implemented |
| `code-reviewer` | quality | implemented |
| `qa-engineer` | quality | implemented |
| `security-reviewer` | quality | implemented |
| `backend-engineer` | engineering | implemented (experimental) |
| `frontend-engineer` | engineering | implemented (experimental) |
| `full-stack-engineer` | engineering | planned |
| `researcher` | research | planned |

The two engineering roles are `experimental`: their procedures are written and their
work is verified like any other, but they have not been used enough for their output
shape to be relied on. Delegate to them normally; expect the report format to tighten.

## Choosing a role

1. Match the **expected output**, not the topic. "Review this diff" is
   `code-reviewer`; "prove it works" is `qa-engineer`; "find the way in" is
   `security-reviewer`; "make it work" is the engineer whose surface the change lands
   on. The same change can call for several.
2. If two roles fit, split the task. One brief per role beats one brief asking for
   two verdicts.
3. If no role fits, the orchestrator does it directly. Do not shoehorn a task into a
   role whose output shape does not match.

### Picking between the engineers

- **Server-side change** — an endpoint, a query, a migration, a job, a concurrency or
  transaction defect → `backend-engineer`.
- **Browser-side change** — a component, a page, a form, layout, client state,
  accessibility → `frontend-engineer`.
- **Both** — a feature that changes an API contract *and* consumes it. Run them when
  the contract is **settled and written down**, never before: two agents inventing
  half a contract each produce two halves that disagree, and the seam is where the bug
  lands.

### Delegating to both: the contract first

1. Fix the contract before splitting the work — the route, the request and response
   shape, the status codes, the error envelope. Write it in the brief for both.
2. Give one side ownership of the contract file. A shared type or schema has **one**
   author; the other reads it.
3. Brief each with what the other is doing, so neither builds against a guess.
4. Verify the seam yourself: run the client against the server, or run the contract
   test. Each half passing its own tests is not evidence that they agree.

### Preventing conflicting changes

Two engineers on one repository conflict in predictable ways:

- **The same file.** Do not give two subagents the same file, even for different
  concerns. Sequence them, or split the file along the boundary first.
- **The same shared abstraction** — a client, a type, a helper, a component. One
  writer; everyone else adapts.
- **Formatting churn.** A subagent that reformats untouched files hides its real diff.
  Brief it to change only the files in scope.
- **Overlapping migrations.** One migration per change, and only one writer for the
  migration directory at a time.

When a conflict is unavoidable, sequence the work rather than running it in parallel
and merging by hand — the merge is where a correct change gets silently reverted.

## Planned roles

`status: "planned"` means the role is designed but has **no skill file**. It is not
installable and must not be presented as available. When a task calls for a planned
role:

- say the role is not implemented yet, in one line;
- do the work directly under the orchestrator, applying the quality gates; or
- decline if the missing role is the point of the request.

Never delegate to a planned role, and never claim its work was done by it.

## Adding a role

Three steps, in order: write the skill, add the registry entry here, run
`bun run check`. The standards a new role must meet are in the repository's
`docs/governance.md`.
