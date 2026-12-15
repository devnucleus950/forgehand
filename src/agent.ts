import type {
  AssistantMessage, Message, Provider, Tool, ToolCallBlock, ToolContext,
} from "./types.js";

export type AgentEvent =
  | { type: "text"; delta: string }
  | { type: "toolStart"; call: ToolCallBlock }
  | { type: "toolEnd"; call: ToolCallBlock; result: string; isError: boolean }
  | { type: "turnEnd"; message: AssistantMessage }
  | { type: "warning"; message: string };

export type RunAgentOptions = {
  provider: Provider;
  model: string;
  system?: string;
  tools: Tool[];
  messages: Message[]; // mutated in place, so a REPL can keep the history
  cwd: string;
  maxTurns?: number;
  onEvent: (event: AgentEvent) => void;
};

export async function runAgent(opts: RunAgentOptions): Promise<void> {
  const { provider, model, system, tools, messages, cwd, onEvent } = opts;
  const maxTurns = opts.maxTurns ?? 25;
  // The provider only needs the description of a tool, never its code.
  const specs = tools.map(({ name, description, parameters }) => ({ name, description, parameters }));

  for (let turn = 0; turn < maxTurns; turn++) {
    const reply = await callProvider();
    messages.push(reply);
    onEvent({ type: "turnEnd", message: reply });

    // stopReason decides what happens next, not whether the reply has text.
    if (reply.stopReason === "stop") return;
    if (reply.stopReason === "length") {
      onEvent({ type: "warning", message: "reply was cut off at the token limit" });
      return;
    }

    for (const block of reply.content) {
      if (block.type === "toolCall") messages.push(await runTool(block, tools, { cwd }, onEvent));
    }
  }
  throw new Error(`stopped after ${maxTurns} turns`);

  async function callProvider(): Promise<AssistantMessage> {
    let final: AssistantMessage | undefined;
    for await (const event of provider.stream({ messages, model, system, tools: specs })) {
      if (event.type === "textDelta") onEvent({ type: "text", delta: event.delta });
      else final = event.message;
    }
    if (!final) throw new Error("provider ended without a done event");
    return final;
  }
}

// Never throws: a failing tool becomes a result the model can read and react to.
async function runTool(
  call: ToolCallBlock, tools: Tool[], ctx: ToolContext, onEvent: (e: AgentEvent) => void,
): Promise<Message> {
  onEvent({ type: "toolStart", call });
  const tool = tools.find((t) => t.name === call.name);
  let result: string;
  let isError = false;
  if (!tool) {
    result = `Error: unknown tool "${call.name}"`;
    isError = true;
  } else {
    try {
      result = await tool.execute(call.arguments, ctx);
    } catch (err) {
      result = `Error: ${err instanceof Error ? err.message : String(err)}`;
      isError = true;
    }
  }
  onEvent({ type: "toolEnd", call, result, isError });
  return { role: "toolResult", toolCallId: call.id, toolName: call.name, content: result, isError };
}
