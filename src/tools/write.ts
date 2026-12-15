import fs from "node:fs/promises";
import nodePath from "node:path";
import { z } from "zod";
import { defineTool } from "./define.js";
import { resolveInside } from "./paths.js";

export const writeTool = defineTool({
  name: "write",
  description: "Create a file, or overwrite it, with the given content. Creates missing folders.",
  schema: z.object({
    path: z.string().describe("File path, relative to the workspace"),
    content: z.string().describe("Full file content"),
  }),
  async run({ path, content }, ctx) {
    const full = resolveInside(ctx.cwd, path);
    await fs.mkdir(nodePath.dirname(full), { recursive: true });
    await fs.writeFile(full, content);
    return `wrote ${Buffer.byteLength(content)} bytes to ${path}`;
  },
});
