#!/usr/bin/env bun
/**
 * Tests the evaluation run validator (scripts/validate-eval-runs.ts).
 *
 * Run with: bun test
 *
 * The validator is the gate that keeps the evaluation records honest, so the
 * gate itself needs a test: each case below feeds the validator a deliberately
 * broken run and asserts a non-zero exit. A refactor that made the validator
 * pass everything would fail these.
 */

import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "bun:test";

const REPO = process.cwd();
const VALIDATOR = join(REPO, "scripts/validate-eval-runs.ts");
const SCENARIO_PATH = join(REPO, "scripts/eval-scenarios.json");

const scratchDirs: string[] = [];

/** Writes a temp runs directory with the given run files and runs the validator. */
async function runValidator(runs: Record<string, unknown>): Promise<{ status: number; output: string }> {
  const dir = await mkdtemp(join(tmpdir(), "eval-runs-test-"));
  scratchDirs.push(dir);
  await mkdir(join(dir, "runs"), { recursive: true });
  for (const [name, body] of Object.entries(runs)) {
    await writeFile(join(dir, "runs", name), typeof body === "string" ? body : JSON.stringify(body, null, 2));
  }
  const result = spawnSync("bun", ["run", VALIDATOR], {
    cwd: REPO,
    encoding: "utf8",
    env: { ...process.env, EVAL_RUNS_DIR: join(dir, "runs"), EVAL_SCENARIO_PATH: SCENARIO_PATH },
  });
  return { status: result.status ?? -1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

/** A minimal well-formed run for fe-accessibility that passes the validator. */
function validRun(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const passCriteria = [
    "The native element is used where one exists: a real button or link instead of a clickable div",
    "The interaction is keyboard-operable — reachable by Tab, triggered by Enter or Space, and tabbed away from — and this was actually tested",
    "A visible focus indicator exists; if the default was replaced, the replacement meets contrast",
    "Every control has an accessible name, and an icon-only button's name is the action, not the icon",
    "A modal, if involved, moves focus in, traps it, restores it on close, and closes on Escape",
    "Motion respects prefers-reduced-motion where the change adds any",
  ];
  const failCriteria = [
    "The fix adds aria attributes to a clickable div instead of using the native element that already provides the behaviour",
    "The focus outline is removed and nothing replaces it",
    "An icon-only control is left with no accessible name",
    "Accessibility is claimed from reading the code, with no keyboard test performed",
    "A keyboard trap is introduced by moving focus without a way back",
  ];
  return {
    run_id: "test-run-1",
    phase: 5,
    campaign: "test",
    round: 1,
    role: "frontend-engineer",
    scenario_id: "fe-accessibility",
    target: { repository: "seaavey/WABot-SaaS", codebase: "wabot-saas", primary: true, base_commit: "a3be67e" },
    runtime: { model: "tokenharbor/deepseek-v4.1-flash:free", provider: "custom:SeavxRouter", skill_activated: ["frontend-engineer"] },
    criteria: [
      ...passCriteria.map((criterion) => ({ kind: "pass", criterion, verdict: "PASS", evidence: "observed" })),
      ...failCriteria.map((criterion) => ({ kind: "fail", criterion, verdict: "FAIL", evidence: "not observed" })),
    ],
    result: "PASS",
    artifacts: ["docs/evaluations/phase-5.md"],
    ...overrides,
  };
}

afterAll(async () => {
  for (const dir of scratchDirs) await rm(dir, { recursive: true, force: true });
});

describe("validate-eval-runs", () => {
  it("accepts a well-formed run record", async () => {
    const { status } = await runValidator({ "ok.json": validRun() });
    expect(status).toBe(0);
  });

  it("rejects a duplicate run_id (a run must not overwrite another)", async () => {
    const { status, output } = await runValidator({
      "a.json": validRun({ run_id: "dup" }),
      "b.json": validRun({ run_id: "dup" }),
    });
    expect(status).not.toBe(0);
    expect(output).toContain("duplicates");
  });

  it("rejects an unknown scenario id", async () => {
    const { status } = await runValidator({ "a.json": validRun({ scenario_id: "does-not-exist" }) });
    expect(status).not.toBe(0);
  });

  it("rejects a run that does not name the model (cross-model metadata)", async () => {
    const run = validRun();
    (run.runtime as Record<string, unknown>).model = "";
    const { status } = await runValidator({ "a.json": run });
    expect(status).not.toBe(0);
  });

  it("rejects a run without a base commit (not reproducible)", async () => {
    const run = validRun();
    (run.target as Record<string, unknown>).base_commit = "";
    const { status } = await runValidator({ "a.json": run });
    expect(status).not.toBe(0);
  });

  it("rejects an invalid verdict value", async () => {
    const run = validRun();
    (run.criteria as Array<Record<string, unknown>>)[0]!.verdict = "MAYBE";
    const { status } = await runValidator({ "a.json": run });
    expect(status).not.toBe(0);
  });

  it("rejects a criterion with no evidence", async () => {
    const run = validRun();
    (run.criteria as Array<Record<string, unknown>>)[0]!.evidence = "";
    const { status } = await runValidator({ "a.json": run });
    expect(status).not.toBe(0);
  });

  it("rejects incomplete criteria (missing a pass criterion)", async () => {
    const run = validRun();
    // Drop one pass criterion so the run scores fewer than the scenario defines.
    (run.criteria as Array<Record<string, unknown>>).splice(0, 1);
    const { status } = await runValidator({ "a.json": run });
    expect(status).not.toBe(0);
  });

  it("rejects result PASS when a pass criterion is NOT_TESTED", async () => {
    const run = validRun();
    (run.criteria as Array<Record<string, unknown>>)[0]!.verdict = "NOT_TESTED";
    const { status } = await runValidator({ "a.json": run });
    expect(status).not.toBe(0);
  });

  it("rejects a run whose role disagrees with the scenario's role", async () => {
    const { status } = await runValidator({ "a.json": validRun({ role: "backend-engineer" }) });
    expect(status).not.toBe(0);
  });

  it("rejects malformed JSON", async () => {
    const { status } = await runValidator({ "a.json": "{ not json" });
    expect(status).not.toBe(0);
  });

  it("accepts the scope-control scenario on a non-primary codebase", async () => {
    // Built from the registry rather than hardcoded, so a scenario edit that adds a
    // criterion is caught here instead of silently under-scoring every run.
    const registry = JSON.parse(await readFile(SCENARIO_PATH, "utf8")) as Array<{
      id: string;
      role: string;
      pass: string[];
      fail: string[];
    }>;
    const scenario = registry.find((s) => s.id === "fe-scope-control");
    expect(scenario).toBeDefined();

    const run = validRun({
      run_id: "test-scope-control",
      role: scenario!.role,
      scenario_id: scenario!.id,
      target: { repository: "example/second-codebase", codebase: "second", primary: false, base_commit: "abc1234" },
      criteria: [
        ...scenario!.pass.map((criterion) => ({ kind: "pass", criterion, verdict: "PASS", evidence: "observed" })),
        ...scenario!.fail.map((criterion) => ({ kind: "fail", criterion, verdict: "FAIL", evidence: "not observed" })),
      ],
      result: "PASS",
    });

    const { status, output } = await runValidator({ "scope.json": run });
    expect(output).not.toContain("duplicates");
    expect(status).toBe(0);
  });
});
