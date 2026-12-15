import { describe, it, expect } from "vitest";
import { runAgent, type AgentEvent } from "../src/agent.js";
import { createFakeProvider } from "./helpers/fakeProvider.js";
import type { AssistantMessage, Message, StopReason, Tool, ToolCallBlock } from "../src/types.js";

const usage = { input: 1, output: 1 };
const reply = (
  content: AssistantMessage["content"],
  stopReason: StopReason,
): AssistantMessage => ({ role: "assistant", content, usage, stopReason });
const text = (t: string) => ({ type: "text" as const, text: t });
const call = (id: string, name: string, args: Record<string, unknown> = {}): ToolCallBlock => ({
  type: "toolCall", id, name, arguments: args,
});

// Records every call so tests can check args and order.
function fakeTool(name: string, result = "ok") {
  const calls: Record<string, unknown>[] = [];
  const tool: Tool = {
    name,
    description: `fake ${name}`,
    parameters: { type: "object", properties: {} },
    async execute(args) { calls.push(args); return result; },
  };
  return { tool, calls };
}

function setup(replies: AssistantMessage[], tools: Tool[] = [], extra: { maxTurns?: number } = {}) {
  const provider = createFakeProvider(replies);
  const messages: Message[] = [{ role: "user", content: "do it" }];
  const events: AgentEvent[] = [];
  const run = () =>
    runAgent({
      provider, model: "m", tools, messages, cwd: "/tmp",
      onEvent: (e) => events.push(e), ...extra,
    });
  return { provider, messages, events, run };
}

describe("runAgent", () => {
  it("finishes a text-only reply after 1 provider call", async () => {
    const { provider, messages, run } = setup([reply([text("hi")], "stop")]);
    await run();
    expect(provider.calls).toHaveLength(1);
    expect(messages).toHaveLength(2);
    expect(messages[1]?.role).toBe("assistant");
  });

  it("runs a tool with the right args, pushes the result, and calls the provider again", async () => {
    const { tool, calls } = fakeTool("read", "file body");
    const { provider, messages, run } = setup(
      [reply([call("c1", "read", { path: "a.ts" })], "toolUse"), reply([text("done")], "stop")],
      [tool],
    );
    await run();
    expect(calls).toEqual([{ path: "a.ts" }]);
    expect(provider.calls).toHaveLength(2);
    expect(messages[2]).toEqual({
      role: "toolResult", toolCallId: "c1", toolName: "read", content: "file body", isError: false,
    });
  });

  it("runs the tool even when the reply also contains text", async () => {
    const { tool, calls } = fakeTool("ls");
    const { run } = setup(
      [reply([text("let me look"), call("c1", "ls")], "toolUse"), reply([text("done")], "stop")],
      [tool],
    );
    await run();
    expect(calls).toHaveLength(1);
  });

  it("runs two tool calls in order, each result with the right toolCallId", async () => {
    const order: string[] = [];
    const mk = (name: string): Tool => ({
      name, description: "", parameters: {},
      async execute() { order.push(name); return `${name}-result`; },
    });
    const { messages, run } = setup(
      [reply([call("a", "first"), call("b", "second")], "toolUse"), reply([text("done")], "stop")],
      [mk("first"), mk("second")],
    );
    await run();
    expect(order).toEqual(["first", "second"]);
    const results = messages.filter((m) => m.role === "toolResult");
    expect(results.map((r) => r.role === "toolResult" && r.toolCallId)).toEqual(["a", "b"]);
  });

  it("turns an unknown tool into an error result and keeps going", async () => {
    const { messages, provider, run } = setup([
      reply([call("c1", "nope")], "toolUse"),
      reply([text("ok")], "stop"),
    ]);
    await run();
    const result = messages[2];
    expect(result).toMatchObject({ role: "toolResult", isError: true });
    expect(result?.role === "toolResult" && result.content).toContain('unknown tool "nope"');
    expect(provider.calls).toHaveLength(2);
  });

  it("turns a throwing tool into an error result and keeps going", async () => {
    const boom: Tool = {
      name: "boom", description: "", parameters: {},
      async execute() { throw new Error("kaput"); },
    };
    const { messages, provider, run } = setup(
      [reply([call("c1", "boom")], "toolUse"), reply([text("ok")], "stop")],
      [boom],
    );
    await run();
    expect(messages[2]).toMatchObject({ isError: true, content: "Error: kaput" });
    expect(provider.calls).toHaveLength(2);
  });

  it('warns and stops on stopReason "length"', async () => {
    const { provider, events, run } = setup([reply([text("cut of")], "length")]);
    await run();
    expect(events.some((e) => e.type === "warning")).toBe(true);
    expect(provider.calls).toHaveLength(1);
  });

  it("throws when maxTurns is reached", async () => {
    const { tool } = fakeTool("ls");
    const looping = [1, 2, 3].map((i) => reply([call(`c${i}`, "ls")], "toolUse"));
    const { run } = setup(looping, [tool], { maxTurns: 2 });
    await expect(run()).rejects.toThrow("stopped after 2 turns");
  });

  it("emits events in order for a one-tool run", async () => {
    const { tool } = fakeTool("ls", "a b");
    const { events, run } = setup(
      [reply([text("looking"), call("c1", "ls")], "toolUse"), reply([text("done")], "stop")],
      [tool],
    );
    await run();
    expect(events.map((e) => e.type)).toEqual([
      "text", "turnEnd", "toolStart", "toolEnd", "text", "turnEnd",
    ]);
    const end = events.find((e) => e.type === "toolEnd");
    expect(end).toMatchObject({ result: "a b", isError: false });
  });

  it("sends only name, description and parameters of tools to the provider", async () => {
    const { tool } = fakeTool("ls");
    const seen: unknown[] = [];
    const provider = createFakeProvider([reply([text("hi")], "stop")]);
    const orig = provider.stream.bind(provider);
    provider.stream = (o) => { seen.push(o.tools); return orig(o); };
    await runAgent({ provider, model: "m", tools: [tool], messages: [], cwd: "/", onEvent: () => {} });
    expect(seen[0]).toEqual([{ name: "ls", description: "fake ls", parameters: tool.parameters }]);
  });
});
