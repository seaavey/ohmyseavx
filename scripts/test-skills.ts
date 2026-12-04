#!/usr/bin/env bun
/**
 * Verifies this repository the way a consumer experiences it.
 *
 * Run with: bun run test
 *
 * 1. Discovery — the Skills CLI lists every skill the repository publishes.
 * 2. Installation — each skill installs into a clean directory and lands at the
 *    expected agent path.
 * 3. Cleanliness — installing does not modify the source repository.
 *
 * Uses the real Skills CLI, not a simulation. Requires network on first run (the
 * CLI resolves itself) and a Node.js runtime for the CLI.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findSkills } from "./list-skill-names";

const REPO = process.cwd();
/** Agent passed to the CLI. */
const AGENT = "claude-code";
/** Its install directory — the agent name and the folder differ. */
const AGENT_DIR = ".claude";
const CLI_TIMEOUT_MS = 300_000;

const run = (args: string[], cwd: string) =>
  spawnSync("bunx", args, {
    cwd,
    encoding: "utf8",
    timeout: CLI_TIMEOUT_MS,
    env: { ...process.env, DISABLE_TELEMETRY: "1" },
  });

/** Stable hash of every file under skills/, to prove installation is read-only. */
async function hashSkillsTree(): Promise<string> {
  const hash = createHash("sha256");
  const walk = async (dir: string) => {
    for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const path = join(dir, entry.name);
      hash.update(path);
      if (entry.isDirectory()) await walk(path);
      else hash.update(await readFile(path));
    }
  };
  await walk(join(REPO, "skills"));
  return hash.digest("hex");
}

async function main(): Promise<void> {
  const skills = await findSkills();
  if (skills.length === 0) {
    console.error("error no skills found; nothing to test.");
    process.exit(1);
  }

  const failures: string[] = [];
  const names = skills.map((s) => s.name).sort();

  // 1. Discovery.
  const list = run(["skills", "add", ".", "--list"], REPO);
  const listing = `${list.stdout ?? ""}${list.stderr ?? ""}`;
  if (list.status !== 0) {
    failures.push(`'skills add . --list' exited ${list.status}`);
  }
  for (const name of names) {
    if (!listing.includes(name)) failures.push(`discovery: '${name}' missing from '--list' output`);
  }
  console.log(
    failures.length === 0
      ? `ok    discovery: ${names.length} skill(s) listed by the Skills CLI`
      : "FAIL  discovery",
  );

  // 3 (before install). Snapshot the source tree.
  const before = await hashSkillsTree();

  // 2. Installation.
  for (const skill of skills) {
    const target = await mkdtemp(join(tmpdir(), "ohmyseavx-test-"));
    try {
      const result = run(["skills", "add", REPO, "--skill", skill.name, "-a", AGENT, "-y"], target);
      const installed = await stat(join(target, AGENT_DIR, "skills", skill.name, "SKILL.md")).then(
        (s: { isFile: () => boolean }) => s.isFile(),
        () => false,
      );

      if (result.status === 0 && installed) {
        console.log(`ok    install: ${skill.name} -> ${AGENT_DIR}/skills/${skill.name}/SKILL.md`);
      } else {
        failures.push(
          `install: '${skill.name}' ${result.status !== 0 ? `exited ${result.status}` : "installed to an unexpected path"}`,
        );
        console.log(`FAIL  install: ${skill.name}`);
        if (result.stdout) console.log(result.stdout.trim().split("\n").slice(-5).join("\n"));
      }
    } finally {
      await rm(target, { recursive: true, force: true });
    }
  }

  // 3. The source repository must be untouched by installation.
  const after = await hashSkillsTree();
  if (before === after) {
    console.log("ok    install is read-only: skills/ unchanged");
  } else {
    failures.push("installing modified the source repository");
    console.log("FAIL  skills/ changed during installation");
  }

  if (failures.length > 0) {
    console.error(`\n${failures.length} failure(s):`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }

  console.log(`\nok    ${names.length} skill(s) discoverable and installable.`);
}

await main();
