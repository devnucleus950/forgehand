import fs from "node:fs/promises";
import { z } from "zod";
import { defineTool } from "./define.js";
import { resolveInside } from "./paths.js";

export const editTool = defineTool({
  name: "edit",
  description: "Replace exactly one occurrence of oldText with newText in a file. Fails if oldText is missing or appears more than once.",
  schema: z.object({
    path: z.string().describe("File path, relative to the workspace"),
    oldText: z.string().min(1).describe("Exact text to replace, with enough surrounding lines to be unique"),
    newText: z.string().describe("Replacement text"),
  }),
  async run({ path, oldText, newText }, ctx) {
    const full = resolveInside(ctx.cwd, path);
    const content = await fs.readFile(full, "utf8");

    const count = content.split(oldText).length - 1;
    if (count === 0) throw new Error("oldText not found");
    if (count > 1) throw new Error(`oldText matches ${count} times, add more surrounding lines`);

    // Slice instead of String.replace, which would treat "$&" in newText specially.
    const at = content.indexOf(oldText);
    await fs.writeFile(full, content.slice(0, at) + newText + content.slice(at + oldText.length));
    return `edited ${path}`;
  },
});
