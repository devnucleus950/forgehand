import fs from "node:fs/promises";
import { z } from "zod";
import { defineTool } from "./define.js";
import { resolveInside } from "./paths.js";

export const readTool = defineTool({
  name: "read",
  description: "Read a file. Returns lines prefixed with line numbers. Use offset (1-based line) and limit for big files.",
  schema: z.object({
    path: z.string().describe("File path, relative to the workspace"),
    offset: z.number().int().min(1).optional().describe("First line to read (1-based)"),
    limit: z.number().int().min(1).optional().describe("Max lines to return (default 2000)"),
  }),
  async run({ path, offset = 1, limit = 2000 }, ctx) {
    const content = await fs.readFile(resolveInside(ctx.cwd, path), "utf8");
    const lines = content.split("\n");
    const slice = lines.slice(offset - 1, offset - 1 + limit);
    // Line numbers let the model point at exact places when it edits.
    const body = slice.map((l, i) => `${String(offset + i).padStart(4)} | ${l}`).join("\n");
    const next = offset + slice.length;
    const more = next <= lines.length ? `\n[${lines.length - next + 1} more lines, use offset=${next}]` : "";
    return body + more;
  },
});
