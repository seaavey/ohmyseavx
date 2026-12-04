#!/usr/bin/env bun
/**
 * Checks that the engineering role skills declare everything the role standards
 * require, and that the evaluation scenarios are in place.
 *
 * Run with: bun run eval
 *
 * This does NOT measure how well an agent performs the scenarios. It cannot: that
 * needs a model, a codebase, and a run. What it verifies is the mechanical part —
 * that each engineering role states its operating procedures, its standards, its
 * boundaries, its escalation conditions, and its completion criteria, and that each
 * scenario in scripts/eval-scenarios.json has pass/fail criteria defined.
 *
 * Reporting a pass here as "the role works" would be a fabricated result. The
 * scoring procedure for a real run is documented in docs/role-evaluation.md and is
 * performed by a human or an agent against a real task, not by this script.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";

const ROLES = ["backend-engineer", "frontend-engineer"];

/** Sections each role skill must contain, with the heading text to look for. */
const REQUIRED_SECTIONS: Array<[label: string, pattern: RegExp]> = [
  ["a When to Use section", /^## When to Use$/m],
  ["operating procedures", /^## Operating procedures$/m],
  ["a standards section", /^## Standards$/m],
  ["a boundaries section", /^## Boundaries$/m],
  ["collaborating roles", /^## Collaborating roles$/m],
  ["escalation conditions", /^## Escalation$/m],
  ["completion criteria", /^## Completion criteria$/m],
  ["a delivery report format", /Delivery report|Evidence:/],
  ["an explicit non-runtime disclaimer", /not come with|does not come with|Claims no tool|not a worker, a daemon, or a permission grant/],
];

/** Procedures each engineering role must name, keyed by the phrase a reader sees. */
const REQUIRED_PROCEDURES: Record<string, string[]> = {
  "backend-engineer": [
    "reconnaissance",
    "conventions",
    "contract",
    "transaction",
    "concurrency",
    "context",
    "security",
    "test",
    "regression",
    "profiling",
  ],
  "frontend-engineer": [
    "architecture",
    "conventions",
    "responsive",
    "state",
    "loading",
    "accessib",
    "test",
    "regression",
    "performance",
  ],
};

type Scenario = {
  id: string;
  role: string;
  scenario: string;
  intent: string;
  pass: string[];
  fail: string[];
};

const pad = (v: string, w: number) => v.padEnd(w).slice(0, w);

async function main(): Promise<void> {
  const failures: string[] = [];

  // 1. Every engineering role skill carries the required sections.
  for (const role of ROLES) {
    const path = join("skills", "roles", role, "SKILL.md");
    const body = await readFile(path, "utf8").catch(() => null);
    if (body === null) {
      failures.push(`${path}: missing`);
      continue;
    }

    const procedures = REQUIRED_PROCEDURES[role] ?? [];
    const missing: string[] = [];
    for (const [label, pattern] of REQUIRED_SECTIONS) {
      if (!pattern.test(body)) missing.push(label);
    }
    const lowered = body.toLowerCase();
    for (const procedure of procedures) {
      if (!lowered.includes(procedure)) missing.push(`a "${procedure}" procedure`);
    }

    if (missing.length > 0) {
      failures.push(`${path}: ${missing.join(", ")}`);
      console.log(`FAIL  ${role} — missing ${missing.length} required section(s)`);
    } else {
      console.log(
        `ok    ${role}: all ${REQUIRED_SECTIONS.length} sections and ${procedures.length} procedure areas present`,
      );
    }

    // The references the skill points at must exist.
    for (const match of body.matchAll(/\]\((references\/[^)\s]+)\)/g)) {
      const rel = match[1];
      if (!rel) continue;
      const target = join("skills", "roles", role, rel);
      if (!(await readFile(target, "utf8").catch(() => null))) {
        failures.push(`${path}: references "${rel}", which does not exist`);
      }
    }
  }

  // 2. Every evaluation scenario defines pass and fail criteria.
  const scenarioPath = "scripts/eval-scenarios.json";
  const raw = await readFile(scenarioPath, "utf8").catch(() => null);
  if (raw === null) {
    failures.push(`${scenarioPath}: missing`);
  } else {
    let scenarios: Scenario[];
    try {
      scenarios = JSON.parse(raw) as Scenario[];
    } catch (error) {
      failures.push(`${scenarioPath}: invalid JSON — ${(error as Error).message.split("\n")[0]}`);
      scenarios = [];
    }

    const seen = new Set<string>();
    for (const scenario of scenarios) {
      const problems: string[] = [];
      for (const field of ["id", "role", "scenario", "intent"] as const) {
        if (typeof scenario[field] !== "string" || scenario[field].length === 0) problems.push(`missing "${field}"`);
      }
      if (!Array.isArray(scenario.pass) || scenario.pass.length < 2) problems.push('needs at least 2 "pass" criteria');
      if (!Array.isArray(scenario.fail) || scenario.fail.length < 2) problems.push('needs at least 2 "fail" criteria');
      if (scenario.id && seen.has(scenario.id)) problems.push(`duplicate id "${scenario.id}"`);
      if (scenario.id) seen.add(scenario.id);
      if (scenario.role && !ROLES.includes(scenario.role)) problems.push(`unknown role "${scenario.role}"`);

      if (problems.length > 0) failures.push(`${scenarioPath}#${scenario.id ?? "?"}: ${problems.join(", ")}`);
    }

    console.log(
      failures.length === 0
        ? `ok    ${scenarios.length} evaluation scenario(s), each with pass and fail criteria`
        : "FAIL  evaluation scenarios",
    );
    for (const scenario of scenarios) {
      console.log(`      ${pad(scenario.role, 18)} ${scenario.scenario}`);
    }
  }

  if (failures.length > 0) {
    console.error(`\n${failures.length} problem(s):`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }

  console.log(
    "\nok    engineering roles declare their procedures and the scenarios are defined." +
      "\n      This checks the specification, not the performance — see docs/role-evaluation.md.",
  );
}

await main();
