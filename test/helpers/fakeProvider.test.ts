import { describe, it, expect } from "vitest";
import { createFakeProvider } from "./fakeProvider.js";
import type { AssistantMessage, StreamEvent, Message } from "../../src/types.js";

const usage = { input: 1, output: 1 };
const textReply = (text: string): AssistantMessage => ({
  role: "assistant",
  content: [{ type: "text", text }],
  usage,
  stopReason: "stop",
});

async function collect(it: AsyncIterable<StreamEvent>): Promise<StreamEvent[]> {
  const events: StreamEvent[] = [];
  for await (const e of it) events.push(e);
  return events;
}

describe("createFakeProvider", () => {
  it("returns replies in order, one per stream() call", async () => {
    const a = textReply("first");
    const b = textReply("second");
    const p = createFakeProvider([a, b]);

    const e1 = await collect(p.stream({ messages: [], model: "m" }));
    const e2 = await collect(p.stream({ messages: [], model: "m" }));

    expect(e1.at(-1)).toEqual({ type: "done", message: a });
    expect(e2.at(-1)).toEqual({ type: "done", message: b });
  });

  it("emits a textDelta for each text block before done", async () => {
    const reply: AssistantMessage = {
      role: "assistant",
      content: [
        { type: "text", text: "hello" },
        { type: "toolCall", id: "1", name: "ls", arguments: {} },
        { type: "text", text: "world" },
      ],
      usage,
      stopReason: "toolUse",
    };
    const p = createFakeProvider([reply]);
    const events = await collect(p.stream({ messages: [], model: "m" }));

    expect(events).toEqual([
      { type: "textDelta", delta: "hello" },
      { type: "textDelta", delta: "world" },
      { type: "done", message: reply },
    ]);
  });

  it("records the messages it was called with", async () => {
    const p = createFakeProvider([textReply("a"), textReply("b")]);
    const m1: Message[] = [{ role: "user", content: "hi" }];
    const m2: Message[] = [...m1, textReply("a")];

    await collect(p.stream({ messages: m1, model: "m" }));
    await collect(p.stream({ messages: m2, model: "m" }));

    expect(p.calls).toHaveLength(2);
    expect(p.calls[0]).toEqual(m1);
    expect(p.calls[1]).toEqual(m2);
  });

  it("snapshots messages, so later mutation does not change the record", async () => {
    const p = createFakeProvider([textReply("a")]);
    const msgs: Message[] = [{ role: "user", content: "hi" }];
    await collect(p.stream({ messages: msgs, model: "m" }));
    msgs.push(textReply("later"));

    expect(p.calls[0]).toHaveLength(1);
  });

  it("throws a clear error when it runs out of replies", async () => {
    const p = createFakeProvider([]);
    await expect(collect(p.stream({ messages: [], model: "m" }))).rejects.toThrow(
      /no more replies/i,
    );
  });
});
