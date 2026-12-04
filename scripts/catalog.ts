#!/usr/bin/env bun
/**
 * Prints the role catalog from every references/registry.json in the repository.
 *
 * Run with: bun run catalog
 *
 * Read-only. The registry is a catalog of roles the orchestrator may delegate to;
 * it is not a runtime, and nothing here spawns or schedules anything.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { findSkills } from "./list-skill-names";

type Role = {
  id: string;
  name: string;
  category: string;
  status: string;
  maturity?: string | null;
  mission?: string;
  skill?: string | null;
};

const asRoles = (parsed: unknown): Role[] => {
  const roles = (parsed as { roles?: unknown }).roles;
  return Array.isArray(roles) ? (roles as Role[]) : [];
};

const pad = (value: string, width: number) => value.padEnd(width).slice(0, width);

const statusLabel = (role: Role) => {
  if (role.status !== "implemented") return role.status;
  return `${role.status} (${role.maturity ?? "unset"})`;
};

async function main(): Promise<void> {
  const skills = await findSkills();
  let roleCount = 0;
  let wroteHeader = false;

  for (const { dir } of skills) {
    const registryPath = join(dir, "references", "registry.json");
    const raw = await readFile(registryPath, "utf8").catch(() => null);
    if (raw === null) continue;

    let roles: Role[];
    try {
      roles = asRoles(JSON.parse(raw));
    } catch {
      console.error(`error ${registryPath} is not valid JSON.`);
      process.exit(1);
    }

    if (!wroteHeader) {
      console.log(`${pad("ID", 22)} ${pad("CATEGORY", 15)} ${pad("STATUS", 26)} NAME`);
      console.log("-".repeat(94));
      wroteHeader = true;
    }

    for (const role of roles.sort((a, b) => a.id.localeCompare(b.id))) {
      roleCount += 1;
      console.log(`${pad(role.id, 22)} ${pad(role.category, 15)} ${pad(statusLabel(role), 26)} ${role.name}`);
    }
  }

  if (roleCount === 0) {
    console.log("No role registries found.");
    return;
  }

  const planned = skills.length;
  console.log("");
  console.log(`${roleCount} role(s) across ${planned} skill(s).`);
  console.log(
    "planned roles are designed but have no skill file and are not installable; " +
      "see references/agent-registry.md.",
  );
}

await main();
