#!/usr/bin/env bun
/**
 * Prints the name of every discoverable skill, one per line.
 *
 * The walk mirrors the Skills CLI: container directory `skills/`, at most three
 * levels deep, stopping at the first SKILL.md on a branch. Dependency-free and
 * shared with scripts/catalog.ts and scripts/test-skills.ts.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const SKILLS_ROOT = "skills";
const MAX_DEPTH = 3;

export type DiscoveredSkill = {
  /** Frontmatter name, which must equal the folder name. */
  name: string;
  /** Skill directory, relative to the repository root. */
  dir: string;
};

/** Reads the `name` field from a SKILL.md frontmatter block. */
async function readName(skillFile: string): Promise<string | null> {
  const raw = await readFile(skillFile, "utf8").catch(() => "");
  const normalised = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!normalised.startsWith("---\n")) return null;
  const end = normalised.indexOf("\n---", 3);
  if (end === -1) return null;
  const match = /^name:\s*(.+)$/m.exec(normalised.slice(4, end + 1));
  return match?.[1] ? match[1].trim().replace(/^["']|["']$/g, "") : null;
}

const isDirectory = (path: string) =>
  stat(path).then(
    (s) => s.isDirectory(),
    () => false,
  );

/** Collects every discoverable skill directory. */
export async function findSkills(root = SKILLS_ROOT, depth = 1): Promise<DiscoveredSkill[]> {
  if (depth > MAX_DEPTH) return [];
  const found: DiscoveredSkill[] = [];

  for (const entry of await readdir(root).catch(() => [])) {
    if (entry.startsWith(".")) continue;
    const dir = join(root, entry);
    if (!(await isDirectory(dir))) continue;

    const skillFile = join(dir, "SKILL.md");
    if (
      await stat(skillFile).then(
        (s) => s.isFile(),
        () => false,
      )
    ) {
      found.push({ name: (await readName(skillFile)) ?? entry, dir });
      continue;
    }

    found.push(...(await findSkills(dir, depth + 1)));
  }

  return found;
}

if (import.meta.main) {
  for (const { name } of (await findSkills()).sort((a, b) => a.name.localeCompare(b.name))) {
    console.log(name);
  }
}
