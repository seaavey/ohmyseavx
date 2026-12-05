import { describe, expect, it } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

async function check(message: string): Promise<{ code: number; out: string }> {
  const dir = await mkdtemp(join(tmpdir(), "commit-msg-"));
  const path = join(dir, "msg");
  await writeFile(path, message);
  try {
    const proc = Bun.spawnSync(["bun", "run", "scripts/check-commit-message.ts", path], {
      cwd: process.cwd(),
      stderr: "pipe",
      stdout: "pipe",
    });
    return {
      code: proc.exitCode,
      out: `${proc.stdout.toString()}${proc.stderr.toString()}`,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe("check-commit-message", () => {
  it("accepts a conventional commit with a body", async () => {
    const result = await check("feat(orchestrator): improve task delegation protocol\n\nExplains why.\n");
    expect(result.code).toBe(0);
    expect(result.out).toContain("no tool attribution");
  });

  it("accepts a legitimate human co-author", async () => {
    const result = await check("fix(validator): detect invalid skill references\n\nCo-Authored-By: Jane Doe <jane@example.com>\n");
    expect(result.code).toBe(0);
  });

  it("rejects a generated-with trailer", async () => {
    const result = await check("feat(x): add thing\n\nGenerated with SomeTool\n");
    expect(result.code).toBe(1);
    expect(result.out).toContain("generated-with trailer");
  });

  it("rejects a robot emoji signature", async () => {
    const result = await check("feat(x): add thing\n\n🤖 Generated with Codebuff\n");
    expect(result.code).toBe(1);
    expect(result.out).toContain("robot emoji branding");
  });

  it("rejects an AI co-author trailer", async () => {
    const result = await check("feat(x): add thing\n\nCo-Authored-By: Codebuff <noreply@codebuff.com>\n");
    expect(result.code).toBe(1);
    expect(result.out).toContain("ai co-author trailer");
  });

  it("rejects assisted-by and created-by variants", async () => {
    expect((await check("feat(x): add thing\n\nAssisted by a tool\n")).code).toBe(1);
    expect((await check("feat(x): add thing\n\nCreated by an agent\n")).code).toBe(1);
  });

  it("warns but does not fail on a non-conventional subject", async () => {
    const result = await check("update the thing\n");
    expect(result.code).toBe(0);
    expect(result.out).toContain("not Conventional Commits");
  });

  it("ignores comment lines from a branch template", async () => {
    const result = await check("docs(readme): clarify install\n\n# Generated with a template\n");
    expect(result.code).toBe(0);
  });

  it("skips merge commits", async () => {
    const result = await check("Merge branch 'main' into feature\n");
    expect(result.code).toBe(0);
    expect(result.out).toContain("skipped");
  });
});
