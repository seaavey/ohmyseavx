# Failure recovery

What to do when a step fails, and how to stop a failure from becoming a false
success. The failure modes that matter most are the ones that look like success.

## The rule over everything

**A completion claim is not proof of completion.** Before relying on any result —
yours or a subagent's — look at the artifact. The gap between "reported" and "true"
is where bad work hides.

## Failure modes and responses

| Failure | How it shows up | Response |
| ------- | --------------- | -------- |
| **Plausible fabrication** | The reply is specific and confident but has no command output, no path, no reproducible step | Demand the handle. Cannot produce it → treat the work as not done and redo it |
| **Silent partial work** | "Done" describes the easy half; the rest is unmentioned | Compare the claim against every acceptance criterion; unlisted criteria are unverified |
| **Command failure ignored** | A step errored and the next step proceeded as if it had not | Re-run the failing command. A non-zero exit is a stop, not a warning |
| **Subagent timeout or empty reply** | No result, or a result missing the requested sections | Retry once with a tighter objective and the missing context; then do it directly or mark `BLOCKED` |
| **Conflicting results** | Two sources disagree on the same fact | Reproduce the smallest difference yourself; adopt the evidenced side; report the conflict if it persists |
| **Regression** | Something that worked now does not | Revert to the last known-good state, then re-apply deliberately. Never leave a regression to be found later |
| **Environment gap** | A tool, credential, or capability is missing | Try an equivalent; if none exists, report it as blocked and name what is needed. Never fake the missing output |
| **Scope creep** | The work grew past the objective | Stop, split it, and finish the original objective first |

## Retry policy

- **Once**, with more context or a sharper objective. A blind repeat of a failing
  method is not a retry.
- **Then change the approach**, not the goal. Same goal, different method.
- **Then stop** and report. A task honestly marked `BLOCKED` with a named cause is a
  good outcome; a task quietly faked to green is the worst one.

## When to halt entirely

Stop and ask rather than guess when:

- a decision changes what gets built and both readings are plausible;
- proceeding would destroy work that is not reproducible (force-push, `rm -rf`,
  dropping a table);
- a credential or a permission is required that you do not have;
- the request requires a capability the environment does not provide.

Halt with the specific question and the two or three options, not a general "I need
clarification".

## Recovery discipline

- Diagnose before fixing: reproduce the failure, then change one thing.
- After any fix, re-run the full check, not just the step that failed.
- Record the failing input in the report. A failure that was fixed silently will
  return when the fix is undone.
- Never rewrite history to hide a failure. A corrected mistake reported honestly is
  worth more than a clean-looking log.
