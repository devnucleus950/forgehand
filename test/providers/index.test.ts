import { describe, it, expect } from "vitest";
import { getProvider } from "../../src/providers/index.js";

describe("getProvider", () => {
  it("throws a clear error listing valid names for an unknown provider", () => {
    expect(() => getProvider("gpt", {})).toThrow(/anthropic.*groq/);
  });
  it("throws when the Anthropic key is missing", () => {
    expect(() => getProvider("anthropic", {})).toThrow(
      "Missing ANTHROPIC_API_KEY — copy .env.example to .env",
    );
  });
  it("throws when the Groq key is missing", () => {
    expect(() => getProvider("groq", {})).toThrow("Missing GROQ_API_KEY — copy .env.example to .env");
  });
  it("builds a provider when the key is set (no network call)", () => {
    expect(getProvider("anthropic", { ANTHROPIC_API_KEY: "k" }).name).toBe("anthropic");
    expect(getProvider("groq", { GROQ_API_KEY: "k" }).name).toBe("groq");
  });
});
