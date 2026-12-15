import { describe, it, expect } from "vitest";
import path from "node:path";
import { parseCliArgs } from "../src/args.js";

describe("parseCliArgs", () => {
  it("has sensible defaults", () => {
    expect(parseCliArgs([])).toEqual({
      prompt: undefined, provider: "groq", model: undefined, cwd: process.cwd(),
    });
  });
  it("reads -p and --prompt", () => {
    expect(parseCliArgs(["-p", "fix it"]).prompt).toBe("fix it");
    expect(parseCliArgs(["--prompt", "fix it"]).prompt).toBe("fix it");
  });
  it("reads --provider and --model", () => {
    const a = parseCliArgs(["--provider", "anthropic", "--model", "x"]);
    expect(a.provider).toBe("anthropic");
    expect(a.model).toBe("x");
  });
  it("resolves --cwd to an absolute path", () => {
    expect(parseCliArgs(["--cwd", "examples/broken-calc"]).cwd).toBe(
      path.resolve("examples/broken-calc"),
    );
  });
  it("throws on an unknown flag", () => {
    expect(() => parseCliArgs(["--nope"])).toThrow();
  });
});
