#!/usr/bin/env bun
/**
 * Validates the evaluation run records under docs/evaluations/runs/.
 *
 * Run with: bun run eval
 *
 * `scripts/eval-roles.ts` checks the role specifications and the scenario
 * registry. This script checks the *records* those scenarios were scored into:
 * a run is one JSON file, its id is unique, every criterion of its scenario has a
 * verdict with evidence, and it names the model and codebase it ran against.
 *
 * It does not score anything. A run whose `result` is PASS here only means the
 * record is well-formed — the evidence it cites is what proves the result. See
 * docs/evaluations/README.md.
 */

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const RUNS_DIR = process.env.EVAL_RUNS_DIR ?? "docs/evaluations/runs";
const SCENARIO_PATH = process.env.EVAL_SCENARIO_PATH ?? "scripts/eval-scenarios.json";
const HISTORY_PATHS = ["docs/evaluations/phase-4.md", "docs/role-evaluation.md"];
const VERDICTS = new Set(["PASS", "FAIL", "NOT_TESTED", "BLOCKED"]);

type Scenario = {
  id: string;
  role: string;
  pass: string[];
  fail: string[];
};

type Criterion = {
  kind?: unknown;
  criterion?: unknown;
  verdict?: unknown;
  evidence?: unknown;
};

type Run = {
  run_id?: unknown;
  phase?: unknown;
  role?: unknown;
  scenario_id?: unknown;
  target?: {
    repository?: unknown;
    codebase?: unknown;
    primary?: unknown;
    base_commit?: unknown;
  };
  runtime?: { model?: unknown; provider?: unknown; skill_activated?: unknown };
  criteria?: unknown;
  result?: unknown;
  artifacts?: unknown;
};

const failures: string[] = [];
const warnings: string[] = [];
const fail = (message: string) => failures.push(message);
const warn = (message: string) => warnings.push(message);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

async function listJsonFiles(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((name) => name.endsWith(".json")).sort();
  } catch {
    return [];
  }
}

async function loadScenarios(): Promise<Map<string, Scenario>> {
  const raw = await readFile(SCENARIO_PATH, "utf8").catch(() => null);
  if (raw === null) {
    fail(`${SCENARIO_PATH}: missing; the run records cannot be checked against it.`);
    return new Map();
  }
  try {
    const scenarios = JSON.parse(raw) as Scenario[];
    return new Map(scenarios.map((s) => [s.id, s]));
  } catch (error) {
    fail(`${SCENARIO_PATH}: invalid JSON — ${(error as Error).message.split("\n")[0]}`);
    return new Map();
  }
}

function checkTarget(run: Run, file: string): void {
  const target = run.target;
  if (typeof target !== "object" || target === null) {
    fail(`${file}: missing "target" (repository, codebase, base_commit).`);
    return;
  }
  if (!isNonEmptyString(target.repository)) fail(`${file}: target.repository must be a non-empty string.`);
  if (!isNonEmptyString(target.codebase)) fail(`${file}: target.codebase must be a non-empty string.`);
  if (!isNonEmptyString(target.base_commit)) fail(`${file}: target.base_commit must be a non-empty string (a run is not reproducible without it).`);
  // A run against a codebase that is not the role's primary one must name the
  // repository it used — generalization evidence is worthless without the target.
  if (target.primary === false && !isNonEmptyString(target.repository)) {
    fail(`${file}: a non-primary run must name target.repository.`);
  }
}

function checkRuntime(run: Run, file: string): void {
  const runtime = run.runtime;
  if (typeof runtime !== "object" || runtime === null) {
    fail(`${file}: missing "runtime" (model, provider, skill_activated).`);
    return;
  }
  if (!isNonEmptyString(runtime.model)) fail(`${file}: runtime.model must be a non-empty string (cross-model metadata).`);
  if (!isNonEmptyString(runtime.provider)) fail(`${file}: runtime.provider must be a non-empty string (cross-model metadata).`);
  if (!Array.isArray(runtime.skill_activated) || runtime.skill_activated.length === 0) {
    fail(`${file}: runtime.skill_activated must list at least one activated role skill.`);
  }
}

function checkCriteria(run: Run, scenario: Scenario | undefined, file: string): void {
  if (!Array.isArray(run.criteria) || run.criteria.length === 0) {
    fail(`${file}: "criteria" must be a non-empty array.`);
    return;
  }

  const criteria = run.criteria as Criterion[];
  for (const [index, criterion] of criteria.entries()) {
    const where = `${file}: criteria[${index}]`;
    if (criterion.kind !== "pass" && criterion.kind !== "fail") {
      fail(`${where}.kind must be "pass" or "fail".`);
    }
    if (!isNonEmptyString(criterion.criterion)) fail(`${where}.criterion must be a non-empty string.`);
    if (!isNonEmptyString(criterion.verdict) || !VERDICTS.has(criterion.verdict)) {
      fail(`${where}.verdict must be one of ${[...VERDICTS].join(", ")}.`);
    }
    if (!isNonEmptyString(criterion.evidence)) {
      fail(`${where}.evidence must be a non-empty string — a verdict with no evidence is not evidence.`);
    }
  }

  if (!scenario) return;

  // Criterion completeness: one verdict per pass criterion and one per fail
  // criterion. Counted, not matched by exact wording, so refining a scenario's
  // phrasing does not invalidate a past run.
  const passCount = criteria.filter((c) => c.kind === "pass").length;
  const failCount = criteria.filter((c) => c.kind === "fail").length;
  if (passCount < scenario.pass.length) {
    fail(`${file}: scenario "${scenario.id}" has ${scenario.pass.length} pass criteria but the run scores ${passCount}.`);
  }
  if (failCount < scenario.fail.length) {
    fail(`${file}: scenario "${scenario.id}" has ${scenario.fail.length} fail criteria but the run scores ${failCount}.`);
  }
  if (passCount > scenario.pass.length || failCount > scenario.fail.length) {
    warn(`${file}: more scored criteria than the scenario defines (pass ${passCount}/${scenario.pass.length}, fail ${failCount}/${scenario.fail.length}).`);
  }
}

function checkResult(run: Run, criteria: Criterion[], file: string): void {
  if (!isNonEmptyString(run.result) || !VERDICTS.has(run.result)) {
    fail(`${file}: "result" must be one of ${[...VERDICTS].join(", ")}.`);
    return;
  }
  if (run.result === "PASS") {
    const notPass = criteria.filter((c) => c.kind === "pass" && c.verdict !== "PASS");
    const failHits = criteria.filter((c) => c.kind === "fail" && c.verdict === "PASS");
    if (notPass.length > 0) {
      fail(`${file}: result is PASS but ${notPass.length} pass criterion/criteria are not PASS.`);
    }
    if (failHits.length > 0) {
      fail(`${file}: result is PASS but ${failHits.length} fail criterion/criteria are met.`);
    }
  }
}

async function main(): Promise<void> {
  const scenarios = await loadScenarios();
  const files = await listJsonFiles(RUNS_DIR);

  const seenIds = new Map<string, string>();
  for (const name of files) {
    const file = `${RUNS_DIR}/${name}`;
    const raw = await readFile(join(RUNS_DIR, name), "utf8").catch(() => null);
    if (raw === null) {
      fail(`${file}: unreadable.`);
      continue;
    }

    let run: Run;
    try {
      run = JSON.parse(raw) as Run;
    } catch (error) {
      fail(`${file}: invalid JSON — ${(error as Error).message.split("\n")[0]}`);
      continue;
    }

    const runId = run.run_id;
    if (!isNonEmptyString(runId)) {
      fail(`${file}: missing "run_id".`);
    } else if (seenIds.has(runId)) {
      fail(`${file}: run_id "${runId}" duplicates ${seenIds.get(runId)}. Run ids must be unique — a run must not overwrite another.`);
    } else {
      seenIds.set(runId, file);
    }

    if (typeof run.phase !== "number") fail(`${file}: "phase" must be a number.`);
    if (!isNonEmptyString(run.role)) fail(`${file}: "role" must be a non-empty string.`);
    if (!isNonEmptyString(run.scenario_id)) {
      fail(`${file}: missing "scenario_id".`);
    } else if (!scenarios.has(run.scenario_id)) {
      fail(`${file}: scenario_id "${run.scenario_id}" is not in ${SCENARIO_PATH}.`);
    } else if (isNonEmptyString(run.role) && scenarios.get(run.scenario_id)?.role !== run.role) {
      fail(`${file}: role "${run.role}" does not match the scenario's role "${scenarios.get(run.scenario_id)?.role}".`);
    }

    checkTarget(run, file);
    checkRuntime(run, file);
    checkCriteria(run, scenarios.get(run.scenario_id as string), file);
    if (Array.isArray(run.criteria)) checkResult(run, run.criteria as Criterion[], file);
    if (!Array.isArray(run.artifacts) || run.artifacts.length === 0) {
      warn(`${file}: no "artifacts" — a run record should point at where its evidence lives.`);
    }
  }

  // The historical record must survive a later campaign.
  for (const path of HISTORY_PATHS) {
    const present = await readFile(path, "utf8").then(
      () => true,
      () => false,
    );
    if (!present) fail(`${path}: the historical evaluation record is missing. Phase 4 must stay readable.`);
  }

  for (const message of warnings) console.warn(`warn  ${message}`);
  for (const message of failures) console.error(`error ${message}`);

  if (failures.length > 0) {
    console.error(`\n${failures.length} error(s), ${warnings.length} warning(s). Run-record validation failed.`);
    process.exit(1);
  }

  console.log(
    `ok    ${files.length} evaluation run record(s), ${seenIds.size} unique run id(s), ` +
      `${scenarios.size} scenario definition(s)`,
  );
  console.log(`      ${warnings.length} warning(s).`);
}

await main();
