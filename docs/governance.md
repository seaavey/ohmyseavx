# Governance

The rules that keep this repository consistent as it grows: how skills and roles are
named and written, how they mature, and how they are reviewed, deprecated, and
removed. Everything here is enforceable by `bun run check` or by review — no rule
that nothing checks.

## Scope

Two kinds of artifact:

- **Skills** — installable units under `skills/`, each a `SKILL.md` plus optional
  `references/`, `scripts/`, `assets/`.
- **Roles** — skills that describe an agent role, listed in a
  `references/registry.json`. A role is a skill with a registry entry; it is not a
  separate mechanism.

Both are instructional artifacts. Neither spawns, schedules, or persists anything.

## Naming conventions

| Thing | Rule | Example |
| ----- | ---- | ------- |
| Skill and role name | Lowercase, digits, single hyphens; equals the folder name; ≤ 64 chars | `code-reviewer` |
| Owned role pack | `<owner>-<role>` | `seaavey-orchestrator` |
| Category folder | Lowercase, hyphenated, one level; never nested past `skills/<category>/<name>/` | `roles`, `tooling` |
| Reference file | Lowercase, hyphenated `.md`, named by topic | `task-lifecycle.md` |
| Registry id | Same as the role name | `qa-engineer` |

A name that does not satisfy the skill rules fails `bun run validate`.

## Role authoring standards

A role becomes `implemented` only when all of these hold:

1. `SKILL.md` exists and passes validation, with a `description` that states what the
   role does **and** when to use it.
2. It defines, in plain terms, what the role is accountable for, and the single rule
   that matters most.
3. It states what the role must **not** do, and its boundaries.
4. It names its expected input and output.
5. Its registry entry has every required field and its `status` matches reality.
6. It never claims a capability the environment does not provide. "Can dispatch
   subagents" is only true where a subagent mechanism actually exists.

A role that cannot meet these is not added. An empty role file is worse than a
missing one, because it looks installable.

## Maturity levels

| Level | Means | Moves up when |
| ----- | ----- | ------------- |
| `experimental` | Usable, expected to change; the instructions may be wrong | It has been used on a real task without a correctness problem |
| `beta` | Works, but the shape of its output may still change | It has been used more than once and its output format has stopped changing |
| `stable` | Instructions and output shape are relied on | — |
| `deprecated` | Kept for compatibility; a replacement exists or removal is planned | Removed once its replacement is stable and a release has passed |

Maturity is recorded in the role's registry entry. A `planned` role has no maturity —
it has no skill file.

## Reference management

- A skill may ship `references/<topic>.md`, `scripts/<name>.<ext>`, `assets/`.
- Every relative link inside a skill must resolve **within that skill's folder**.
  Skills install as standalone directories, so a link that reaches outside the folder
  breaks when installed. `bun run validate` treats an escaping link as an error.
- `SKILL.md` is the entry point and must say **when** to read each reference. A
  reference nothing points at is dead weight; fold its content into `SKILL.md` or
  remove it.
- Do not duplicate content across references. One topic, one file.
- Never add a `SKILL.md` inside a subfolder — the CLI stops at the first one on a
  branch, and the nested file would be unreachable.

## Versioning

- The repository follows semantic versioning for its own tooling and conventions.
- A change to a skill's **output contract** (what a consumer parses) is breaking and
  gets a maturity review.
- Adding a reference or clarifying wording is not breaking.
- Every skill and role carries at least one commit that explains *why* it exists; the
  git history is the changelog.

## Review and approval

Every pull request that touches a skill must pass, at minimum:

1. `bun run check` — typecheck, structure, naming, links, registry consistency.
2. `bun run test` — every skill discovers and installs, and installation is read-only.
3. CI — the same two, on push and on pull request.

A review additionally confirms, by reading:

- the `description` triggers the skill on the right tasks and not the wrong ones;
- every command in the skill was actually run;
- the failure path is addressed, not just the happy path;
- no claim describes a capability the environment does not have;
- the registry entry matches the skill, and its `status` is honest.

CI passing is necessary, not sufficient. A skill that installs correctly but
instructs the agent badly still fails review.

## Deprecation and removal

1. Mark the role `deprecated` in the registry and open its `SKILL.md` with a one-line
   notice naming the replacement.
2. Add the replacement before removing the original. Consumers need a migration path.
3. Keep the deprecated skill for at least one release, then remove it and its registry
   entry in the same commit.
4. Record why in the commit message; the history is the record.

Never remove a skill published to consumers without deprecating it first.

## Contribution workflow

1. Branch from `main` (`feat/<name>`, `fix/<what>`, `docs/<what>`).
2. Add or edit the skill, and its registry entry if it is a role.
3. Run `bun run check` and `bun run test`. Both must pass.
4. Update the catalog table in `README.md` between the `<!-- SKILLS:START -->` and
   `<!-- SKILLS:END -->` markers.
5. Open a pull request against `main`, describing the problem the skill solves and
   pasting the output of `bun run test`.
6. One focused skill or fix per pull request.

See [`CONTRIBUTING.md`](../CONTRIBUTING.md) for the contributor-facing version.

## Compatibility

Every rule here exists to keep `bunx skills add seaavey/ohmyseavx` working. If a
governance rule would require a layout the Skills CLI does not support, the CLI wins
and the rule is wrong. The verified discovery rules are in
[`architecture.md`](architecture.md).
