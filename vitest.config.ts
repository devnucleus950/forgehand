import { defineConfig } from "vitest/config";

// Only run our own tests; examples/ has its own runner (node:test) and is meant to fail.
export default defineConfig({
  test: { include: ["test/**/*.test.ts"] },
});
