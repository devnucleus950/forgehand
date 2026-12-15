import Anthropic from "@anthropic-ai/sdk";
import type {
  AssistantMessage, Message, Provider, StopReason, StreamEvent, StreamOptions, ToolSpec,
} from "../types.js";

export const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-5-5";
const MAX_TOKENS = 8192;

export function toAnthropicStopReason(reason: string | null | undefined): StopReason {
  if (reason === "tool_use") return "toolUse";
  if (reason === "max_tokens") return "length";
  return "stop"; // end_turn, stop_sequence, anything unknown
}

export function toAnthropicTools(tools: ToolSpec[]): Anthropic.Tool[] {
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters as Anthropic.Tool.InputSchema,
  }));
}

export function toAnthropicMessages(messages: Message[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];
  for (const m of messages) {
    if (m.role === "user") {
      out.push({ role: "user", content: m.content });
    } else if (m.role === "assistant") {
      const content: Anthropic.ContentBlockParam[] = [];
      for (const b of m.content) {
        if (b.type === "text") {
          if (b.text) content.push({ type: "text", text: b.text }); // API rejects empty text
        } else {
          content.push({ type: "tool_use", id: b.id, name: b.name, input: b.arguments });
        }
      }
      out.push({ role: "assistant", content });
    } else {
      const block: Anthropic.ToolResultBlockParam = {
        type: "tool_result", tool_use_id: m.toolCallId, content: m.content, is_error: m.isError,
      };
      // All results of one assistant turn must live in a single user message.
      const last = out.at(-1);
      if (last?.role === "user" && Array.isArray(last.content) && last.content.every((c) => c.type === "tool_result")) {
        last.content.push(block);
      } else {
        out.push({ role: "user", content: [block] });
      }
    }
  }
  return out;
}

export function createAnthropicProvider(apiKey: string): Provider {
  const client = new Anthropic({ apiKey });

  return {
    name: "anthropic",
    defaultModel: DEFAULT_ANTHROPIC_MODEL,
    async *stream(opts: StreamOptions): AsyncIterable<StreamEvent> {
      const response = await client.messages.create({
        model: opts.model,
        max_tokens: MAX_TOKENS,
        system: opts.system,
        messages: toAnthropicMessages(opts.messages),
        tools: opts.tools?.length ? toAnthropicTools(opts.tools) : undefined,
        stream: true,
      });

      const content: AssistantMessage["content"] = [];
      const usage = { input: 0, output: 0 };
      let stopReason: StopReason = "stop";
      // Tool arguments arrive as JSON fragments; collect them, parse once complete.
      let toolJson = "";

      for await (const ev of response) {
        if (ev.type === "message_start") {
          usage.input = ev.message.usage.input_tokens;
        } else if (ev.type === "content_block_start") {
          const b = ev.content_block;
          if (b.type === "text") content.push({ type: "text", text: "" });
          else if (b.type === "tool_use") {
            content.push({ type: "toolCall", id: b.id, name: b.name, arguments: {} });
            toolJson = "";
          }
        } else if (ev.type === "content_block_delta") {
          const block = content[ev.index];
          if (ev.delta.type === "text_delta" && block?.type === "text") {
            block.text += ev.delta.text;
            yield { type: "textDelta", delta: ev.delta.text };
          } else if (ev.delta.type === "input_json_delta") {
            toolJson += ev.delta.partial_json;
          }
        } else if (ev.type === "content_block_stop") {
          const block = content[ev.index];
          if (block?.type === "toolCall") block.arguments = JSON.parse(toolJson || "{}");
        } else if (ev.type === "message_delta") {
          stopReason = toAnthropicStopReason(ev.delta.stop_reason);
          usage.output = ev.usage.output_tokens;
        }
      }
      yield { type: "done", message: { role: "assistant", content, usage, stopReason } };
    },
  };
}
