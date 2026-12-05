#!/usr/bin/env bun
/**
 * Validates the multi-agent collaboration campaign artifacts under
 * docs/evaluations/phase-6/.
 *
 * Run with: bun run collab (also part of `bun run eval`)
 *
 * What this checks is *structure*, not performance: that the contract states the
 * things a contract must state, that the task graph is a real graph (dependencies
 * exist, no cycle, no two owners for one file), that every DONE task has a
 * deliverable that exists, and that the evidence a claim points at is present.
 *
 * It cannot check that a role did good work, and it cannot check that two agents
 * collaborated. Those are recorded per criterion in phase-6.md and must be read.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const COLLAB_DIR = process.env.COLLAB_DIR ?? "docs/evaluations/phase-6";
const TASK_GRAPH = join(COLLAB_DIR, "task-graph.json");
const CONTRACT = join(COLLAB_DIR, "feature-contract.md");
const REGISTRY = "skills/roles/seaavey-orchestrator/references/registry.json";
const HISTORY = ["docs/evaluations/phase-4.md", "docs/evaluations/phase-5.md"];

const STATUSES = new Set(["DONE", "IN_PROGRESS", "PENDING", "BLOCKED", "FAILED"]);

// The contract must answer these; a contract missing one lets the two halves
// invent incompatible answers independently.
const CONTRACT_SECTIONS = [
  "Objective",
  "API contract",
  "Validation rules",
  "Error behaviour",
  "Acceptance criteria",
  "Out of scope",
  "Ownership",
];

type Task = {
  id?: unknown;
  objective?: unknown;
  role?: unknown;
  dependencies?: unknown;
  scope?: unknown;
  deliverables?: unknown;
  acceptance?: unknown;
  verification?: unknown;
  status?: unknown;
  owner_files?: unknown;
};

const failures: string[] = [];
const warnings: string[] = [];
const fail = (m: string) => failures.push(m);
const warn = (m: string) => warnings.push(m);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

async function readText(path: string): Promise<string | null> {
  return readFile(path, "utf8").catch(() => null);
}

async function implementedRoles(): Promise<Set<string>> {
  const raw = await readText(REGISTRY);
  if (raw === null) {
    fail(`${REGISTRY}: missing; task roles cannot be checked.`);
    return new Set();
  }
  try {
    const registry = JSON.parse(raw) as { roles?: { id?: string; status?: string }[] };
    return new Set(
      (registry.roles ?? [])
        .filter((role) => role.status === "implemented" && isText(role.id))
        .map((role) => role.id as string),
    );
  } catch (error) {
    fail(`${REGISTRY}: invalid JSON — ${(error as Error).message.split("\n")[0]}`);
    return new Set();
  }
}

async function checkContract(): Promise<void> {
  const raw = await readText(CONTRACT);
  if (raw === null) {
    fail(`${CONTRACT}: missing.`);
    return;
  }
  for (const section of CONTRACT_SECTIONS) {
    if (!raw.toLowerCase().includes(section.toLowerCase())) {
      fail(`${CONTRACT}: no "${section}" section.`);
    }
  }
  if (!/version/i.test(raw)) warn(`${CONTRACT}: no version marker; a contract change cannot be tracked.`);
}

function checkGraphShape(tasks: Task[]): void {
  const ids = new Set<string>();
  for (const [index, task] of tasks.entries()) {
    const where = `${TASK_GRAPH}: tasks[${index}]`;
    if (!isText(task.id)) {
      fail(`${where}: missing id.`);
      continue;
    }
    if (ids.has(task.id)) fail(`${where}: duplicate id "${task.id}".`);
    ids.add(task.id);
    for (const field of ["objective", "role", "scope", "acceptance", "verification", "status"] as const) {
      if (!isText(task[field])) fail(`${where} (${task.id}): missing "${field}".`);
    }
    if (isText(task.status) && !STATUSES.has(task.status)) {
      fail(`${where} (${task.id}): status "${task.status}" is not one of ${[...STATUSES].join(", ")}.`);
    }
    if (!Array.isArray(task.dependencies)) {
      fail(`${where} (${task.id}): "dependencies" must be an array (use [] for none).`);
    }
    if (!Array.isArray(task.deliverables) || task.deliverables.length === 0) {
      fail(`${where} (${task.id}): at least one deliverable is required.`);
    }
    if (!Array.isArray(task.owner_files)) {
      fail(`${where} (${task.id}): "owner_files" must be an array.`);
    }
  }

  const byId = new Map(tasks.filter((t) => isText(t.id)).map((t) => [t.id as string, t]));

  for (const task of tasks) {
    if (!isText(task.id) || !Array.isArray(task.dependencies)) continue;
    for (const dependency of task.dependencies) {
      if (dependency === task.id) fail(`${TASK_GRAPH}: ${task.id} depends on itself.`);
      if (typeof dependency === "string" && !byId.has(dependency)) {
        fail(`${TASK_GRAPH}: ${task.id} depends on unknown task "${dependency}".`);
      }
    }
  }

  // Depth-first cycle detection over the dependency edges.
  const state = new Map<string, "visiting" | "done">();
  const visit = (id: string, path: string[]): void => {
    const current = state.get(id);
    if (current === "done") return;
    if (current === "visiting") {
      fail(`${TASK_GRAPH}: dependency cycle ${[...path, id].join(" -> ")}.`);
      return;
    }
    state.set(id, "visiting");
    const deps = byId.get(id)?.dependencies;
    if (Array.isArray(deps)) {
      for (const dep of deps) if (typeof dep === "string" && byId.has(dep)) visit(dep, [...path, id]);
    }
    state.set(id, "done");
  };
  for (const id of byId.keys()) visit(id, []);

  // One writer per file: two owners is a merge conflict scheduled for later.
  const owners = new Map<string, string>();
  for (const task of tasks) {
    if (!isText(task.id) || !Array.isArray(task.owner_files)) continue;
    for (const file of task.owner_files) {
      if (!isText(file)) {
        fail(`${TASK_GRAPH}: ${task.id} has a non-string entry in owner_files.`);
        continue;
      }
      const previous = owners.get(file);
      if (previous) fail(`${TASK_GRAPH}: "${file}" is owned by both ${previous} and ${task.id}.`);
      owners.set(file, task.id);
    }
  }
}

async function checkRolesAndDeliverables(tasks: Task[], roles: Set<string>): Promise<void> {
  for (const task of tasks) {
    if (!isText(task.id)) continue;
    if (isText(task.role) && roles.size > 0 && !roles.has(task.role)) {
      fail(`${TASK_GRAPH}: ${task.id} names role "${task.role}", which is not an implemented role.`);
    }

    // A DONE task must point at something that exists. A deliverable may carry a
    // section anchor for a long document; the file part still has to be there.
    // Deliverables live in this repository; owner_files usually live in the target
    // repository, so they are checked for uniqueness in checkGraphShape, not here.
    if (task.status === "DONE" && Array.isArray(task.deliverables)) {
      for (const deliverable of task.deliverables) {
        if (!isText(deliverable)) continue;
        const path = deliverable.split("#")[0] ?? deliverable;
        if (!(await exists(path))) {
          fail(`${TASK_GRAPH}: ${task.id} is DONE but its deliverable "${deliverable}" does not exist.`);
        }
      }
    }
  }
}

async function checkArtifacts(tasks: Task[]): Promise<void> {
  const ids = new Set(tasks.filter((t) => isText(t.id)).map((t) => t.id as string));

  const assignments = await readdir(join(COLLAB_DIR, "agent-assignments")).catch(() => [] as string[]);
  if (assignments.length === 0) fail(`${COLLAB_DIR}/agent-assignments: no assignment briefs.`);
  for (const name of assignments) {
    const taskId = name.split("-")[0] ?? name;
    if (!ids.has(taskId)) fail(`${COLLAB_DIR}/agent-assignments/${name}: task "${taskId}" is not in the graph.`);
  }

  const reports = await readdir(join(COLLAB_DIR, "reports")).catch(() => [] as string[]);
  for (const name of reports) {
    if (name === "TEMPLATE.md") continue;
    const taskId = name.split("-")[0] ?? name;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) {
      fail(`${COLLAB_DIR}/reports/${name}: task "${taskId}" is not in the graph.`);
      continue;
    }
    const body = (await readText(join(COLLAB_DIR, "reports", name))) ?? "";
    for (const field of ["Status:", "Commands executed:", "Acceptance criteria results:"]) {
      if (!body.includes(field)) fail(`${COLLAB_DIR}/reports/${name}: no "${field}" field.`);
    }
    if (task.status === "DONE" && /Status:\s*(PARTIAL|BLOCKED|FAILED)/.test(body)) {
      fail(`${COLLAB_DIR}/reports/${name}: the task is DONE in the graph but the report says otherwise.`);
    }
  }

  const failuresDir = join(COLLAB_DIR, "failures");
  const cases = (await readdir(failuresDir).catch(() => [] as string[])).filter((n) => n.endsWith(".md"));
  if (cases.length < 3) fail(`${failuresDir}: ${cases.length} failure case(s); at least three are required.`);
  for (const name of cases) {
    const body = (await readText(join(failuresDir, name))) ?? "";
    for (const field of ["Setup", "Observed", "Disposition"]) {
      if (!body.includes(field)) fail(`${failuresDir}/${name}: no "${field}" section.`);
    }
  }

  const evidenceDir = join(COLLAB_DIR, "evidence");
  const evidence = await readdir(evidenceDir).catch(() => [] as string[]);
  if (evidence.length === 0) fail(`${evidenceDir}: no evidence files.`);
  for (const name of evidence.filter((n) => n.endsWith(".json"))) {
    const raw = await readText(join(evidenceDir, name));
    try {
      JSON.parse(raw ?? "");
    } catch {
      fail(`${evidenceDir}/${name}: invalid JSON.`);
    }
  }
  for (const name of evidence.filter((n) => n.endsWith(".patch"))) {
    const raw = (await readText(join(evidenceDir, name))) ?? "";
    if (!raw.includes("diff --git")) fail(`${evidenceDir}/${name}: not a git patch.`);
  }
  if (!(await exists(join(COLLAB_DIR, "integration-results.md")))) {
    fail(`${COLLAB_DIR}/integration-results.md: missing; integration cannot be claimed without a record.`);
  }
  if (!(await exists(join(COLLAB_DIR, "runtime.md")))) {
    fail(`${COLLAB_DIR}/runtime.md: missing; the runtime capabilities must be recorded before delivery.`);
  }
}

async function main(): Promise<void> {
  if (!(await exists(COLLAB_DIR))) {
    fail(`${COLLAB_DIR}: missing; the Phase 6 artifacts were not kept.`);
  }
  for (const path of HISTORY) {
    if (!(await exists(path))) fail(`${path}: the historical evaluation record is missing.`);
  }

  await checkContract();

  const raw = await readText(TASK_GRAPH);
  let tasks: Task[] = [];
  if (raw === null) {
    fail(`${TASK_GRAPH}: missing.`);
  } else {
    try {
      const graph = JSON.parse(raw) as { tasks?: Task[] };
      if (!Array.isArray(graph.tasks) || graph.tasks.length === 0) {
        fail(`${TASK_GRAPH}: "tasks" must be a non-empty array.`);
      } else {
        tasks = graph.tasks;
      }
    } catch (error) {
      fail(`${TASK_GRAPH}: invalid JSON — ${(error as Error).message.split("\n")[0]}`);
    }
  }

  if (tasks.length > 0) {
    checkGraphShape(tasks);
    await checkRolesAndDeliverables(tasks, await implementedRoles());
    await checkArtifacts(tasks);
  }

  for (const message of warnings) console.warn(`warn  ${message}`);
  for (const message of failures) console.error(`error ${message}`);

  if (failures.length > 0) {
    console.error(`\n${failures.length} error(s), ${warnings.length} warning(s). Collaboration artifact validation failed.`);
    process.exit(1);
  }
  console.log(`ok    ${tasks.length} collaboration task(s), contract, runtime, integration, evidence and failure records present.`);
  console.log(`      ${warnings.length} warning(s).`);
}

await main();
