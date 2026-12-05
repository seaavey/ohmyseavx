# Architecture

How this repository is put together, and why each decision was made the way it was.

## Design constraints

Three constraints shape everything else:

1. **The product is Markdown.** Skills are instructions an agent reads. There is
   nothing to compile, bundle, or ship as a binary artifact.
2. **Discovery is owned by the Skills CLI.** We cannot introduce our own
   conventions for where skills live — a skill the CLI does not find does not exist.
3. **Zero runtime dependencies.** Tooling runs on Bun, and uses only what Bun
   already provides. A contributor should be able to clone and validate in one
   second without a lockfile resolving a dependency tree.

## How the Skills CLI finds skills

Verified against the official documentation and the installed CLI
([`docs/creating-skills.md`](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md)):

- The CLI searches a fixed list of container directories. For a repository like
  this one, the relevant entry is the root-level **`skills/`**.
- Each container directory is walked **up to three levels deep**, covering both
  flat (`skills/<name>/SKILL.md`) and catalog layouts
  (`skills/<category>/<name>/SKILL.md` and
  `skills/<category>/<category>/<name>/SKILL.md`).
- **A `SKILL.md` at the repository root shadows the entire `skills/` tree.** This
  is the most dangerous rule here and it is not obvious from the documentation: a
  root-level `SKILL.md` is published as the one and only skill, and every skill
  under `skills/` silently disappears from discovery.
- A `SKILL.md` sitting **directly inside a container directory** (`skills/SKILL.md`)
  is published as a skill too. It reads like a stray file but ships to consumers.
- Skills are **installed and invoked by the frontmatter `name`**, not by their path.
  The folder name is a convention we enforce so that the repository stays
  navigable, but the CLI keys off `name`.
- If two skills share a `name`, **only the first one found is kept** — the other
  becomes unreachable, which is why duplicate names are a hard error.
- The **default search also reaches `templates/` and `docs/`.** A file named exactly
  `SKILL.md` in either is advertised as installable *without* any flag. `--full-depth`
  widens the search further rather than enabling it. This is why the template here is
  called `SKILL.template.md`.

### Verified discovery behaviour

These were established by running the real CLI against throwaway fixtures, not by
reading the documentation alone (`bunx skills add . --list`, Bun 1.4.4, December
2026). The comments in `scripts/validate-skills.ts` cite the same probes.

| Layout | CLI reports | Note |
| ------ | ----------- | ---- |
| `skills/<name>/SKILL.md` | 1 skill | Flat layout. |
| `skills/<cat>/<name>/SKILL.md` | 1 skill | This repository's layout. |
| `skills/<cat>/<cat>/<name>/SKILL.md` | 1 skill | Three levels — the maximum. |
| `skills/a/b/c/d/SKILL.md` | 0 skills | Four levels exceeds the depth limit. |
| `SKILL.md` + `skills/nested/SKILL.md` | 1 skill (the root one) | Root shadows the whole `skills/` tree. |
| `skills/SKILL.md` + `skills/x/s/SKILL.md` | 2 skills | A container-level `SKILL.md` is published. |
| `skills/a/SKILL.md` + `skills/a/b/SKILL.md` | 1 skill (`a`) | The shallower skill shadows the nested one. |
| `templates/SKILL.md` (default flags) | published | Not gated behind `--full-depth`. |

One consequence worth stating plainly: the three-level depth limit is applied
**only when at least one skill is found in a standard location**. If none is found,
the CLI falls back to a recursive search. The validator models the standard case and
reports a deeper skill as undiscovered, because that is what happens in any
repository that publishes skills normally.

`skills/roles/seaavey-orchestrator/SKILL.md` sits at exactly two levels below
`skills/`, inside the depth limit, with no shadowing file above it.

## Directory layout

```text
ohmyseavx/
├── README.md              Entry point: what this is, how to install it
├── AGENTS.md              Rules for AI agents maintaining this repo
├── CONTRIBUTING.md        Rules for humans contributing
├── package.json           Bun scripts; two type-only dev dependencies
├── tsconfig.json          Typecheck config, scoped to scripts/
├── docs/                  Human documentation (not discoverable by the CLI)
├── skills/                Discoverable skills — the product
│   ├── roles/             Category: agent roles
│   │                      orchestrator, 2 engineering, 3 quality
│   │                      each role may carry references/ with its procedures
│   ├── tooling/           Category: tooling and ecosystem skills
│   └── workflows/         Category: processes that compose several roles
├── templates/             Starting points (explicitly kept out of skills/)
├── scripts/               Bun tooling: validate, catalog, test, name listing
└── .github/workflows/     CI
```

### Why `skills/<category>/<name>/` and not `skills/<name>/`

The CLI supports both. The category level costs nothing and buys readability: as
the collection grows past a handful of skills, `skills/roles/`, `skills/review/`,
and `skills/research/` tell a contributor where a new skill belongs. Three levels
is the CLI's limit, so `skills/<category>/<name>/` is as deep as this layout can go
— a further nesting level would stop being discovered.

`roles/` holds the orchestrator; `tooling/` holds the Skills CLI guide. Categories
are navigation aids, not namespaces: they do not affect installation, and renaming
a category does not break consumers.

### Why `templates/` sits outside `skills/`

The tempting shortcut is `skills/template/SKILL.md`, which the CLI would then
advertise as an installable skill. It is not one. Templates and documentation live
outside the discovery root and are named so they cannot be mistaken for skills
(`SKILL.template.md`, not `SKILL.md`).

### Why no `SKILL.md` may exist in `docs/` or `templates/`

This is not a style preference. The CLI's **default** search reaches those
directories: a `templates/SKILL.md` was published in the default `--list` output
during testing, with no flags involved. `--full-depth` does not enable that search,
it widens it. The naming (`SKILL.template.md`) is the only thing standing between a
template and an accidental public skill, and it is verified by a check in
`scripts/validate-skills.ts`.

## Tooling

### `scripts/validate-skills.ts`

The enforcement point for the structural rules. It walks `skills/` with the same
depth limit the CLI uses, parses frontmatter with `Bun.YAML.parse` (built in — no
YAML dependency), and checks:

| Check | Failure severity |
| ----- | ---------------- |
| A `SKILL.md` exists at the repository root | error |
| A `SKILL.md` exists directly in `skills/` | error |
| Every skill directory contains `SKILL.md` | error |
| Frontmatter opens with `---` and closes correctly | error |
| `name` and `description` are present, non-empty strings | error |
| `name` matches `^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 64 chars | error |
| Folder name equals the skill `name` | error |
| Names are unique across the repository | error |
| `description` ≥ 20 chars, no placeholder markers | error |
| Body after frontmatter is not empty | error |
| Directories under `skills/` without a `SKILL.md` | error |
| A `SKILL.md` shadowing another `SKILL.md` | error |
| A relative link in a skill points at a missing file | error |
| A relative link in a skill escapes the skill folder | error |
| A role registry entry is missing a required field | error |
| A role id is invalid or duplicated | error |
| An `implemented` role names a skill that does not exist, or no maturity | error |
| A `planned` role names a skill (it has none) | error |
| A collaborator id is not a role in the registry | error |
| A role's `docs` entry points at a file that does not exist | error |
| Description longer than 1024 chars | warning |

Skill links are checked **relative to the file containing them**, and may not escape
the skill folder: skills install as standalone directories, so a link reaching outside
would break for consumers even though it resolves in the repository.

Exits non-zero on any error, so CI fails loudly.

### `scripts/list-skill-names.ts`

Exports `findSkills()` and prints the discoverable skill names, one per line. The walk
mirrors the CLI's. `scripts/catalog.ts` and `scripts/test-skills.ts` share it, so all
three agree on what a skill is.

### `scripts/catalog.ts`

Prints the role catalog from every `references/registry.json`. Read-only.

### `scripts/test-skills.ts`

Verifies the repository as a consumer experiences it: discovery via
`bunx skills add . --list`, then a real install of every skill into a clean temp
directory, then a check that the source `skills/` tree is byte-identical afterwards.
This is the check that a validator alone cannot make — the validator reads files, the
CLI decides what installs.

### `scripts/eval-roles.ts`

Checks each engineering role declares its required sections and procedure areas, that
every reference it links to exists, and that every scenario in `eval-scenarios.json`
has pass and fail criteria. It does **not** score a role: that needs a real task and a
model, and is documented in [`role-evaluation.md`](role-evaluation.md).

### Frontmatter parsing

Frontmatter is split by locating the delimiters directly rather than by splitting on
`---` anywhere in the file, because a Markdown body legitimately contains horizontal
rules. The parser also rejects a malformed opening delimiter and misaligned closing
delimiter, which a naive `split("---")` would silently accept.

## CI

`.github/workflows/validate.yml` runs on pushes to `main`, on every pull request,
and on demand:

1. `bun install --frozen-lockfile`
2. `bun run typecheck` — the validator is real code, so it is typechecked
3. `bun run validate` — structural and naming rules
4. Discovery assertion — every skill name must appear in `bunx skills add . --list`

Step 4 is the important one: it catches a structurally valid repository that the CLI
nevertheless refuses to install.

## Extension points

The layout is designed to absorb growth without restructuring:

- **More skills:** add `skills/<category>/<name>/SKILL.md`. No tooling change.
- **More categories:** create the directory. The validator discovers it.
- **Supporting files per skill:** `references/`, `scripts/`, `assets/` inside a
  skill folder are installed alongside `SKILL.md` by the CLI. No change needed.
- **More validation rules:** add them to `scripts/validate-skills.ts` and document
  them in the table above and in `AGENTS.md`.

## Roadmap

**Phase 1 (this release)** — the foundation and one complete skill:

- [x] Repository architecture and documentation
- [x] `seaavey-orchestrator` implemented in full
- [x] Bun validation with zero dependencies
- [x] CI on push and pull request
- [x] Discovery and real installation verified against the Skills CLI

**Phase 2 (candidates)** — grow the collection along a coherent axis:

- Add the engineer/reviewer/researcher roles that pair with the orchestrator, so a
  team can install a working set rather than a single skill.
- Move supporting reference detail out of `SKILL.md` into per-skill
  `references/`, keeping the main file scannable as skills grow.
- Add a link and cross-reference checker that verifies every relative link in the
  docs and skills resolves.
- Add `skills.sh.json` only if a non-standard layout is ever actually needed; today
  the default `skills/` discovery is sufficient and extra configuration would be
  unused.
- Publish to the [skills.sh](https://skills.sh) directory so `bunx skills find`
  surfaces the collection.
