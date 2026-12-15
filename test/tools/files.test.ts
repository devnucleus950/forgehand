import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { readTool } from "../../src/tools/read.js";
import { writeTool } from "../../src/tools/write.js";
import { editTool } from "../../src/tools/edit.js";
import { lsTool } from "../../src/tools/ls.js";

let cwd: string;
beforeEach(async () => { cwd = await fs.mkdtemp(path.join(os.tmpdir(), "fh-")); });
afterEach(async () => { await fs.rm(cwd, { recursive: true, force: true }); });

const ctx = () => ({ cwd });
const put = (rel: string, content: string) => fs.writeFile(path.join(cwd, rel), content);

describe("read", () => {
  it("returns the file with line numbers", async () => {
    await put("a.txt", "one\ntwo\nthree");
    const out = await readTool.execute({ path: "a.txt" }, ctx());
    expect(out).toBe("   1 | one\n   2 | two\n   3 | three");
  });
  it("honours offset (1-based) and limit and says how to continue", async () => {
    await put("a.txt", "1\n2\n3\n4\n5");
    const out = await readTool.execute({ path: "a.txt", offset: 2, limit: 2 }, ctx());
    expect(out).toContain("   2 | 2\n   3 | 3");
    expect(out).not.toContain("| 4");
    expect(out).toContain("offset=4");
  });
  it("errors on a missing file", async () => {
    await expect(readTool.execute({ path: "nope.txt" }, ctx())).rejects.toThrow(/nope\.txt/);
  });
  it("rejects a path outside cwd", async () => {
    await expect(readTool.execute({ path: "../x" }, ctx())).rejects.toThrow(/outside/);
  });
});

describe("write", () => {
  it("creates the file and missing folders", async () => {
    const out = await writeTool.execute({ path: "deep/er/a.txt", content: "héllo" }, ctx());
    expect(out).toBe("wrote 6 bytes to deep/er/a.txt");
    expect(await fs.readFile(path.join(cwd, "deep/er/a.txt"), "utf8")).toBe("héllo");
  });
  it("overwrites an existing file", async () => {
    await put("a.txt", "old");
    await writeTool.execute({ path: "a.txt", content: "new" }, ctx());
    expect(await fs.readFile(path.join(cwd, "a.txt"), "utf8")).toBe("new");
  });
  it("rejects a path outside cwd", async () => {
    await expect(writeTool.execute({ path: "/etc/x", content: "" }, ctx())).rejects.toThrow(/outside/);
  });
});

describe("edit", () => {
  it("replaces exactly one match", async () => {
    await put("a.txt", "foo bar baz");
    await editTool.execute({ path: "a.txt", oldText: "bar", newText: "QUX" }, ctx());
    expect(await fs.readFile(path.join(cwd, "a.txt"), "utf8")).toBe("foo QUX baz");
  });
  it("inserts newText literally, including $ patterns", async () => {
    await put("a.txt", "x");
    await editTool.execute({ path: "a.txt", oldText: "x", newText: "$& $1" }, ctx());
    expect(await fs.readFile(path.join(cwd, "a.txt"), "utf8")).toBe("$& $1");
  });
  it("errors when oldText is not found", async () => {
    await put("a.txt", "foo");
    await expect(
      editTool.execute({ path: "a.txt", oldText: "zzz", newText: "y" }, ctx()),
    ).rejects.toThrow("oldText not found");
  });
  it("errors when oldText matches more than once", async () => {
    await put("a.txt", "ab ab ab");
    await expect(
      editTool.execute({ path: "a.txt", oldText: "ab", newText: "y" }, ctx()),
    ).rejects.toThrow("oldText matches 3 times, add more surrounding lines");
  });
  it("errors on empty oldText", async () => {
    await put("a.txt", "foo");
    await expect(
      editTool.execute({ path: "a.txt", oldText: "", newText: "y" }, ctx()),
    ).rejects.toThrow(/oldText/);
  });
  it("rejects a path outside cwd", async () => {
    await expect(
      editTool.execute({ path: "../x", oldText: "a", newText: "b" }, ctx()),
    ).rejects.toThrow(/outside/);
  });
});

describe("ls", () => {
  it("lists sorted entries, folders end in /, skips node_modules and .git", async () => {
    await fs.mkdir(path.join(cwd, "src"));
    await fs.mkdir(path.join(cwd, "node_modules"));
    await fs.mkdir(path.join(cwd, ".git"));
    await put("b.txt", "");
    await put("a.txt", "");
    const out = await lsTool.execute({}, ctx());
    expect(out).toBe("a.txt\nb.txt\nsrc/");
  });
  it("lists a subfolder", async () => {
    await fs.mkdir(path.join(cwd, "src"));
    await fs.writeFile(path.join(cwd, "src/x.ts"), "");
    expect(await lsTool.execute({ path: "src" }, ctx())).toBe("x.ts");
  });
  it("says so for an empty folder", async () => {
    expect(await lsTool.execute({}, ctx())).toBe("(empty)");
  });
  it("rejects a path outside cwd", async () => {
    await expect(lsTool.execute({ path: ".." }, ctx())).rejects.toThrow(/outside/);
  });
});
