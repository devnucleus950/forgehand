import type { AssistantMessage, Message, Provider, StreamEvent, StreamOptions } from "../../src/types.js";

export type FakeProvider = Provider & { calls: Message[][] };

// Scripted provider: lets tests drive the agent loop offline, for free.
export function createFakeProvider(replies: AssistantMessage[]): FakeProvider {
  const calls: Message[][] = [];
  let next = 0;

  return {
    name: "fake",
    defaultModel: "fake-model",
    calls,
    async *stream(opts: StreamOptions): AsyncIterable<StreamEvent> {
      // Copy, because the agent keeps pushing onto the same array after the call.
      calls.push([...opts.messages]);

      const reply = replies[next++];
      if (!reply) throw new Error("fake provider: no more replies scripted");

      for (const block of reply.content) {
        if (block.type === "text") yield { type: "textDelta", delta: block.text };
      }
      yield { type: "done", message: reply };
    },
  };
}
