---
name: vercel-skills-cli
description: Publish and maintain a repository of agent skills for the Vercel Skills CLI. Covers repository discovery rules, SKILL.md metadata, authoring conventions, dependency-free validation, and installation testing. Use when building or reviewing a skills repo, when a skill is missing from `skills add --list`, or when a skill installs under the wrong name.
---

# Publishing skills with the Vercel Skills CLI

How to build a repository that other people install with
`bunx skills add <owner>/<repo>` — and the discovery rules the CLI applies before
anything is installable. The rules here were established by running the real CLI
against throwaway fixtures, not read from documentation prose. Several layouts that
look correct are silently unpublished or shadowed.

## When to Use

- Creating or maintaining a repository that publishes agent skills.
- A skill does not appear in `bunx skills add . --list`, or appears under an
  unexpected name.
- Writing a validator or a CI check for a skills repository.

Skip this for repositories that only *consume* skills via `skills add`, and for the
`SKILL.md` format itself (see the `writing-skills` skill).

## The CLI

The CLI is `skills`, published on npm, documented at
[`vercel-labs/skills`](https://github.com/vercel-labs/skills). Run it with the
project's package runner.

**Requirements:** Node.js 22.20 or newer. Run it with any package runner —
`bunx` is used here, `npx` is equivalent.

```bash
bunx skills add <owner>/<repo>        # install skills from a repo or local path
bunx skills add . --list              # list skills in the current directory
bunx skills add ./path --skill <name> -a claude-code -y   # non-interactive install
bunx skills use <owner>/<repo>@<name> # print a skill's prompt without installing
bunx skills find [query]              # search the public directory
bunx skills list                      # show what is installed
bunx skills remove [skills...]        # uninstall
bunx skills update [skills...]        # update to the latest version
bunx skills init [name]               # scaffold a SKILL.md
bunx skills install                   # restore from skills-lock.json
```

Common `add` options: `-l/--list` (list only), `-s/--skill <name>` (target skills,
`'*'` for all), `-a/--agent <name>` (target agent, `'*'` for all, repeatable),
`-g/--global` (user-level instead of project), `-y/--yes` (no prompts — required in
CI), `--copy` (copy instead of symlink), `--all`, `--full-depth`, `--json`.

Option sets change between versions — confirm with `bunx skills --help` before
relying on a flag.

## Repository discovery rules

The CLI searches a fixed list of container directories. The relevant one for a
publisher is the repo-level **`skills/`**. Each container directory is walked up to
**three levels deep**. Verified behaviour:

| Layout in the repo | CLI reports |
| ------------------ | ----------- |
| `skills/<name>/SKILL.md` | 1 skill |
| `skills/<category>/<name>/SKILL.md` | 1 skill |
| `skills/<category>/<category>/<name>/SKILL.md` | 1 skill — the maximum depth |
| `skills/a/b/c/d/SKILL.md` (4 levels) | 0 skills — over the depth limit |
| `SKILL.md` at the repo root, plus nested skills | only the root skill — **it shadows the entire `skills/` tree** |
| `skills/SKILL.md` | **published** as a skill — looks like a stray file but ships to users |
| `skills/a/SKILL.md` + `skills/a/b/SKILL.md` | only `a` — the shallower skill shadows the nested one |
| `templates/SKILL.md` or `docs/SKILL.md` | **published by default**, with no flag |

Consequences that matter:

- **Never put a `SKILL.md` at the repository root.** It silently unpublishes every
  skill under `skills/`.
- **The default search reaches `templates/` and `docs/`.** `--full-depth` widens the
  search, it does not enable it. Name a template `SKILL.template.md`, never
  `SKILL.md`.
- The three-level limit is applied **only when at least one skill is found in a
  standard location**. With no standard skill present, the CLI falls back to a full
  recursive search — so a too-deep skill appears to work in an otherwise-empty repo
  and then breaks once a normal skill is added.
- A directory of loose files with no `SKILL.md` under `skills/` is quietly skipped.
  Keep non-skill content out of `skills/`.

## SKILL.md metadata

```markdown
---
name: my-skill
description: What it does, and when an agent should use it.
---

# My Skill

Instructions the agent follows when the skill activates.
```

- Exactly two fields are read by the CLI: `name` and `description`. Anything else
  is inert — it implies behaviour the CLI does not implement.
- `metadata.internal: true` is the one supported exception; it hides the skill from
  normal discovery unless `INSTALL_INTERNAL_SKILLS=1` is set.
- **Installation and invocation key off `name`, not the folder path.** Keep the
  folder name equal to `name`, or the skill installs under a name that does not
  match its path.
- Names must be lowercase, hyphen-separated: `^[a-z0-9]+(-[a-z0-9]+)*$`.
- Duplicate `name` values: only the first skill found is kept. The rest are
  unreachable.

## Authoring conventions

- **One skill, one problem.** If the purpose needs the word "and", it is two skills.
- **`description` is the discovery surface.** State what it does *and* the
  conditions that should activate it — the trigger clause is what makes the skill
  fire on the right tasks.
- **Imperative steps in execution order**, one action per step, so a failure points
  at one line.
- **Every command must be real.** Run each one before publishing; a plausible flag
  that does not exist makes the skill fail silently.
- **Cover the failure path** — what to do when a tool is missing or a step fails.
- Keep supporting detail in `references/` and deterministic work in `scripts/`, and
  reference them by path from `SKILL.md`. Supporting files are installed alongside
  it.

## Validation and installation testing

A validator that parses files is **not** proof the CLI installs them. Enforce both.

Enforce structurally — these checks catch every failure mode above:

- frontmatter opens with `---` on its own line and closes correctly;
- non-empty `name` and `description`;
- `name` matches `^[a-z0-9]+(-[a-z0-9]+)*$` and the folder equals it;
- names are unique across the repo;
- the body after frontmatter is not empty;
- no `SKILL.md` at the repo root or directly inside `skills/`;
- no `SKILL.md` shadowed by another `SKILL.md`;
- no stray directory under `skills/`.

Parse frontmatter with the runtime's built-in YAML support. With Bun,
`Bun.YAML.parse` needs no dependency. Split the frontmatter by locating the `---`
delimiters directly — never `split("---")` on the whole file, because Markdown
bodies legitimately contain horizontal rules. Normalise CRLF and strip a leading
BOM before checking the opening delimiter, and wrap the parse in a `try/catch`: an
unquoted colon in a description throws, and that should be a validation error, not
a stack trace.

Then prove installability, in CI and locally:

```bash
bunx skills add . --list | grep -q "<skill-name>"   # every published name is discovered
tmp="$(mktemp -d)" && cd "$tmp"
bunx skills add /path/to/repo --skill <skill-name> -a claude-code -y </dev/null
test -f .claude/skills/<skill-name>/SKILL.md        # installed at the expected path
```

`-y` is required in CI: without it the CLI waits for an agent selection that no one
can answer. After installing, confirm the source repository is unchanged — install
must not write into it.

## Pitfalls

- **A root `SKILL.md` silently unpublishes everything.** It is the highest-impact
  mistake in this format and nothing warns you.
- **`templates/SKILL.md` ships to users** unless every consumer passes `--full-depth`
  off, which is not a thing — the default search already reaches it.
- **A validator passing is not a CLI passing.** The validator reads files; the CLI
  decides what installs. Test both.
- **`entries.every(...)` is `true` for an empty array**, so an empty directory can be
  misread as "only subdirectories". Check the length first.
- **Git cannot track empty directories**, so a "no empty directory" check only
  catches local scratch dirs. Keep it anyway — it flags a directory the author
  believes is populated.
- **Options vary by CLI version** — verify against `bunx skills --help`.
- **The CLI detects your installed agents** and, in a non-interactive shell, picks
  one. Pass `-a` explicitly when the target agent matters.

## References

- [Skills CLI repository](https://github.com/vercel-labs/skills) — README and source
- [CLI reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md) — every command and option
- [Creating skills](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md) — frontmatter and discovery rules
- [Supported agents](https://github.com/vercel-labs/skills/blob/main/docs/agents.md) — agent names and install paths
- [skills.sh](https://skills.sh) — the public skills directory
- [Agent Skills specification](https://agentskills.io) — the open format
