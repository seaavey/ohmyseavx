import { afterAll, describe, expect, it } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const created: string[] = [];

const CONTRACT = `# Contract

## Objective
Ship it.
## API contract
GET /x
## Validation rules
none
## Error behaviour
as before
## Acceptance criteria
1. it works
## Out of scope
everything else
## Ownership
| path | owner |
## Version 1.0
`;

const EXISTING_DELIVERABLE = "docs/evaluations/phase-6/feature-contract.md";

function taskGraph(tasks: unknown[]): string {
  return JSON.stringify({ phase: 6, tasks }, null, 2);
}

function validTask(overrides: Record<string, unknown> = {}) {
  return {
    id: "T01",
    objective: "do the thing",
    role: "backend-engineer",
    dependencies: [],
    scope: "one file",
    deliverables: [EXISTING_DELIVERABLE],
    acceptance: "it works",
    verification: "go test",
    status: "DONE",
    owner_files: ["backend/file.go"],
    ...overrides,
  };
}

async function fixture(mutate?: (dir: string) => Promise<void>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "collab-"));
  created.push(dir);
  await mkdir(join(dir, "agent-assignments"), { recursive: true });
  await mkdir(join(dir, "reports"), { recursive: true });
  await mkdir(join(dir, "failures"), { recursive: true });
  await mkdir(join(dir, "evidence"), { recursive: true });

  await writeFile(join(dir, "feature-contract.md"), CONTRACT);
  await writeFile(join(dir, "task-graph.json"), taskGraph([validTask()]));
  await writeFile(join(dir, "agent-assignments", "T01-backend.md"), "brief");
  await writeFile(
    join(dir, "reports", "T01-backend.md"),
    "## T01\n- Status: DONE\n- Commands executed: go test\n- Acceptance criteria results: PASS\n",
  );
  for (const name of ["A", "B", "C"]) {
    await writeFile(
      join(dir, "failures", `${name}-case.md`),
      "# Case\n\n**Setup**\n\n**Observed**\n\n**Disposition**\n",
    );
  }
  await writeFile(join(dir, "evidence", "T01.patch"), "diff --git a/x b/x\n");
  await writeFile(join(dir, "integration-results.md"), "integrated\n");
  await writeFile(join(dir, "runtime.md"), "single session\n");

  if (mutate) await mutate(dir);
  return dir;
}

function run(dir: string) {
  const proc = Bun.spawnSync(["bun", "run", "scripts/validate-collaboration.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, COLLAB_DIR: dir },
    stderr: "pipe",
    stdout: "pipe",
  });
  return {
    code: proc.exitCode,
    out: `${proc.stdout.toString()}${proc.stderr.toString()}`,
  };
}

afterAll(async () => {
  for (const dir of created) await rm(dir, { recursive: true, force: true });
});

describe("validate-collaboration", () => {
  it("accepts a well-formed campaign directory", async () => {
    const result = run(await fixture());
    expect(result.out).toContain("ok    1 collaboration task(s)");
    expect(result.code).toBe(0);
  });

  it("rejects a dependency cycle", async () => {
    const dir = await fixture(async (d) => {
      await writeFile(
        join(d, "task-graph.json"),
        taskGraph([
          validTask({ id: "T01", dependencies: ["T02"] }),
          validTask({ id: "T02", dependencies: ["T01"], owner_files: ["b.go"] }),
        ]),
      );
      await writeFile(join(d, "reports", "T02-backend.md"), "## T02\n- Status: DONE\n- Commands executed: x\n- Acceptance criteria results: PASS\n");
      await writeFile(join(d, "agent-assignments", "T02-backend.md"), "brief");
    });
    const result = run(dir);
    expect(result.out).toContain("cycle");
    expect(result.code).toBe(1);
  });

  it("rejects one file with two owners", async () => {
    const dir = await fixture(async (d) => {
      await writeFile(
        join(d, "task-graph.json"),
        taskGraph([validTask(), validTask({ id: "T02", owner_files: ["backend/file.go"] })]),
      );
      await writeFile(join(d, "reports", "T02-backend.md"), "## T02\n- Status: DONE\n- Commands executed: x\n- Acceptance criteria results: PASS\n");
      await writeFile(join(d, "agent-assignments", "T02-backend.md"), "brief");
    });
    const result = run(dir);
    expect(result.out).toContain("owned by both");
    expect(result.code).toBe(1);
  });

  it("rejects a DONE task whose deliverable does not exist", async () => {
    const dir = await fixture(async (d) => {
      await writeFile(join(d, "task-graph.json"), taskGraph([validTask({ deliverables: ["docs/nope.md"] })]));
    });
    const result = run(dir);
    expect(result.out).toContain("does not exist");
    expect(result.code).toBe(1);
  });

  it("rejects a role that is not implemented", async () => {
    const dir = await fixture(async (d) => {
      await writeFile(join(d, "task-graph.json"), taskGraph([validTask({ role: "wizard" })]));
    });
    const result = run(dir);
    expect(result.out).toContain("not an implemented role");
    expect(result.code).toBe(1);
  });

  it("rejects a report that contradicts the graph", async () => {
    const dir = await fixture(async (d) => {
      await writeFile(
        join(d, "reports", "T01-backend.md"),
        "## T01\n- Status: PARTIAL\n- Commands executed: go test\n- Acceptance criteria results: FAIL\n",
      );
    });
    const result = run(dir);
    expect(result.out).toContain("the report says otherwise");
    expect(result.code).toBe(1);
  });

  it("rejects a contract that never defines the API", async () => {
    const dir = await fixture(async (d) => {
      await writeFile(join(d, "feature-contract.md"), "# Contract\n\n## Objective\nShip it.\n");
    });
    const result = run(dir);
    expect(result.out).toContain('no "API contract" section');
    expect(result.code).toBe(1);
  });

  it("rejects a campaign with fewer than three failure cases", async () => {
    const dir = await fixture(async (d) => {
      await rm(join(d, "failures", "C-case.md"));
    });
    const result = run(dir);
    expect(result.out).toContain("at least three are required");
    expect(result.code).toBe(1);
  });
});
