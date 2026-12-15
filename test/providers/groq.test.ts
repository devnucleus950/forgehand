import { describe, it, expect } from "vitest";
import { toOpenAIMessages, toOpenAIStopReason, toOpenAITools } from "../../src/providers/groq.js";
import type { Message } from "../../src/types.js";

const usage = { input: 1, output: 1 };

describe("toOpenAIMessages", () => {
  it("puts the system prompt first", () => {
    expect(toOpenAIMessages([{ role: "user", content: "hi" }], "be brief")).toEqual([
      { role: "system", content: "be brief" },
      { role: "user", content: "hi" },
    ]);
  });

  it("omits the system message when there is none", () => {
    expect(toOpenAIMessages([{ role: "user", content: "hi" }])).toEqual([
      { role: "user", content: "hi" },
    ]);
  });

  it("converts assistant text and tool calls (arguments become a JSON string)", () => {
    const msgs: Message[] = [{
      role: "assistant", usage, stopReason: "toolUse",
      content: [
        { type: "text", text: "looking" },
        { type: "toolCall", id: "c1", name: "read", arguments: { path: "a.ts" } },
      ],
    }];
    expect(toOpenAIMessages(msgs)).toEqual([{
      role: "assistant",
      content: "looking",
      tool_calls: [{ id: "c1", type: "function", function: { name: "read", arguments: '{"path":"a.ts"}' } }],
    }]);
  });

  it("uses null content for an assistant message with only tool calls", () => {
    const msgs: Message[] = [{
      role: "assistant", usage, stopReason: "toolUse",
      content: [{ type: "toolCall", id: "c1", name: "ls", arguments: {} }],
    }];
    expect(toOpenAIMessages(msgs)[0]).toMatchObject({ role: "assistant", content: null });
  });

  it("converts tool results into separate tool messages", () => {
    const msgs: Message[] = [
      { role: "toolResult", toolCallId: "c1", toolName: "ls", content: "a", isError: false },
      { role: "toolResult", toolCallId: "c2", toolName: "ls", content: "b", isError: false },
    ];
    expect(toOpenAIMessages(msgs)).toEqual([
      { role: "tool", tool_call_id: "c1", content: "a" },
      { role: "tool", tool_call_id: "c2", content: "b" },
    ]);
  });
});

describe("toOpenAIStopReason", () => {
  it("maps finish reasons", () => {
    expect(toOpenAIStopReason("stop")).toBe("stop");
    expect(toOpenAIStopReason("tool_calls")).toBe("toolUse");
    expect(toOpenAIStopReason("length")).toBe("length");
  });
});

describe("toOpenAITools", () => {
  it("wraps tools as functions", () => {
    expect(toOpenAITools([{ name: "ls", description: "d", parameters: { type: "object" } }])).toEqual([
      { type: "function", function: { name: "ls", description: "d", parameters: { type: "object" } } },
    ]);
  });
});
