import { describe, it, expect } from "vitest";
import { truncateTail } from "../../src/tools/truncate.js";

describe("truncateTail", () => {
  it("leaves short text untouched", () => {
    expect(truncateTail("a\nb\nc")).toBe("a\nb\nc");
  });
  it("keeps the last lines of long text and adds a header", () => {
    const text = Array.from({ length: 10 }, (_, i) => `line${i + 1}`).join("\n");
    const out = truncateTail(text, 3);
    expect(out).toContain("[truncated: showing last 3 of 10 lines]");
    expect(out).toContain("line10");
    expect(out).toContain("line8");
    expect(out).not.toContain("line7");
  });
  it("handles one giant line by keeping its end", () => {
    const out = truncateTail("x".repeat(100) + "END", 2000, 20);
    expect(out).toMatch(/^\[truncated:/);
    expect(out.endsWith("END")).toBe(true);
    expect(Buffer.byteLength(out)).toBeLessThan(100);
  });
  it("enforces the byte limit across many lines", () => {
    const text = Array.from({ length: 100 }, () => "0123456789").join("\n");
    const out = truncateTail(text, 2000, 50);
    expect(out).toContain("[truncated");
    expect(out.endsWith("0123456789")).toBe(true);
  });
});
