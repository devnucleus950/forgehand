import { describe, it, expect } from "vitest";
import { z } from "zod";
import { defineTool } from "../../src/tools/define.js";

const tool = defineTool({
  name: "greet",
  description: "Say hello",
  schema: z.object({ name: z.string(), times: z.number().int().optional() }),
  run: async ({ name, times }) => `hi ${name} x${times ?? 1}`,
});

describe("defineTool", () => {
  it("exposes name, description and a JSON schema", () => {
    expect(tool.name).toBe("greet");
    expect(tool.description).toBe("Say hello");
    expect(tool.parameters).toMatchObject({
      type: "object",
      properties: { name: { type: "string" }, times: { type: "integer" } },
      required: ["name"],
    });
    expect(tool.parameters).not.toHaveProperty("$schema");
  });

  it("runs with valid args and passes ctx", async () => {
    const t = defineTool({
      name: "cwd", description: "", schema: z.object({}),
      run: async (_a, ctx) => ctx.cwd,
    });
    expect(await tool.execute({ name: "ann" }, { cwd: "/" })).toBe("hi ann x1");
    expect(await t.execute({}, { cwd: "/work" })).toBe("/work");
  });

  it("rejects invalid args naming the bad field", async () => {
    await expect(tool.execute({ name: 5 }, { cwd: "/" })).rejects.toThrow(/name/);
    await expect(tool.execute({}, { cwd: "/" })).rejects.toThrow(/name/);
  });

  it("does not call run when args are invalid", async () => {
    let called = false;
    const t = defineTool({
      name: "x", description: "", schema: z.object({ a: z.string() }),
      run: async () => { called = true; return ""; },
    });
    await t.execute({ a: 1 }, { cwd: "/" }).catch(() => {});
    expect(called).toBe(false);
  });
});
