# OhMySeaavx

A modular collection of AI agent skills, roles, and workflows — written to be
installed by any agent that supports the open skills format, and useful on the
first run.

This repository does not ship a framework, a runtime, or a wrapper. It ships
instructions: focused, tested `SKILL.md` files that teach an agent how to do a
specific job well. Everything here is plain Markdown plus a small Bun validation
script with no runtime dependencies.

- **Distribution:** the [Skills CLI](https://github.com/vercel-labs/skills) (`skills`), which installs to 80+ agents.
- **Tooling:** [Bun](https://bun.sh). No build step, no bundler.
- **Docs language:** English.

## Vision

Most agent skill collections are long lists of half-finished prompts. OhMySeaavx
takes the opposite position: **a small number of skills that each solve a real,
well-defined problem**, with instructions precise enough that an agent produces a
useful result without a human correcting it.

The long-term direction is groupable role packs — an orchestrator, an engineer, a
reviewer, a researcher — that a team can install selectively and trust. Phase 1
ships the foundation and the first skill. See
[`docs/architecture.md`](docs/architecture.md) for the roadmap.

## Philosophy

1. **Modular.** One skill, one problem. Skills do not assume another skill exists.
2. **Practical.** Every skill must save time the first time you use it. Nothing is
   published as a placeholder.
3. **Framework-agnostic.** A skill describes *how to work*, not which library you
   happen to use, unless the task genuinely requires a specific tool.
4. **Verified.** Skill structure is validated in CI, and discovery is confirmed
   against the real Skills CLI so that what the repository advertises actually
   installs.
5. **Anti-slop.** No filler prose, no invented commands, no claims that were not
   tested. The same standard this project asks of its skills applies to its own
   documentation.

## Available skills

<!-- SKILLS:START -->
| Skill | Description |
| ----- | ----------- |
| [`seaavey-orchestrator`](skills/roles/seaavey-orchestrator/SKILL.md) | Leads multi-step agent work end to end: builds a task graph, delegates bounded subtasks, verifies each deliverable independently, resolves conflicting results, and reports what is done versus assumed. |
<!-- SKILLS:END -->

There is exactly one skill today, on purpose. It is a complete implementation
rather than the first of several stubs.

## Installation

Skills are installed with `bunx` — no global install required. Node.js is not
needed beyond what Bun provides.

```bash
# Discover available skills without installing anything
bunx skills add seaavey/ohmyseavx --list

# Install one skill
bunx skills add seaavey/ohmyseavx --skill seaavey-orchestrator

# Install every skill in this repository
bunx skills add seaavey/ohmyseavx --all
```

By default skills are installed into the **current project**. Add `-g` to install
user-level, or `-a <agent>` to target specific agents:

```bash
# Install for all projects, to a specific agent, non-interactively (CI friendly)
bunx skills add seaavey/ohmyseavx --skill seaavey-orchestrator -g -a claude-code -y

# Copy files instead of symlinking (needed on filesystems without symlink support)
bunx skills add seaavey/ohmyseavx --skill seaavey-orchestrator --copy
```

See [`docs/installation.md`](docs/installation.md) for scopes, agent names, local
testing, and troubleshooting.

## Usage examples

**Use a skill without installing it** — prints the prompt, or launches an agent
with it loaded:

```bash
bunx skills use seaavey/ohmyseavx@seaavey-orchestrator
bunx skills use seaavey/ohmyseavx@seaavey-orchestrator --agent claude-code
```

**Once `seaavey-orchestrator` is installed**, it activates on requests that span
several steps. For example:

```
> Migrate the auth module to the new client and confirm nothing regressed.

The orchestrator restates the objective and its acceptance criteria, splits the
work into a migration task and independent verification tasks, delegates them,
re-runs the critical checks itself, and reports the outcome with evidence and any
gaps.
```

**Validate this repository locally** after editing a skill:

```bash
bun run check        # typecheck + validate
bun run list         # confirm what the Skills CLI discovers
```

## Repository structure

```text
ohmyseavx/
├── README.md                    Project overview and usage
├── AGENTS.md                    Instructions for AI agents maintaining this repo
├── CONTRIBUTING.md              How to contribute a skill
├── .editorconfig                Editor formatting rules
├── .gitignore
├── package.json                 Bun scripts and the two type-only dev deps
├── tsconfig.json                Typecheck config for scripts/
├── docs/
│   ├── architecture.md          How the repository is put together and why
│   ├── authoring-guide.md       How to write a skill that meets the bar
│   └── installation.md          Installing skills, scopes, agents, testing
├── skills/
│   └── roles/
│       └── seaavey-orchestrator/
│           └── SKILL.md         The installable skill
├── templates/
│   └── SKILL.template.md        Starting point for a new skill
├── scripts/
│   ├── validate-skills.ts       Structural + naming validation
│   └── list-skill-names.ts      Prints discoverable skill names
└── .github/
    └── workflows/
        └── validate.yml         CI: typecheck, validate, discovery check
```

`templates/` and `docs/` sit **outside** `skills/` deliberately. The Skills CLI
only searches `skills/` (and a fixed list of agent directories), so a template
placed inside would be advertised as an installable skill.

## Creating a new skill

```bash
# Create the directory next to the existing role packs
mkdir -p skills/roles/my-new-skill

# Start from the template
cp templates/SKILL.template.md skills/roles/my-new-skill/SKILL.md
```

Then edit the frontmatter so `name` matches the folder name exactly:

```yaml
---
name: my-new-skill
description: What it does and when an agent should use it.
---
```

Validate, then confirm the CLI sees it:

```bash
bun run check
bun run list
```

Read [`docs/authoring-guide.md`](docs/authoring-guide.md) before writing the
instructions — it covers the quality bar, frontmatter rules, and the mistakes the
validator will catch.

## Contributing

Contributions are welcome: new skills, improvements to existing ones, and fixes to
the tooling. The short version:

1. Fork the repository and create a branch.
2. Add or edit a skill following the authoring guide.
3. Run `bun install` once, then `bun run check` — it must pass.
4. Open a pull request against `main` with a clear description of the problem the
   skill solves.

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the full process, including how a
pull request is reviewed.

## License

Not yet chosen — see the outstanding items in the Phase 1 report. Until a license
file is added, the default "all rights reserved" applies.
