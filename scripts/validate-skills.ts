#!/usr/bin/env bun
/**
 * Validates every skill published by this repository.
 *
 * Run with: bun run scripts/validate-skills.ts
 *
 * The checks mirror the rules documented at
 * https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md
 * so that a passing run means the Skills CLI can discover and install
 * what we publish. No third-party dependencies: frontmatter is parsed
 * with Bun's built-in YAML parser.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, sep } from "node:path";

/** Container directory the Skills CLI walks, per the official docs. */
const SKILLS_ROOT = "skills";
/** The CLI walks each container directory up to three levels deep. */
const MAX_DEPTH = 3;
/** Skill names are lowercase alphanumeric segments joined by hyphens. */
const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Descriptions shorter than this are treated as placeholders. */
const MIN_DESCRIPTION_LENGTH = 20;
/** Case-insensitive substrings that indicate an unfinished description. */
const PLACEHOLDER_MARKERS = ["todo", "tbd", "fixme", "lorem ipsum", "placeholder", "xxx"];

type Finding = { level: "error" | "warning"; message: string };

type Skill = {
  /** Path to the skill directory, relative to the repository root. */
  dir: string;
  /** Absolute path to the SKILL.md file. */
  file: string;
  name?: string;
  description?: string;
};

const errors: Finding[] = [];
const warnings: Finding[] = [];
const record = (level: Finding["level"], message: string) => {
  (level === "error" ? errors : warnings).push({ level, message });
};

/** Normalises a path to forward slashes so output is stable across platforms. */
const posix = (path: string) => path.split(sep).join("/");

/** Lists entries of a directory, returning an empty array when it is absent. */
async function listDirectory(dir: string): Promise<string[]> {
  try {
    return await readdir(dir);
  } catch {
    return [];
  }
}

/**
 * Walks a container directory and collects every directory that holds a
 * SKILL.md, stopping at MAX_DEPTH exactly like the Skills CLI does.
 */
async function discoverSkills(root: string, depth = 1): Promise<Skill[]> {
  if (depth > MAX_DEPTH) return [];
  const found: Skill[] = [];
  const entries = await listDirectory(root);

  for (const entry of entries) {
    if (entry.startsWith(".")) continue;
    const dir = join(root, entry);
    const info = await stat(dir).catch(() => null);
    if (!info?.isDirectory()) continue;

    const skillFile = join(dir, "SKILL.md");
    const hasSkill = await stat(skillFile).then(
      (s) => s.isFile(),
      () => false,
    );

    if (hasSkill) {
      // A SKILL.md at this level shadows anything nested below it, so we
      // record the skill and refuse to descend any further.
      found.push({ dir: posix(dir), file: skillFile });
      for (const child of await discoverSkills(dir, depth + 1)) {
        record(
          "error",
          `${child.dir}/SKILL.md is shadowed by ${dir}/SKILL.md. ` +
            `The Skills CLI stops at the shallower SKILL.md, so this skill would never be discovered.`,
        );
      }
      continue;
    }

    // No SKILL.md here. Only descend when this directory's subdirectories could
    // still contain one — a directory of loose files is a plain validation
    // error, not an empty one.
    const children = await listDirectory(dir);
    const hasSubdirectory = (
      await Promise.all(
        children.map(async (child) =>
          (await stat(join(dir, child)).catch(() => null))?.isDirectory() ?? false,
        ),
      )
    ).some(Boolean);
    if (!hasSubdirectory) continue;

    found.push(...(await discoverSkills(dir, depth + 1)));
  }

  return found;
}

/** Splits YAML frontmatter from the markdown body. */
function splitFrontmatter(raw: string): { yaml?: string; body?: string; problem?: string } {
  const normalised = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");

  if (!normalised.startsWith("---\n")) {
    return { problem: "file must start with a '---' frontmatter delimiter on its own line" };
  }

  const end = normalised.indexOf("\n---", 3);
  if (end === -1) {
    return { problem: "frontmatter block is never closed with a '---' delimiter" };
  }

  const afterClose = normalised.slice(end + 4);
  if (afterClose !== "" && !afterClose.startsWith("\n")) {
    return { problem: "opening and closing '---' delimiters are misaligned" };
  }

  return { yaml: normalised.slice(4, end + 1), body: afterClose.replace(/^\n/, "") };
}

/** Reads and parses the frontmatter of a single skill. */
async function parseSkill(skill: Skill): Promise<void> {
  const raw = await readFile(skill.file, "utf8");
  const { yaml, body, problem } = splitFrontmatter(raw);

  if (problem) {
    record("error", `${skill.dir}/SKILL.md: ${problem}.`);
    return;
  }

  let parsed: unknown;
  try {
    parsed = (Bun as { YAML: { parse(input: string): unknown } }).YAML.parse(yaml ?? "");
  } catch (error) {
    // A description containing an unquoted colon is the usual cause. Report it
    // as a validation error instead of crashing with a stack trace.
    const detail = (error instanceof Error ? error.message : String(error)).split("\n")[0] ?? "";
    record(
      "error",
      `${skill.dir}/SKILL.md: frontmatter is not valid YAML — ${detail}. ` +
        `Quote any value that contains a colon or a leading '-', e.g. description: "Does X: with a colon".`,
    );
    return;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    record("error", `${skill.dir}/SKILL.md: frontmatter must be a YAML mapping of keys to values.`);
    return;
  }

  const data = parsed as Record<string, unknown>;
  const first = (value: unknown) =>
    Array.isArray(value) ? value.find((item) => typeof item === "string") : value;

  const name = first(data.name);
  const description = first(data.description);

  if (typeof name !== "string" || name.trim() === "") {
    record("error", `${skill.dir}/SKILL.md: missing a non-empty 'name' field in frontmatter.`);
  } else {
    skill.name = name.trim();
  }

  if (typeof description !== "string" || description.trim() === "") {
    record("error", `${skill.dir}/SKILL.md: missing a non-empty 'description' field in frontmatter.`);
  } else {
    skill.description = description.trim();
  }

  if (typeof data.name !== "undefined" && typeof data.name !== "string" && !Array.isArray(data.name)) {
    record("error", `${skill.dir}/SKILL.md: 'name' must be a string, got ${typeof data.name}.`);
  }
  if (
    typeof data.description !== "undefined" &&
    typeof data.description !== "string" &&
    !Array.isArray(data.description)
  ) {
    record("error", `${skill.dir}/SKILL.md: 'description' must be a string, got ${typeof data.description}.`);
  }

  const bodyText = body ?? "";
  if (bodyText.trim() === "") {
    record("error", `${skill.dir}/SKILL.md: frontmatter is followed by an empty body, so the skill has no instructions.`);
  }
}

/** Validates the naming conventions for a parsed skill. */
function checkNaming(skill: Skill): void {
  const { name } = skill;
  if (!name) return;
  const folder = skill.dir.split("/").pop() ?? "";

  if (!NAME_PATTERN.test(name)) {
    record(
      "error",
      `${skill.dir}/SKILL.md: name "${name}" is invalid. Use lowercase letters, digits, and single hyphens ` +
        `(for example "seaavey-orchestrator").`,
    );
  }

  if (name.length > 64) {
    record("error", `${skill.dir}/SKILL.md: name "${name}" is ${name.length} characters; keep it to 64 or fewer.`);
  }

  if (folder !== name) {
    record(
      "error",
      `${skill.dir}/SKILL.md: folder name "${folder}" does not match the skill name "${name}". ` +
        `The Skills CLI installs and invokes skills by the 'name' field, so the two must agree.`,
    );
  }

  const { description } = skill;
  if (!description) return;

  if (description.length < MIN_DESCRIPTION_LENGTH) {
    record(
      "error",
      `${skill.dir}/SKILL.md: description is only ${description.length} characters. ` +
        `Write at least ${MIN_DESCRIPTION_LENGTH} so the skill is discoverable and its purpose is clear.`,
    );
  }

  const lowered = description.toLowerCase();
  const marker = PLACEHOLDER_MARKERS.find((word) => lowered.includes(word));
  if (marker) {
    record("error", `${skill.dir}/SKILL.md: description contains the placeholder text "${marker}".`);
  }

  if (description.length > 1024) {
    record("warning", `${skill.dir}/SKILL.md: description is ${description.length} characters; indexes often truncate past 1024.`);
  }
}

/** Flags non-placeholder directories under skills/ that hold no SKILL.md. */
async function checkEmptyDirectories(root: string, depth = 1): Promise<void> {
  if (depth > MAX_DEPTH) return;
  for (const entry of await listDirectory(root)) {
    if (entry.startsWith(".")) continue;
    const dir = join(root, entry);
    const info = await stat(dir).catch(() => null);
    if (!info?.isDirectory()) continue;

    const rel = posix(relative(".", dir));
    const entries = await listDirectory(dir);
    if (entries.includes("SKILL.md")) continue;

    if (entries.length === 0) {
      record("error", `${rel}/ is an empty directory. Remove it or add a SKILL.md.`);
      continue;
    }

    const kinds = await Promise.all(
      entries.map(async (child) => ({
        child,
        isDir: (await stat(join(dir, child)).catch(() => null))?.isDirectory() ?? false,
      })),
    );

    // Only descend when this directory could still contain a SKILL.md deeper
    // down. A directory of loose files is a flat error, not a nested catalog.
    if (kinds.every((k) => k.isDir)) {
      await checkEmptyDirectories(dir, depth + 1);
      continue;
    }

    record(
      "error",
      `${rel}/ is not a skill: no SKILL.md, but it holds files (${kinds.slice(0, 3).map((k) => k.child).join(", ")}). ` +
        `Move it out of ${root}/ so the Skills CLI does not skip it silently.`,
    );
  }
}

async function main(): Promise<void> {
  const rootExists = await stat(SKILLS_ROOT).then(
    (s) => s.isDirectory(),
    () => false,
  );

  if (!rootExists) {
    console.error(`error ${SKILLS_ROOT}/ does not exist. Nothing to validate.`);
    process.exit(1);
  }

  // A SKILL.md at the repository root shadows every skill under skills/.
  // Verified with `skills add . --list`: the CLI reports the root skill and
  // nothing else, so this silently unpublishes the whole collection.
  if (
    await stat("SKILL.md").then(
      (s) => s.isFile(),
      () => false,
    )
  ) {
    record(
      "error",
      `A SKILL.md at the repository root shadows every skill under ${SKILLS_ROOT}/. ` +
        `The Skills CLI would publish only this file. Move it into ${SKILLS_ROOT}/<category>/<name>/.`,
    );
  }

  // The CLI publishes a SKILL.md sitting directly in a container directory as an
  // installable skill (verified with `skills add . --list`). It looks like a
  // stray file but ships to users, so treat it as an error.
  const containerSkill = join(SKILLS_ROOT, "SKILL.md");
  if (
    await stat(containerSkill).then(
      (s) => s.isFile(),
      () => false,
    )
  ) {
    record(
      "error",
      `${SKILLS_ROOT}/SKILL.md is published by the Skills CLI as an installable skill. ` +
        `Move it to ${SKILLS_ROOT}/<name>/SKILL.md or ${SKILLS_ROOT}/<category>/<name>/SKILL.md.`,
    );
  }

  const skills = await discoverSkills(SKILLS_ROOT);

  for (const skill of skills) {
    await parseSkill(skill);
  }

  const byName = new Map<string, Skill[]>();
  for (const skill of skills) {
    if (!skill.name) continue;
    byName.set(skill.name, [...(byName.get(skill.name) ?? []), skill]);
  }
  for (const [name, group] of byName) {
    if (group.length > 1) {
      record(
        "error",
        `Duplicate skill name "${name}" in ${group.map((s) => s.dir).join(", ")}. ` +
          `The Skills CLI keeps only the first match, so the others would be unreachable.`,
      );
    }
  }

  for (const skill of skills) {
    checkNaming(skill);
  }

  await checkEmptyDirectories(SKILLS_ROOT);

  for (const { message } of warnings) console.warn(`warn  ${message}`);
  for (const { message } of errors) console.error(`error ${message}`);

  if (errors.length > 0) {
    console.error(`\n${errors.length} error(s), ${warnings.length} warning(s). Validation failed.`);
    process.exit(1);
  }

  if (skills.length === 0) {
    console.error(`No skills found under ${SKILLS_ROOT}/. Add at least one <name>/SKILL.md.`);
    process.exit(1);
  }

  const names = [...byName.keys()].sort().join(", ");
  console.log(`ok    ${skills.length} skill(s) valid: ${names}`);
  console.log(`      ${warnings.length} warning(s).`);
}

await main();
