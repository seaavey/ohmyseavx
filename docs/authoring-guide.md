# Authoring guide

How to write a skill for this repository that is actually useful. The validator
enforces structure; this document covers the part it cannot — whether the
instructions work when an agent reads them.

## The one-question test

Before writing anything, answer: **what problem does this skill solve, in one
sentence, without the word "and"?** If you cannot, the skill is two skills. Split it.

A skill that tries to cover "reviewing code and writing tests and managing releases"
does none of those well, because the agent cannot tell which behaviour to apply to
the task in front of it.

## Anatomy of a skill

```
skills/<category>/<skill-name>/
├── SKILL.md             Required. The instructions.
├── references/          Optional. Detail loaded only when needed.
├── scripts/             Optional. Deterministic work the agent should not re-derive.
└── assets/              Optional. Templates and fixtures.
```

The CLI installs the whole folder, so supporting files come along. But only
`SKILL.md` is read at activation time — see [Supporting files](#supporting-files).

## The frontmatter

```yaml
---
name: skill-name
description: One sentence on what it does and when an agent should use it.
---
```

Exactly two fields are read by the Skills CLI. `name` and `description` are the
skill's entire discovery surface: `description` is what shows up in `--list`, in
`skills find`, and in the agent's skill index. Treat it as a marketing line for a
machine reader.

| Field | Rule | Why |
| ----- | ---- | --- |
| `name` | Lowercase, digits, single hyphens. Must equal the folder name. ≤ 64 chars. | The CLI installs and the agent invokes by this value; a mismatch makes the skill unfindable under the name it reports. |
| `description` | Non-empty, ≥ 20 chars, no placeholder markers. | Empty or stub descriptions make the skill undiscoverable and imply it is finished. |

Do **not** add other fields. `metadata.internal: true` is the only supported
exception, used to hide a work-in-progress skill from normal discovery. Any other
custom field is inert — it implies behaviour that does not exist, which is exactly
the kind of slop this project exists to avoid.

### Writing a description that works

Weak — states a topic, gives no trigger:

```yaml
description: A guide about orchestration.
```

Strong — states the behaviour *and* the conditions that should activate it:

```yaml
description: Leads multi-step AI agent work end to end. Turns an objective into a task graph, delegates bounded subtasks to subagents, verifies every deliverable independently, resolves conflicting results, and reports what is actually done versus assumed. Use when a request spans several steps, tools, or domains, or when parallel agents would speed up or harden the work.
```

The trigger clause is the part most authors omit, and it is the part that decides
whether the skill fires on the right tasks.

## Section structure

Sections that earn their place, in roughly this order:

```markdown
# Skill Name

One or two sentences: the outcome, and the single most important rule.

## When to Use

The concrete situations that activate this skill — and, when it matters,
the ones that should not.

## Prerequisites

What must exist first: files, credentials, installed tools.
Delete this section when there is nothing to check.

## Instructions

1. Imperative steps, in execution order.
2. One action per step, so a failure points at one line.
3. Real paths, real commands, real flags.

## Rules

- One rule per line, each with the reason it exists.
- What to do when the happy path fails.
```

Add sections only when they carry weight. A skill does not need all five; a short
skill with three sections beats a padded one with seven.

## Writing the instructions

### Be imperative and specific

Weak:

```markdown
You should probably consider validating the frontmatter at some point.
```

Strong:

```markdown
Run `bun run validate`. It exits non-zero if the frontmatter is malformed.
```

The agent is a capable executor, not someone who needs encouragement. Verbs, not
hedges. Specific commands, not categories of action.

### One action per step

A step containing three actions cannot be partially followed, and when it fails you
cannot tell which part broke. Split it.

### Every command must be real

Run every command before publishing it. A plausible-looking flag that does not exist
turns the skill into a liability, because the agent will trust it and fail silently.
If you cannot verify a command in your environment, describe the outcome to achieve
instead of inventing the flag that achieves it.

### Handle the failure path

State what to do when the happy path fails. Skills that only describe success leave
the agent to improvise at exactly the moment improvisation is most expensive.

```markdown
- **A tool is missing** — try an equivalent tool, then ask. Never fabricate the
  result the missing tool would have produced.
```

### Respect the context budget

`SKILL.md` is loaded into the agent's context on activation. Every line competes
with the task. Cut filler, cut repeated points, cut anything the agent already knows:

- No "As an AI language model…"
- No restating the user's request back to them
- No motivational padding ("This is a powerful approach!")
- No explaining what Markdown or YAML is

If a rule needs its full reasoning spelled out, put the long version in
`references/` and keep a one-line rule in `SKILL.md`.

## Supporting files

Move detail out of `SKILL.md` when it is only needed conditionally:

- `references/<topic>.md` — deep detail, loaded only when the skill says to.
- `scripts/<name>.<ext>` — anything deterministic that should not be re-derived by
  a model: parsers, generators, calculators.

Rules for supporting files:

- Reference them by path from `SKILL.md`, so the agent knows they exist.
- Keep paths relative to the skill folder — links inside a skill must not escape it.
- Do not add a `SKILL.md` in a subfolder. The CLI stops at the first `SKILL.md` on a
  branch, so a nested one is unreachable and the validator rejects it.

```
skills/roles/my-skill/
├── SKILL.md                       # points at references/api.md
└── references/
    └── api.md                     # the full endpoint list
```

## Naming

- Lowercase, hyphen-separated: `seaavey-orchestrator`, not `SeaaveyOrchestrator`.
- Prefer `<owner>-<role>` for owned role packs (`seaavey-*`) and a plain noun phrase
  for domain skills (`changelog-writing`).
- Name the job, not the technology, unless the technology is the point.
- Keep it short enough to type in `--skill <name>`.

## Categories

The CLI does not care about categories — it walks three levels deep and installs by
`name`. Categories exist so humans can find things. Rules:

- Reuse an existing category when one fits. Add a new one only when a skill genuinely
  does not belong in any of them.
- Never nest past `skills/<category>/<name>/`. A fourth level stops being discovered.

## Quality bar

Before opening a pull request, confirm all of these:

- [ ] The problem is stated in one sentence, with no "and".
- [ ] `name` equals the folder name, and matches `^[a-z0-9]+(-[a-z0-9]+)*$`.
- [ ] `description` states what it does *and* when to use it.
- [ ] `bun run check` passes.
- [ ] `bun run list` shows the skill.
- [ ] The skill was installed into a temporary directory and appeared under the
      expected agent path.
- [ ] Every command in it was executed at least once.
- [ ] Failure modes are covered, not just the happy path.
- [ ] No filler, no invented flags, no placeholder text.
- [ ] The README skills table was updated.

## Common mistakes

| Mistake | Consequence |
| ------- | ----------- |
| Folder name ≠ `name` | The skill installs under a name that does not match its path; `bun run validate` fails. |
| Custom frontmatter fields | Inert. Readers assume behaviour the CLI does not implement. |
| A `SKILL.md` at the repository root | Shadows every nested skill; discovery returns one skill or none. |
| A `SKILL.md` inside `templates/` or `docs/` | Surfaces as an installable skill by default, with no flag. |
| Two skills with the same `name` | Only the first is installable; the rest are unreachable. |
| Nesting deeper than three levels under `skills/` | The skill is never discovered. |
| Placeholder description | Rejected by the validator and by review. |
| Describing steps instead of commanding them | The agent has to interpret, and will diverge from intent. |
| Unverified commands | Silent failure at run time — the worst kind. |

## Reviewing your own skill

Read it as if you had none of your context: could you produce the right result on
the first attempt from the file alone? If any step needs knowledge that is not in
the file, that knowledge either belongs in the file or the step needs rewriting.
