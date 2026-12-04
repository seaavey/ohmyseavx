# Installation

Everything needed to install these skills, test them locally, and diagnose a failed
install. Commands are verified against the Skills CLI; the authoritative reference is
[`docs/commands.md`](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)
and `bunx skills --help`.

## Requirements

- **[Bun](https://bun.sh)** — used as the package runner (`bunx`). Any recent
  version works.
- **[Node.js](https://nodejs.org) 22.20 or newer** — required by the `skills` CLI
  itself. Bun runs the command; the CLI still needs Node to be present.

Nothing in this repository needs to be installed as a dependency. The skills are
plain Markdown fetched from GitHub.

## Installing skills

```bash
# Discover available skills without installing anything
bunx skills add seaavey/ohmyseavx --list

# Install one skill
bunx skills add seaavey/ohmyseavx --skill seaavey-orchestrator

# Install every skill in this repository
bunx skills add seaavey/ohmyseavx --all
```

The CLI prompts for the target agent unless you pass `-a`. Add `-y` to skip prompts —
required in CI, where there is no terminal to answer them.

### Scope: project or global

| Scope | Flag | Installs to | Use when |
| ----- | ---- | ----------- | -------- |
| Project (default) | — | `./<agent>/skills/` | The skill belongs to this repository and should be shared with the team. |
| Global | `-g` | `~/<agent>/skills/` | You want the skill available in every project. |

```bash
# Global, specific agent, no prompts
bunx skills add seaavey/ohmyseavx --skill seaavey-orchestrator -g -a claude-code -y
```

### Symlink or copy

Interactive installs offer two methods:

- **Symlink (recommended)** — agent directories point at one canonical copy, so
  updating the skill updates it everywhere.
- **Copy** — independent copies per agent. Use it when symlinks are unavailable
  (some Windows and container filesystems), or when you need each agent isolated.

```bash
bunx skills add seaavey/ohmyseavx --skill seaavey-orchestrator --copy
```

### Choosing an agent

`-a` accepts an agent name, repeated for several, or `'*'` for all detected agents.
Common names:

| Agent | `--agent` | Project path |
| ----- | --------- | ------------ |
| Claude Code | `claude-code` | `.claude/skills/` |
| Hermes Agent | `hermes-agent` | `.hermes/skills/` |
| Codex | `codex` | `.agents/skills/` |
| Cursor | `cursor` | `.agents/skills/` |
| OpenCode | `opencode` | `.agents/skills/` |
| Windsurf | `windsurf` | `.windsurf/skills/` |

The full list of supported agents and their paths is in
[`docs/agents.md`](https://github.com/vercel-labs/skills/blob/main/docs/agents.md).

```bash
# Several agents at once
bunx skills add seaavey/ohmyseavx --skill seaavey-orchestrator -a claude-code -a cursor -y

# Every detected agent
bunx skills add seaavey/ohmyseavx --skill seaavey-orchestrator -a '*' -y
```

## Using a skill without installing it

Prints the skill's instructions to stdout, or launches an agent with the skill
loaded — useful for trying a skill before committing to it:

```bash
bunx skills use seaavey/ohmyseavx@seaavey-orchestrator
bunx skills use seaavey/ohmyseavx@seaavey-orchestrator --agent claude-code
```

## Managing installed skills

```bash
bunx skills list                 # what is installed, and where
bunx skills remove               # remove interactively
bunx skills update               # update to the latest version from the source
```

Project installs are recorded in `skills-lock.json`. Commit it, and a teammate or CI
job can reproduce the exact set with:

```bash
bunx skills install
```

Add `--frozen-lockfile` in CI to fail rather than drift when the lock is stale.

## Installing from a local checkout

While developing a skill, install from the directory rather than from GitHub — the
CLI accepts a local path and validates it the same way:

```bash
git clone https://github.com/seaavey/ohmyseavx.git
cd ohmyseavx
bun install

tmp="$(mktemp -d)"
cd "$tmp"
bunx skills add /path/to/ohmyseavx --skill seaavey-orchestrator -a claude-code -y
ls .claude/skills/seaavey-orchestrator/SKILL.md
```

## Troubleshooting

**`--list` shows fewer skills than the repository has.**
The CLI walks `skills/` three levels deep and stops at the first `SKILL.md` on a
branch. A `SKILL.md` at the repository root, or nested under another skill's
`SKILL.md`, shadows everything below it. Run `bun run validate` — it reports
shadowing as an error.

**A skill installs under an unexpected name.**
Installation is keyed on the frontmatter `name`, not the folder path. Check that the
folder equals the `name`; `bun run validate` enforces this.

**`skills add` finds nothing at all.**
Confirm you are pointing at the repository root (the directory containing `skills/`),
not at a skill folder or a subdirectory.

**The install hangs waiting for input.**
Pass `-y`. Without it the CLI waits for an agent selection that CI cannot provide.

**Symlinks fail or the skill does not resolve.**
Re-run with `--copy`.

**Which skills will the CLI actually see?**
Run `bun run list` in this repository. It shells out to the real CLI rather than
guessing from the file tree.
