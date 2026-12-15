import { spawn } from "node:child_process";
import { z } from "zod";
import { defineTool } from "./define.js";
import { truncateTail } from "./truncate.js";

// Plenty for truncateTail to work with, without holding gigabytes in memory.
const MAX_KEPT_CHARS = 1_000_000;

export const bashTool = defineTool({
  name: "bash",
  description: "Run a shell command with bash in the workspace. Returns combined stdout and stderr, then the exit code.",
  schema: z.object({
    command: z.string().describe("The command to run"),
    timeoutSeconds: z.number().int().min(1).max(600).optional().describe("Timeout in seconds (default 60, max 600)"),
  }),
  run({ command, timeoutSeconds = 60 }, ctx) {
    return new Promise((resolve, reject) => {
      // detached = own process group, so a timeout can kill children too (e.g. `sleep`).
      const child = spawn("bash", ["-c", command], { cwd: ctx.cwd, detached: true });
      let output = "";
      let timedOut = false;

      const collect = (chunk: Buffer) => {
        output += chunk.toString();
        if (output.length > MAX_KEPT_CHARS) output = output.slice(-MAX_KEPT_CHARS);
      };
      child.stdout.on("data", collect);
      child.stderr.on("data", collect);

      const timer = setTimeout(() => {
        timedOut = true;
        try { process.kill(-child.pid!, "SIGKILL"); } catch { /* already gone */ }
      }, timeoutSeconds * 1000);

      child.on("error", (err) => { clearTimeout(timer); reject(err); });
      // "close", not "exit": it fires only after all output has been read.
      child.on("close", (code) => {
        clearTimeout(timer);
        // Footer is added after truncation so it can never be cut off.
        const footer = timedOut ? `[timed out after ${timeoutSeconds}s]` : `[exit code: ${code}]`;
        resolve(`${truncateTail(output)}\n${footer}`);
      });
    });
  },
});
