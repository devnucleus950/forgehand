import { describe, it, expect } from "vitest";
import { toAnthropicMessages, toAnthropicStopReason, toAnthropicTools } from "../../src/providers/anthropic.js";
import type { Message } from "../../src/types.js";

const usage = { input: 1, output: 1 };

describe("toAnthropicMessages", () => {
  it("converts a user message", () => {
    expect(toAnthropicMessages([{ role: "user", content: "hi" }])).toEqual([
      { role: "user", content: "hi" },
    ]);
  });

  it("converts assistant text and tool calls", () => {
    const msgs: Message[] = [{
      role: "assistant", usage, stopReason: "toolUse",
      content: [
        { type: "text", text: "looking" },
        { type: "toolCall", id: "c1", name: "ls", arguments: { path: "." } },
      ],
    }];
    expect(toAnthropicMessages(msgs)).toEqual([{
      role: "assistant",
      content: [
        { type: "text", text: "looking" },
        { type: "tool_use", id: "c1", name: "ls", input: { path: "." } },
      ],
    }]);
  });

  it("drops empty text blocks, which the API rejects", () => {
    const msgs: Message[] = [{
      role: "assistant", usage, stopReason: "toolUse",
      content: [{ type: "text", text: "" }, { type: "toolCall", id: "c1", name: "ls", arguments: {} }],
    }];
    const out = toAnthropicMessages(msgs);
    expect(out[0]?.content).toEqual([{ type: "tool_use", id: "c1", name: "ls", input: {} }]);
  });

  it("converts a tool result into a tool_result block in a user message", () => {
    const msgs: Message[] = [
      { role: "toolResult", toolCallId: "c1", toolName: "ls", content: "a.ts", isError: false },
    ];
    expect(toAnthropicMessages(msgs)).toEqual([{
      role: "user",
      content: [{ type: "tool_result", tool_use_id: "c1", content: "a.ts", is_error: false }],
    }]);
  });

  it("merges consecutive tool results into ONE user message", () => {
    const msgs: Message[] = [
      { role: "toolResult", toolCallId: "c1", toolName: "ls", content: "a", isError: false },
      { role: "toolResult", toolCallId: "c2", toolName: "read", content: "b", isError: true },
    ];
    const out = toAnthropicMessages(msgs);
    expect(out).toHaveLength(1);
    expect(out[0]?.content).toEqual([
      { type: "tool_result", tool_use_id: "c1", content: "a", is_error: false },
      { type: "tool_result", tool_use_id: "c2", content: "b", is_error: true },
    ]);
  });
});

describe("toAnthropicStopReason", () => {
  it("maps stop reasons", () => {
    expect(toAnthropicStopReason("end_turn")).toBe("stop");
    expect(toAnthropicStopReason("stop_sequence")).toBe("stop");
    expect(toAnthropicStopReason("tool_use")).toBe("toolUse");
    expect(toAnthropicStopReason("max_tokens")).toBe("length");
  });
});

describe("toAnthropicTools", () => {
  it("renames parameters to input_schema", () => {
    expect(toAnthropicTools([{ name: "ls", description: "d", parameters: { type: "object" } }])).toEqual([
      { name: "ls", description: "d", input_schema: { type: "object" } },
    ]);
  });
});
