#!/usr/bin/env node
import "dotenv/config"; // loads .env from the folder you launch from, not from --cwd
import readline from "node:readline/promises";
import { runAgent, type AgentEvent } from "./agent.js";
import { parseCliArgs } from "./args.js";
import { buildSystemPrompt } from "./prompt.js";
import { getProvider } from "./providers/index.js";
import { allTools } from "./tools/index.js";
import type { Message } from "./types.js";

const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;

// Short, human-readable summary of what a tool call is about.
function describeCall(args: Record<string, unknown>): string {
  const main = args.path ?? args.command ?? "";
  return String(main).split("\n")[0]?.slice(0, 100) ?? "";
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const provider = getProvider(args.provider);
  const model = args.model ?? provider.defaultModel;
  const system = buildSystemPrompt({ cwd: args.cwd, toolNames: allTools.map((t) => t.name) });
  const messages: Message[] = []; // shared across REPL turns: this is the memory

  console.log(yellow("bash runs on your real machine. Phase 2 adds a sandbox."));

  async function runTurn(task: string) {
    messages.push({ role: "user", content: task });
    let input = 0, output = 0, midLine = false;

    const onEvent = (e: AgentEvent) => {
      if (e.type === "text") { process.stdout.write(e.delta); midLine = true; return; }
      if (midLine) { process.stdout.write("\n"); midLine = false; }
      if (e.type === "toolStart") console.log(`→ ${e.call.name} ${describeCall(e.call.arguments)}`);
      else if (e.type === "toolEnd") {
        const first = e.result.split("\n")[0] ?? "";
        console.log(e.isError ? red(`✗ ${first}`) : `✓ ${e.result.split("\n").length} lines`);
      } else if (e.type === "turnEnd") { input += e.message.usage.input; output += e.message.usage.output; }
      else if (e.type === "warning") console.log(yellow(`! ${e.message}`));
    };

    try {
      await runAgent({ provider, model, system, tools: allTools, messages, cwd: args.cwd, onEvent });
    } catch (err) {
      console.log(red(`error: ${err instanceof Error ? err.message : String(err)}`));
    }
    console.log(dim(`${provider.name} · ${model} · ${input} in / ${output} out tokens`));
  }

  if (args.prompt) return runTurn(args.prompt);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.setPrompt("forgehand> ");
  rl.prompt();
  // Async iteration also ends cleanly on Ctrl-D, unlike a bare rl.question().
  for await (const line of rl) {
    const task = line.trim();
    if (task === "/exit") break;
    if (task) await runTurn(task);
    rl.prompt();
  }
  rl.close();
}

main().catch((err) => {
  console.error(red(err instanceof Error ? err.message : String(err)));
  process.exit(1);
});
