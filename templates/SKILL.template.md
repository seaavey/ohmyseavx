---
name: skill-name
description: One sentence on what this skill does and when an agent should reach for it. Mention the trigger conditions, not just the topic.
---

# Skill Name

State the outcome this skill produces and the one rule that matters most. Assume the
reader is a capable agent that has the code in front of it but none of your context.

## When to Use

Name the concrete situations that should activate this skill, and the ones that
should not. Boundaries prevent the skill from firing on the wrong task.

## Prerequisites

List what must exist first: files, credentials, installed tools. Remove this section
if there is nothing to check.

## Instructions

1. Imperative steps in the order they must execute.
2. One action per step, so a failure points at a single line.
3. Reference files by path, not by description, so the agent can open them.

## Rules

- One rule per line, each with the reason it exists.
- State what to do when the happy path fails.
- Never invent commands, endpoints, or output that you have not run.

## Optional: supporting files

Delete this section if unused. A skill may ship extra files alongside `SKILL.md`:

- `references/<topic>.md` for detail pulled in only when needed.
- `scripts/<name>.<ext>` for deterministic work the agent should not re-derive.
- `assets/` for templates and fixtures.

Relative links resolve from the skill folder, so keep every path inside it.
