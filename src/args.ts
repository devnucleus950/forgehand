import path from "node:path";
import { parseArgs } from "node:util";

export type CliArgs = { prompt?: string; provider: string; model?: string; cwd: string };

// Pure (no process access except the default cwd) so it can be unit-tested.
export function parseCliArgs(argv: string[]): CliArgs {
  const { values } = parseArgs({
    args: argv,
    options: {
      prompt: { type: "string", short: "p" },
      provider: { type: "string", default: "groq" },
      model: { type: "string" },
      cwd: { type: "string" },
    },
    strict: true,
  });
  return {
    prompt: values.prompt,
    provider: values.provider ?? "groq",
    model: values.model,
    cwd: path.resolve(values.cwd ?? process.cwd()),
  };
}
