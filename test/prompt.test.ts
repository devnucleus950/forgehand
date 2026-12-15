import { describe, it, expect } from "vitest";
import { buildSystemPrompt } from "../src/prompt.js";

describe("buildSystemPrompt", () => {
  const prompt = buildSystemPrompt({ cwd: "/work/proj", toolNames: ["read", "edit", "bash"] });

  it("includes the cwd", () => {
    expect(prompt).toContain("/work/proj");
  });
  it("includes every tool name", () => {
    for (const n of ["read", "edit", "bash"]) expect(prompt).toContain(n);
  });
  it("tells the model to run tests and never touch secrets", () => {
    expect(prompt).toMatch(/test/i);
    expect(prompt).toContain(".env");
  });
});
