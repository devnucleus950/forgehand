import OpenAI from "openai";
import type {
  AssistantMessage, Message, Provider, StopReason, StreamEvent, StreamOptions, ToolSpec,
} from "../types.js";

// Groq model with tool calling support (see console.groq.com/docs/tool-use).
export const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";

export function toOpenAIStopReason(reason: string | null | undefined): StopReason {
  if (reason === "tool_calls") return "toolUse";
  if (reason === "length") return "length";
  return "stop";
}

export function toOpenAITools(tools: ToolSpec[]): OpenAI.Chat.ChatCompletionTool[] {
  return tools.map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));
}

export function toOpenAIMessages(messages: Message[], system?: string): OpenAI.Chat.ChatCompletionMessageParam[] {
  const out: OpenAI.Chat.ChatCompletionMessageParam[] = [];
  if (system) out.push({ role: "system", content: system });
  for (const m of messages) {
    if (m.role === "user") {
      out.push({ role: "user", content: m.content });
    } else if (m.role === "assistant") {
      const text = m.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      const calls = m.content.flatMap((b) =>
        b.type === "toolCall"
          ? [{ id: b.id, type: "function" as const, function: { name: b.name, arguments: JSON.stringify(b.arguments) } }]
          : [],
      );
      out.push({
        role: "assistant",
        content: text || null,
        ...(calls.length ? { tool_calls: calls } : {}),
      });
    } else {
      out.push({ role: "tool", tool_call_id: m.toolCallId, content: m.content });
    }
  }
  return out;
}

export function createGroqProvider(apiKey: string): Provider {
  const client = new OpenAI({ apiKey, baseURL: "https://api.groq.com/openai/v1" });

  return {
    name: "groq",
    defaultModel: DEFAULT_GROQ_MODEL,
    async *stream(opts: StreamOptions): AsyncIterable<StreamEvent> {
      const response = await client.chat.completions.create({
        model: opts.model,
        messages: toOpenAIMessages(opts.messages, opts.system),
        tools: opts.tools?.length ? toOpenAITools(opts.tools) : undefined,
        stream: true,
        stream_options: { include_usage: true },
      });

      let text = "";
      // Tool calls arrive in pieces, keyed by their index in the reply.
      const calls = new Map<number, { id: string; name: string; args: string }>();
      const usage = { input: 0, output: 0 };
      let finish: string | null = null;

      for await (const chunk of response) {
        if (chunk.usage) {
          usage.input = chunk.usage.prompt_tokens;
          usage.output = chunk.usage.completion_tokens;
        }
        const choice = chunk.choices[0];
        if (!choice) continue;
        if (choice.delta.content) {
          text += choice.delta.content;
          yield { type: "textDelta", delta: choice.delta.content };
        }
        for (const tc of choice.delta.tool_calls ?? []) {
          const call = calls.get(tc.index) ?? { id: "", name: "", args: "" };
          if (tc.id) call.id = tc.id;
          if (tc.function?.name) call.name += tc.function.name;
          if (tc.function?.arguments) call.args += tc.function.arguments;
          calls.set(tc.index, call);
        }
        if (choice.finish_reason) finish = choice.finish_reason;
      }

      const content: AssistantMessage["content"] = [];
      if (text) content.push({ type: "text", text });
      for (const [, c] of [...calls].sort((a, b) => a[0] - b[0])) {
        content.push({ type: "toolCall", id: c.id, name: c.name, arguments: JSON.parse(c.args || "{}") });
      }
      yield { type: "done", message: { role: "assistant", content, usage, stopReason: toOpenAIStopReason(finish) } };
    },
  };
}
