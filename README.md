# ohmyseavx

> A curated collection of AI agent skills. Each one solves a single problem,
> installs with one `bunx` command, and is validated against the real Skills CLI
> before it ships.

[![Validate skills](https://github.com/seaavey/ohmyseavx/actions/workflows/validate.yml/badge.svg)](https://github.com/seaavey/ohmyseavx/actions/workflows/validate.yml)
![License](https://img.shields.io/badge/license-MIT-green)

Skills are reusable instructions that teach a coding agent how to do a job well.
This repository publishes them for Claude Code, Codex, Cursor, Hermes, and the
other agents supported by the [Skills CLI](https://github.com/vercel-labs/skills).

## Why ohmyseavx

Most agent skill collections are long lists of half-finished prompts. This one
publishes a small number of skills that each solve a real problem, with
instructions precise enough to use without editing. There is no framework, no
runtime, and no build step — the product is Markdown plus a dependency-free
validator.

## Quick start

Install every skill into the current project, choosing your agent when prompted:

```bash
bunx skills add seaavey/ohmyseavx
```

Browse what is available without installing anything:

```bash
bunx skills add seaavey/ohmyseavx --list
```

Expected result: the CLI prints each skill name and its description, then exits
without writing files.

Install into every project, to one agent, without prompts:

```bash
bunx skills add seaavey/ohmyseavx --skill seaavey-orchestrator -g -a claude-code -y
```

> [!IMPORTANT]
> The `skills` CLI needs Node.js 22.20 or newer. `bunx` runs it; [Bun](https://bun.sh)
> is only required for this repository's own tooling.

Other install paths — scopes, agent names, copy vs. symlink, local checkouts:
[docs/installation.md](docs/installation.md).

## Skills

<!-- SKILLS:START -->
| Skill | What it does |
| ----- | ------------ |
| [`seaavey-orchestrator`](skills/roles/seaavey-orchestrator/SKILL.md) | Leads multi-step work: builds a task graph, delegates bounded subtasks to subagents, verifies every deliverable independently, resolves conflicting results, and reports what is done versus assumed. |
| [`backend-engineer`](skills/roles/backend-engineer/SKILL.md) | Implements server-side change in an existing codebase — Go, PostgreSQL, HTTP APIs, background work — with reconnaissance first, then contract, implementation, tests, and a delivery report carrying the real output. |
| [`frontend-engineer`](skills/roles/frontend-engineer/SKILL.md) | Implements user-facing change in an existing web frontend — React, TypeScript, routing, state, accessibility — building every reachable state and verifying it by rendering. |
| [`code-reviewer`](skills/roles/code-reviewer/SKILL.md) | Reviews a specific change against its stated intent and reports only defects that are real and actionable, each with a file, a line, and evidence. |
| [`qa-engineer`](skills/roles/qa-engineer/SKILL.md) | Establishes whether delivered work behaves as specified, with reproducible evidence and a minimal reproducer for every defect. |
| [`security-reviewer`](skills/roles/security-reviewer/SKILL.md) | Finds exploitable weaknesses in a change and reports each with the path an attacker would take, ranked by exploitability. |
| [`vercel-skills-cli`](skills/tooling/vercel-skills-cli/SKILL.md) | Publishes and maintains a skills repository: discovery rules, `SKILL.md` metadata, authoring conventions, dependency-free validation, and installation testing. |
| [`multi-agent-feature-delivery`](skills/workflows/multi-agent-feature-delivery/SKILL.md) | Coordinates several roles on one feature: shared contract first, one owner per file, isolated trees, mechanical contract check at integration, independent review, and deliberate failure experiments. States what a runtime must support before promising any of it. |

<!-- SKILLS:END -->

The `roles/` skills are two builders and one orchestrator plus three verification
roles. Each installs standalone; none assumes another is present. See
[`docs/agent-roles.md`](docs/agent-roles.md) for the role architecture and
`bun run catalog` for the machine-readable roster.

The `workflows/` skill composes those roles for a multi-owner feature. It is a process,
not a runtime: [`docs/evaluations/phase-6.md`](docs/evaluations/phase-6.md) records what
was actually executed, including the capabilities this runtime could not provide.

## Creating a skill

```bash
mkdir -p skills/roles/my-new-skill
cp templates/SKILL.template.md skills/roles/my-new-skill/SKILL.md
bun run check && bun run list
```

Set `name` in the frontmatter to match the folder name exactly. The
[authoring guide](docs/authoring-guide.md) covers the frontmatter rules, the
quality bar, and the structural mistakes the validator rejects.

## Development

| Command | Purpose |
| ------- | ------- |
| `bun install` | Install the two type-only dev dependencies. |
| `bun run check` | Typecheck then validate. Run before every commit. |
| `bun run validate` | Structure, naming, reference links, and role registry consistency. |
| `bun run catalog` | Print the role catalog from the registries. |
| `bun run eval` | Check the engineering roles declare their procedures, and the scenarios are defined. |
| `bun run test` | Discover and install every skill with the real Skills CLI. |
| `bun run list` | Print what the Skills CLI discovers in this repository. |

`scripts/validate-skills.ts` has no third-party dependencies — it parses
frontmatter with Bun's built-in YAML parser. CI runs the same checks on every push
and pull request, plus `bun run test`, which installs each published skill into a
clean directory and confirms the source repository is untouched.

## Repository layout

```text
ohmyseavx/
├── skills/          Discoverable skills — the product
│   ├── roles/       Agent roles: the orchestrator and its verification roles
│   │                (each may carry references/ with its protocols)
│   └── tooling/     Tooling and ecosystem skills
├── docs/            Architecture, governance, roles, authoring, installation
├── templates/       SKILL.template.md — a starting point for contributors
├── scripts/         Bun validator, catalog, test, and discovery helper
└── .github/         CI
```

`docs/` and `templates/` sit outside `skills/` deliberately: the Skills CLI's
default search reaches them, so a file named exactly `SKILL.md` there would be
published as an installable skill. Design decisions and the verified discovery
rules are in [docs/architecture.md](docs/architecture.md).

## Documentation

- [Architecture](docs/architecture.md) — how the repository works and why
- [Governance](docs/governance.md) — naming, maturity, review, deprecation
- [Agent roles](docs/agent-roles.md) — the role architecture and composition
- [Role standards](docs/role-standards.md) — the role catalog format
- [Role evaluation](docs/role-evaluation.md) — how the engineering roles are scored
- [Authoring guide](docs/authoring-guide.md) — how to write a skill that meets the bar
- [Installation](docs/installation.md) — scopes, agents, local testing, troubleshooting
- [AGENTS.md](AGENTS.md) — rules for AI agents maintaining this repository

## Contributing

Contributions are welcome: new skills, fixes to existing ones, and improvements to
the tooling. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request —
it lists the four-step process and the checks CI runs.

## Status

Phase 1 (foundation). The architecture, CI, and validator are complete; the skill
collection is intentionally small and growing. See the roadmap in
[docs/architecture.md](docs/architecture.md).

## License

[MIT](LICENSE) © 2026 Seaavey.
