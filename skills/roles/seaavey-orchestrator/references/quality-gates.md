# Quality gates

The conditions a task must meet before it can be called `VERIFIED`, and before it can
be called `DONE`. Gates are checks with a pass condition, not a review ceremony: if a
gate cannot be evaluated, the task is unverified, not approved.

Apply the gates that the task actually has. Do not invent gates to look thorough, and
do not skip one because the task "feels" done.

## The gates

| Gate | Applies to | Passes when |
| ---- | ---------- | ----------- |
| **Requirements** | Every task | Each acceptance criterion was checked against evidence, one by one. Not "looks right" — checked. |
| **Implementation review** | Any code change | The change does what it claims, and its error and boundary paths are handled. Reviewed in context, not as a diff alone. |
| **Test verification** | Any task with tests | The tests were run and their output seen, not assumed. A test that was not run is not evidence. |
| **Security** | Changes touching input, auth, secrets, or dependencies | No secret material committed, untrusted input validated at the sink, and any dependency change is intentional. |
| **Documentation** | Any change that alters behaviour, structure, or usage | The docs describing the change match what was built. Stale docs are a regression. |
| **Contract agreement** | A change split across two owners (backend/frontend, service/client) | The wire shape one side emits was compared with the shape the other side consumes — by parsing both, not by reading one and assuming |
| **Independence** | Any gate whose value comes from being done by someone else | The reviewer was not the author, in a session the author did not control. Same session and model does not pass this gate, however careful the review |
| **Regression** | Any change to existing behaviour | What worked before still works, shown by a test or a before/after check. |
| **Final acceptance** | Every task before `DONE` | The `VERIFIED` result satisfies the original objective, not just the subtask. |

## VERIFIED

A task is `VERIFIED` when **every applicable gate above passes and the evidence for
each is recorded in the task's evidence field**. Concretely:

- Each acceptance criterion has a named check and its observed result.
- The checks were run by the verifier, not reported by the producer.
- Any gate that could not be evaluated is listed explicitly as unverified, and the
  task is **not** `VERIFIED`.

Verification is done by someone other than the producer where the environment allows
it — a second subagent, or the orchestrator re-running the check. A producer
marking its own work verified is a claim, not a verification.

## DONE

A task is `DONE` only via `VERIFIED`, and only when:

- its result is accepted into the final deliverable (not merely correct in isolation);
- any dependent task it was blocking can now proceed;
- the documentation gate is satisfied for anything a user will read;
- the orchestrator has re-confirmed the one check that matters most, first-hand.

## Failing a gate

A failed gate returns the task to `IN_PROGRESS` with the failing check attached. It
is not waived, and it is not cancelled. Two failed retries with the same approach
mean the approach is wrong: change it, or move the task to `BLOCKED` with the reason.

Never mark a gate as passed to unblock progress. A gate that can be skipped under
pressure is not a gate.

## Cheap gates, run always

- Did the command actually run, or is the result remembered?
- Does the quoted output belong to the command shown?
- Do headings, counts, and file lists match reality?
- Does every file referenced in the change exist?
- Is the working tree in the state the report claims?
