import fs from "node:fs/promises";
import { z } from "zod";
import { defineTool } from "./define.js";
import { resolveInside } from "./paths.js";

const SKIP = new Set(["node_modules", ".git"]);

export const lsTool = defineTool({
  name: "ls",
  description: "List the entries of one folder. Folders end with /.",
  schema: z.object({
    path: z.string().optional().describe("Folder path, relative to the workspace (default: workspace root)"),
  }),
  async run({ path = "." }, ctx) {
    const entries = await fs.readdir(resolveInside(ctx.cwd, path), { withFileTypes: true });
    const names = entries
      .filter((e) => !SKIP.has(e.name))
      .map((e) => (e.isDirectory() ? `${e.name}/` : e.name))
      .sort();
    return names.length ? names.join("\n") : "(empty)";
  },
});
