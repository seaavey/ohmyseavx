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
| `backend-engineer` | engineering | planned |
| `frontend-engineer` | engineering | planned |
| `full-stack-engineer` | engineering | planned |
| `researcher` | research | planned |

## Choosing a role

1. Match the **expected output**, not the topic. "Review this diff" is
   `code-reviewer`; "prove it works" is `qa-engineer`; "find the way in" is
   `security-reviewer`. The same change can call for two of them.
2. If two roles fit, split the task. One brief per role beats one brief asking for
   two verdicts.
3. If no role fits, the orchestrator does it directly. Do not shoehorn a task into a
   role whose output shape does not match.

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
