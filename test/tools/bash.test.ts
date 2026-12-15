import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { bashTool } from "../../src/tools/bash.js";

let cwd: string;
beforeEach(async () => { cwd = await fs.mkdtemp(path.join(os.tmpdir(), "fh-")); });
afterEach(async () => { await fs.rm(cwd, { recursive: true, force: true }); });

const run = (args: Record<string, unknown>) => bashTool.execute(args, { cwd });

describe("bash", () => {
  it("captures stdout and ends with the exit code", async () => {
    const out = await run({ command: "echo hi" });
    expect(out).toContain("hi");
    expect(out.trimEnd().endsWith("[exit code: 0]")).toBe(true);
  });
  it("captures stderr", async () => {
    expect(await run({ command: "echo oops >&2" })).toContain("oops");
  });
  it("reports a non-zero exit code without throwing", async () => {
    expect(await run({ command: "exit 3" })).toContain("[exit code: 3]");
  });
  it("runs in ctx.cwd", async () => {
    const out = await run({ command: "pwd" });
    expect(out).toContain(await fs.realpath(cwd));
  });
  it("kills a command that exceeds the timeout", async () => {
    const start = Date.now();
    const out = await run({ command: "sleep 5", timeoutSeconds: 1 });
    expect(out).toContain("[timed out after 1s]");
    expect(Date.now() - start).toBeLessThan(4000);
  });
  it("truncates huge output but keeps the end and the exit code", async () => {
    const out = await run({ command: "seq 1 100000" });
    expect(out).toContain("[truncated");
    expect(out).toContain("100000");
    expect(out).toContain("[exit code: 0]");
    expect(Buffer.byteLength(out)).toBeLessThan(60_000);
  });
  it("rejects a timeout above 600", async () => {
    await expect(run({ command: "true", timeoutSeconds: 601 })).rejects.toThrow(/timeoutSeconds/);
  });
});
