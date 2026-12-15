import { z } from "zod";
import type { Tool, ToolContext } from "../types.js";

type DefineOptions<S extends z.ZodObject> = {
  name: string;
  description: string;
  schema: S;
  run: (args: z.infer<S>, ctx: ToolContext) => Promise<string>;
};

// One place for schema -> JSON schema and for validating what the model sends,
// so each tool file only has to contain its real logic.
export function defineTool<S extends z.ZodObject>(opts: DefineOptions<S>): Tool {
  const { $schema: _ignored, ...parameters } = z.toJSONSchema(opts.schema) as Record<string, unknown>;
  return {
    name: opts.name,
    description: opts.description,
    parameters,
    async execute(args, ctx) {
      const parsed = opts.schema.safeParse(args);
      if (!parsed.success) {
        // Thrown, so the agent loop turns it into an error result the model can retry from.
        const problems = parsed.error.issues
          .map((i) => `${i.path.join(".") || "(args)"}: ${i.message}`)
          .join("; ");
        throw new Error(`invalid arguments for ${opts.name} — ${problems}`);
      }
      return opts.run(parsed.data, ctx);
    },
  };
}
