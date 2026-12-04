#!/usr/bin/env bun
/** Prints the names of every skill in this repository, one per line. */

import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const SKILLS_ROOT = "skills";

async function walk(dir: string, depth = 1): Promise<string[]> {
  if (depth > 3) return [];
  const names: string[] = [];
  for (const entry of await readdir(dir).catch(() => [])) {
    if (entry.startsWith(".")) continue;
    const path = join(dir, entry);
    if (!(await stat(path).catch(() => null))?.isDirectory()) continue;
    if (
      await stat(join(path, "SKILL.md")).then(
        (s) => s.isFile(),
        () => false,
      )
    ) {
      names.push(entry);
      continue;
    }
    names.push(...(await walk(path, depth + 1)));
  }
  return names;
}

for (const name of (await walk(SKILLS_ROOT)).sort()) console.log(name);
