# AGENTS.md

Instructions for AI coding agents working on this repository.

This repository publishes agent skills. It is **not** an application. There is no
server, no framework, and no build output — the deliverable is Markdown plus a
small Bun validation script.

## What this repository is

- `skills/<category>/<name>/SKILL.md` — installable skills. This is the product.
- `docs/` — human documentation.
- `templates/` — starting points for contributors.
- `scripts/` — Bun tooling (validation, discovery helpers).
- `.github/workflows/` — CI.

## Non-negotiable rules

1. **Never create a `SKILL.md` at the repository root.** The Skills CLI treats a
   root `SKILL.md` as a skill that shadows every nested one, which silently breaks
   discovery for all skills in the repository.

2. **Never place a file named `SKILL.md` outside `skills/`.** The CLI's default
   search reaches `templates/` and `docs/` too — a `SKILL.md` there is advertised as
   an installable skill with no flag needed (`--full-depth` widens the search, it
   does not enable it). The template is named `SKILL.template.md` for this reason —
   keep it that way.

2b. **Never place a `SKILL.md` directly inside `skills/`.** `skills/SKILL.md` is
   published as an installable skill. Skills belong at `skills/<name>/SKILL.md` or
   `skills/<category>/<name>/SKILL.md`.

3. **The folder name always equals the frontmatter `name`.** The CLI installs and
   the agent invokes a skill by its `name` field; a mismatch produces a skill that
   cannot be found under the name it reports.

4. **Frontmatter contains only `name` and `description`** (plus `metadata.internal`
   when a skill must stay hidden). Do not invent fields — the Skills CLI does not
   read them, so they imply behaviour that does not exist.

5. **Validate before claiming anything works.** `bun run check` must exit 0. A
   passing validator is necessary but not sufficient: run `bun run list` to confirm
   the CLI still discovers the skill.

6. **Never commit secrets.** No tokens, credentials, personal paths, or private
   hostnames in any file, including examples.

7. **No placeholder skills.** Do not add a skill directory with a TODO description.
   The validator rejects placeholder text and empty descriptions, and CI enforces
   it. Do not add a role to the registry without its skill either — the validator
   rejects an `implemented` role whose skill does not exist, and a `planned` role that
   claims one.

8. **A skill must be self-contained.** Every relative link inside a skill must stay
   within that skill's folder — skills install as standalone directories, so a link
   that reaches outside breaks for consumers. The validator treats an escaping link as
   an error.

## Commands

```bash
bun install              # install the two type-only dev dependencies
bun run check            # typecheck + validate; run this before every commit
bun run validate         # structure, naming, links, registry consistency
bun run catalog          # print the role catalog
bun run eval             # role specification + evaluation scenario checks
bun run test             # discover + install every skill with the real CLI
bun run typecheck        # tsc --noEmit
bun run list             # what the Skills CLI discovers in skills/
```

## Environment facts

- **Bun is required** for the tooling. The validator uses `Bun.YAML.parse`, which is
  built in — do not add a YAML dependency.
- The validator intentionally has **no third-party dependencies**. If a check needs
  a new library, implement it directly instead.
- `skills-lock.json` and agent directories (`.agents/`, `.claude/`, `.hermes/`, …)
  are gitignored: this repository publishes skills, it does not consume them.

## Adding a skill

1. Create `skills/<category>/<skill-name>/SKILL.md`.
2. Copy the frontmatter and section shape from `templates/SKILL.template.md`.
3. Set `name` to the folder name, lowercase with hyphens.
4. Write a specific `description` — it is the discovery surface, so state what the
   skill does *and* when to use it.
5. Add the skill to the table in `README.md` between the `<!-- SKILLS:START -->`
   and `<!-- SKILLS:END -->` markers.
6. Run `bun install && bun run check && bun run list`.

Categories carry no meaning to the CLI — it just walks three levels deep. Use them
to keep the repository readable, mirroring an existing category when one fits.

## Editing documentation

Documentation describes verified behaviour only. Before documenting a CLI flag or a
command, confirm it exists — the authoritative source is the
[Skills CLI documentation](https://github.com/vercel-labs/skills/blob/main/docs/commands.md),
and `bunx skills --help` for what is installed locally.

When you change how skills are structured, update in lockstep:

- `README.md` (structure diagram and skills table)
- `docs/architecture.md`
- `docs/authoring-guide.md`
- `scripts/validate-skills.ts` (the rule itself)
- `AGENTS.md` (if the rule belongs in the non-negotiables)

## Git Commit Message Policy

This policy is permanent and applies prospectively to every commit. It is the rule for
humans and for any AI coding agent working here. See also
[`CONTRIBUTING.md`](CONTRIBUTING.md#git-commit-message-policy).

### Message format

Conventional Commits: `<type>(<scope>): <description>` — `feat`, `fix`, `docs`, `chore`,
`ci`, `refactor`, `test`, `perf`, `build`, `style`, `revert`. A skill addition is `feat:`.
Lowercase description, subject under 72 characters, body only when the *why* is not
obvious. State what changed, not who generated it.

### Prohibited trailers

Never append, and never let a tool append:

- `🤖 Generated with …` or any robot-emoji signature
- `Generated with …`, `Assisted by …`, `Created by …`, `Made with …`, `AI Generated`
- `Co-Authored-By: <tool>` — no AI tool, agent, or model as co-author
- any other promotional or tool-branding trailer

Legitimate human co-author trailers are allowed and welcome. The prohibition is on tool
branding, not on people.

### Identity

Use the existing repository identity. Never replace the author, invent a human, falsify
someone else's authorship, or change global Git configuration. Commits in this repository
are authored by the maintainer account, and an agent must not add itself as an author or
committer.

### Enforcement

- `scripts/check-commit-message.ts` is the single rule implementation.
- Local: `git config core.hooksPath .githooks` once per clone; `.githooks/commit-msg` then
  rejects a prohibited trailer before the commit is created.
- CI: the workflow runs the same check against the pushed commit.
- Both are dependency-free Bun scripts. Neither rejects an ordinary message, a merge
  commit, a human co-author, or a comment line.

### Before committing

```bash
git diff --cached
git var GIT_AUTHOR_IDENT
git var GIT_COMMITTER_IDENT
git log -1 --format=full   # after the commit, to confirm what was recorded
```

Review the staged diff, the proposed message, and the identity. If a prohibited trailer
is already in the message buffer, remove it rather than amending a published commit.

### History

This policy is prospective. Do not rewrite, amend, rebase, or force-push a published
commit to strip attribution from it: history integrity outranks cosmetics, and old
commits are a record of what the tooling of the time did.

## Definition of done for any change

- `bun run check` exits 0.
- `bun run eval` exits 0 — every engineering role still declares its required sections.
- `bun run test` exits 0 — every skill discovers, installs, and leaves the source
  unchanged.
- `bun run list` shows every skill the change adds or touches.
- The commit message passes the Git Commit Message Policy — no tool-generated trailer.
- Documentation reflects what was actually verified — no aspirational wording.
- No file references a path, flag, or command that does not exist.
- A role's registry entry matches its skill: `status`, `maturity`, and `skill` path
  all describe what is actually in the tree.
