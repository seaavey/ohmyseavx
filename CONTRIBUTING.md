# Contributing to OhMySeaavx

Thanks for considering a contribution. This repository is small and deliberately
strict about quality: a skill that does not demonstrably help an agent do real work
is worse than no skill at all.

## Ways to contribute

- **Add a skill** for a problem you actually hit — the primary contribution.
- **Improve an existing skill** with a step, a rule, or a failure mode that was
  missing.
- **Fix the tooling** (`scripts/`, `.github/workflows/`) when a check is wrong or
  missing.
- **Report a broken skill** with the agent, the prompt, and what happened instead.

Open an issue first for anything larger than a new skill or a small fix, so we do not
duplicate effort.

## Setup

Requires [Bun](https://bun.sh) 1.2 or newer.

```bash
git clone https://github.com/seaavey/ohmyseavx.git
cd ohmyseavx
bun install     # installs two type-only dev dependencies, ~1s
bun run check   # must pass on a clean checkout
```

## Creating a new skill

1. **Pick the category.** Skills live at `skills/<category>/<skill-name>/`. Use an
   existing category when one fits (`roles/` for agent roles and workflow-leads).
   Categories only aid human navigation — the CLI walks three levels deep and
   installs by `name` regardless of category.

2. **Create the directory and file.**

   ```bash
   mkdir -p skills/roles/my-new-skill
   cp templates/SKILL.template.md skills/roles/my-new-skill/SKILL.md
   ```

3. **Set the frontmatter.** `name` must equal the folder name, exactly:

   ```yaml
   ---
   name: my-new-skill
   description: What it does, and when an agent should reach for it.
   ---
   ```

   Only `name` and `description` are read by the Skills CLI. Do not add custom
   fields — they are inert and mislead readers.

4. **Write the instructions.** Follow
   [`docs/authoring-guide.md`](docs/authoring-guide.md). The essentials: name the
   trigger conditions, give imperative steps in execution order, state what to do
   when the happy path fails, and keep every command real.

5. **Register it in the README.** Add a row to the skills table between the
   `<!-- SKILLS:START -->` and `<!-- SKILLS:END -->` markers.

6. **Validate.**

   ```bash
   bun run check    # typecheck + structure/naming validation
   bun run list     # confirm the Skills CLI discovers it
   ```

7. **Prove it installs.** Install it into a throwaway directory so you know the CLI
   accepts it — not just the validator:

   ```bash
   tmp="$(mktemp -d)" && cd "$tmp"
   bunx skills add /path/to/ohmyseavx --skill my-new-skill -a claude-code -y
   ls .claude/skills/my-new-skill/SKILL.md
   ```

## The SKILL.md format

```markdown
---
name: my-new-skill
description: One sentence on what it does and when to use it.
---

# My New Skill

Instructions the agent follows when the skill activates.
```

Rules the validator enforces:

| Rule | Detail |
| ---- | ------ |
| Frontmatter delimiters | The file must start with `---` on its own line and close with `---`. |
| Required fields | `name` and `description`, both non-empty strings. |
| Name format | Lowercase letters, digits, and single hyphens; 64 characters max. |
| Folder match | The containing folder must equal `name`. |
| Unique names | Two skills may not share a `name`; the CLI keeps only the first. |
| Description quality | At least 20 characters, no placeholder markers (`todo`, `tbd`, …). |
| Non-empty body | Frontmatter must be followed by real instructions. |
| No stray directories | Directories under `skills/` without a `SKILL.md` are rejected. |
| No shadowing | A nested `SKILL.md` under another `SKILL.md` is rejected, because the CLI would never reach it. |

## Quality bar

A skill is ready when all of these are true:

- It solves a problem you can describe in one sentence, without the word "and".
- An agent with no prior context can follow it — no reference to "the usual setup".
- Every command, flag, and path in it was run at least once.
- Failure modes are addressed: what to do when a tool is missing, a step fails, or
  the environment lacks a capability.
- It contains no filler: no "as an AI", no restating the request, no motivational
  padding.

## Submitting a pull request

1. Branch from `main` — `feat/my-new-skill` or `fix/<what>`.
2. Commit using the [Git Commit Message Policy](#git-commit-message-policy):
   Conventional Commits, subject under 72 characters, no tool-generated trailers.
3. Push and open a pull request against `main`.
4. CI runs `bun run check`, a typecheck, a commit-message check, and a discovery
   assertion. It must pass.
5. In the description, state the problem the skill solves and include the output of
   your install test from step 7 above.

Keep pull requests focused: one skill or one fix each. Reviewing five skills at once
means all five get a shallow review.

## Git Commit Message Policy

The authoritative version is in [`AGENTS.md`](AGENTS.md#git-commit-message-policy); this
section is the short form for people.

**Format.** `<type>(<scope>): <description>` — `feat`, `fix`, `docs`, `chore`, `ci`,
`refactor`, `test`, `perf`, `build`, `style`, `revert`. Lowercase description, subject
under 72 characters. Body only when the reason is not obvious from the subject.

**Prohibited.** Never append a tool signature or promotional trailer: `🤖 Generated with …`,
`Generated with …`, `Assisted by …`, `Created by …`, `Made with …`, `AI Generated`, or a
`Co-Authored-By:` line naming an AI tool. Legitimate human co-authors are fine.

**Identity.** Commit as yourself with the identity already configured here. Do not invent
an author, do not change global Git configuration, and do not add a tool as co-author.

**Enforcement.** Turn the hook on once per clone:

```bash
git config core.hooksPath .githooks
```

`.githooks/commit-msg` runs `scripts/check-commit-message.ts` and rejects a prohibited
trailer; CI runs the same script against the pushed commit. Check a message by hand with:

```bash
bun run scripts/check-commit-message.ts --rev HEAD
```

**History.** The policy is prospective. Do not rewrite published commits to remove an old
trailer.

## Reporting a bug in a skill

Include the agent and version, the exact prompt, what you expected, and what
happened. If the skill told the agent to run a command that failed, paste the
command and its output. A skill bug is an instruction bug — the fix goes in the
Markdown, not in the agent.

## Code of conduct

Be direct and be kind. Critique the instruction, not the person. Unsupported claims
("this is the best way") are not arguments; evidence is.
