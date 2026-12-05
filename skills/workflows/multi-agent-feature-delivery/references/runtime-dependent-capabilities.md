# Runtime-dependent capabilities

The workflow in `../SKILL.md` describes a process. What the process can actually do
depends on the runtime it runs in. Establish these before delegating, record the answers,
and let them change the plan.

| Capability | Why it matters | If absent |
| ---------- | -------------- | --------- |
| Spawn a separate agent with its own context | Real delegation; the orchestrator can work while the agent does | Run the roles in sequence yourself, and label the run single-agent |
| Return a result from that agent | The orchestrator can verify a deliverable | Treat the agent's tree or report file as the result channel |
| Concurrent sessions | Actual parallel execution | Sequence the tasks; do not describe them as parallel |
| Separate working directories or Git worktrees | Isolation, so one role cannot overwrite another | Clone to separate directories; never share one tree between two writers |
| A reviewer session independent of the builder | Independence of review; the main reason review catches anything | Perform a self-review, and score independence as BLOCKED rather than PASS |
| A distinct model/config for the reviewer | Cross-model evidence for maturity claims | Say single-model; do not claim cross-model comparison |
| Wall-clock timestamps around each task | Honest concurrency metrics | Report ordering and duration only if measured; invent no speedups |

## Recording the answer

Write a short capabilities note before the first assignment, in the artifact directory, with
one row per capability and the observation behind it. "The tool list contains no spawn
tool" is an observation. "The runtime probably supports agents" is not.

## What stays portable

- The **contract**, the **task graph**, **ownership**, and **acceptance criteria** do not
  depend on the runtime. They are worth producing even for a single agent.
- The **isolation** and **integration** steps work with worktrees, clones, or patches.
- **Failure experiments** run in any copy of the tree; they need no agent at all.

## What does not transfer

A claim that "agents collaborated" does not transfer from one runtime to another. Neither
does a claim of parallelism, independence, or speedup. Re-measure in the runtime where the
claim is made, or state the limitation.
