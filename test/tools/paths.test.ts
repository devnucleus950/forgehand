import { describe, it, expect } from "vitest";
import { resolveInside } from "../../src/tools/paths.js";

describe("resolveInside", () => {
  it("resolves a relative path against cwd", () => {
    expect(resolveInside("/work", "src/a.ts")).toBe("/work/src/a.ts");
  });
  it("allows cwd itself and '.'", () => {
    expect(resolveInside("/work", ".")).toBe("/work");
  });
  it("allows an absolute path that is inside cwd", () => {
    expect(resolveInside("/work", "/work/a.ts")).toBe("/work/a.ts");
  });
  it("blocks ../ escapes", () => {
    expect(() => resolveInside("/work", "../x")).toThrow(/outside/);
    expect(() => resolveInside("/work", "src/../../x")).toThrow(/outside/);
  });
  it("blocks absolute paths outside cwd", () => {
    expect(() => resolveInside("/work", "/etc/passwd")).toThrow(/outside/);
  });
  it("blocks a sibling folder that shares the cwd prefix", () => {
    expect(() => resolveInside("/work", "/work-evil/a")).toThrow(/outside/);
  });
});
