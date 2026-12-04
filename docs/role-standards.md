# Role catalog format

The format of a role entry in [`registry.json`](../skills/roles/seaavey-orchestrator/references/registry.json).
Process and approval rules are in [`governance.md`](governance.md); this file is the
field-by-field spec, and `bun run validate` enforces every rule on it.

## Why a registry

The role catalog has to answer "which roles exist, and which are actually usable?"
without the reader opening eight skill files. A single JSON file does that, and it can
be checked: an entry that points at a skill that does not exist fails validation, so
the catalog cannot claim a role the repository does not have.

The registry is a catalog, not a runtime. Nothing reads it to spawn or schedule
anything. It is data the orchestrator consults and `bun run catalog` prints.

## Entry format

| Field | Type | Required | Meaning |
| ----- | ---- | -------- | ------- |
| `id` | string | yes | Unique role id; lowercase, hyphens; equals the skill name |
| `name` | string | yes | Display name |
| `category` | string | yes | `orchestration`, `quality`, `engineering`, `research` |
| `status` | enum | yes | `implemented` or `planned` |
| `maturity` | enum | when `implemented` | `experimental`, `beta`, `stable`, `deprecated` |
| `skill` | string \| null | when `implemented` | Path to the role's skill folder |
| `mission` | string | yes | The outcome the role exists to produce |
| `responsibilities` | string[] | yes | Outcomes the role owns |
| `capabilities` | string[] | yes | What the role knows how to do — competence, not permissions |
| `constraints` | string[] | yes | What the role must not do |
| `input` | string | yes | What it needs to start |
| `output` | string | yes | What it returns |
| `collaborators` | string[] | yes | Other role ids it works with; each must exist |
| `docs` | string[] | yes | Reference paths, repository-relative (may be empty); each must exist |

Every field is required regardless of status, so a planned role is fully described
before it is built; the `status` and `skill`/`maturity` combination is what changes.

## The rules validation enforces

- Every required field is present.
- `id` matches `^[a-z0-9]+(-[a-z0-9]+)*$` and is unique.
- `status` is `implemented` or `planned`.
- An `implemented` role **names a `skill` that is a discoverable skill folder**, and
  its `maturity` is one of the allowed levels.
- A `planned` role **names no skill** — it has no skill file.
- Every `collaborators` entry is a role id that exists in the registry.
- Every `docs` entry is a repository-relative path that exists.

The `implemented`/`planned` coupling is the point: it makes it impossible to publish a
registry entry claiming a role the repository does not contain, and impossible to
leave a planned role looking installable.

## Status and maturity

- `planned` — designed, documented here and in [`agent-roles.md`](agent-roles.md), but
  **no skill file**. Not installable. Never delegate to a planned role.
- `implemented` — a `SKILL.md` exists and the skill installs. Carries a `maturity`.
- `deprecated` (a maturity, on an implemented role) — still installs, but a
  replacement exists or removal is planned; the `SKILL.md` opens with a notice naming
  it.

The maturity progression and its gates are in [`governance.md`](governance.md).

## Adding or changing an entry

1. Write the skill first — a registry entry without a skill is rejected.
2. Add the entry with `status: "implemented"`, the correct `skill` path, and a
   `maturity` of `experimental` for anything new.
3. Add any new collaborator ids to `agent-roles.md` too.
4. Run `bun run check` (validates the entry) and `bun run catalog` (prints it).

## Example

```json
{
  "id": "qa-engineer",
  "name": "QA Engineer",
  "category": "quality",
  "status": "implemented",
  "maturity": "beta",
  "skill": "skills/roles/qa-engineer",
  "mission": "Establish whether the work actually behaves as specified, with reproducible evidence.",
  "responsibilities": ["Turn acceptance criteria into concrete, runnable checks"],
  "capabilities": ["Deriving test cases from stated requirements"],
  "constraints": ["Does not declare a pass without having run the check"],
  "input": "A deliverable and its acceptance criteria.",
  "output": "A verification result per criterion, with a reproducer for failures.",
  "collaborators": ["seaavey-orchestrator", "code-reviewer"],
  "docs": []
}
```
