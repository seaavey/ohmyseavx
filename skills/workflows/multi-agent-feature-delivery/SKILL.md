---
name: multi-agent-feature-delivery
description: Coordinates several roles to deliver one coherent feature — decomposition, a shared contract, ownership, isolated work, integration, independent review, and failure recovery. Use when a change genuinely needs more than one discipline (backend plus frontend, or build plus independent verification) and the runtime can run the roles as separate agents; do not use it for a single-file change or as ceremony around work one agent would finish faster alone.
---

# Multi-agent feature delivery

Deliver one bounded feature through several roles without the parts drifting apart and
without claiming collaboration the runtime did not provide. The rule that matters most:
**a shared contract, agreed before either side writes code, is what makes independent
work safe — and an agent's own "done" is never the evidence that it is done.**

## When to Use

Use it when all of these hold:

- The feature has at least two genuinely different workstreams (for example a backend
  endpoint and the frontend that consumes it), and neither can be finished correctly
  without knowing the other's shape.
- Independent verification adds information — a builder inspecting its own work is not a
  review.
- The runtime can actually run roles separately (see
  [`references/runtime-dependent-capabilities.md`](references/runtime-dependent-capabilities.md)).

Do **not** use it when:

- One agent can finish the change in one pass; ceremony costs more than it catches.
- The work is sequential by nature (a single migration, a copy edit, a bug in one function).
- The runtime cannot run independent agents. Then the honest move is a single-agent run
  with the roles used as review lenses, labelled as such — not a simulated delegation.
- The task has no verifiable acceptance criteria. Multi-agent delivery amplifies a vague
  requirement: two agents will implement two different guesses.

## Prerequisites

- A target repository the agents may change, in isolated copies (worktrees or clones).
- A pinned base commit for every role, so two results are comparable.
- The role skills the work needs, loadable by name.
- A place to keep artifacts: contract, task graph, assignments, reports, evidence.

## Instructions

1. **Reconnoitre before decomposing.** Read the repository's own instructions, the module
   the feature touches, its neighbours, its tests, and any documented gap (a limitations
   page, a TODO with evidence). Record the state you found: branch, commit, working tree.
2. **Check the runtime first.** Establish whether independent agents, concurrent sessions,
   and isolated trees are available. Write the answer down before delegating anything. If
   they are not, say so and fall back to step 4 without pretending.
3. **Choose a feature with a source.** Take it from documented behaviour, a recorded gap,
   or a measured defect — not from invention. State why it is suitable and what is out of
   scope.
4. **Write the shared contract** and version it in the artifact directory. It must fix:
   objective, user-visible behaviour, each side's responsibilities, endpoints and methods,
   request/response schemas including error shape, authentication and authorization,
   database implications, validation rules, loading and failure behaviour, acceptance
   criteria, out-of-scope list, and **which role owns which files**. Two implementers must
   be able to work from it without inventing an interface.
5. **Build the task graph** as data: id, objective, role, dependencies, scope, constraints,
   deliverables, acceptance criteria, verification command, status, owned files. Not every
   task is parallel; make the dependency edges real and check the graph is acyclic.
6. **Assign by ownership, not by topic.** Give each role the files it may change and name
   the files it must not. A builder must never edit another builder's files; a reviewer
   edits nothing.
7. **Isolate and execute.** One tree per role at the pinned base. Each role gets its
   assignment, the contract, its scope, and its reporting format. Where the runtime
   supports concurrency, run independent tasks at the same time and record when each
   started and finished; where it does not, run them in sequence and say so.
8. **Collect structured reports**, then verify each one against the tree rather than
   against the report: the claimed files, the claimed tests, the claimed criteria.
9. **Integrate in a separate tree.** Apply each result to one clean base. Check the
   contract *mechanically* — compare the field names one side emits with the ones the other
   consumes; do not eyeball it. Run both suites in the integrated tree.
10. **Resolve conflicts by contract, not by preference.** A real conflict means the
    contract was incomplete or violated: identify the authoritative side, amend the
    contract with a version bump, tell every affected owner, and re-run the checks. Never
    discard a contributor's work silently.
11. **Review independently of the builder.** Separation of sessions is what makes review
    worth something. Same session, same model: label it a self-review and do not count it
    as independent.
12. **Run failure experiments on purpose**, in throwaway copies: a contract mismatch, an
    incomplete deliverable, and a reintroduced regression. Each must be *detected by a
    named check*, not by re-reading the code. A failure experiment passes only when the
    detection and the recovery are both recorded.
13. **Verify the whole**, criterion by criterion, each with a command and its output, then
    deliver with the gaps stated: what was executed, what was independently verified, what
    was inferred, and what was not tested.

## Rules

- **The contract precedes the code.** A schema agreed after implementation is a rewrite
  with extra steps.
- **A report is a claim; the tree is evidence.** Verify both.
- **No shared file without an owner.** Two writers on one file is a merge conflict delayed,
  not avoided.
- **Every check names its command.** "Tests pass" without a command and a count is not a
  result.
- **Do not simulate a capability the runtime lacks.** Sequential roles are legitimate;
  calling them concurrent is fabrication. Mark blocked capabilities `BLOCKED`.
- **Failure tests are executed, never described.** Say "introduced deliberately in a
  throwaway copy and detected by X" — never "a failure occurred".
- **Score every collaboration dimension, not only the ones that passed.** A scorecard
  with a category missing hides exactly the capability that was never demonstrated.
- **Stop the pipeline on a failed gate.** A failed review or QA sends the task back; it
  does not get merged with a note.
- **Cheapest check first.** A field-name comparison catches contract drift before an
  install, a database, or a browser is needed.
