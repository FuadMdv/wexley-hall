import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  // The database test starts a whole Postgres, which takes a while on a busy machine.
  test: { hookTimeout: 60_000, include: ["tests/**/*.test.ts"] },
});
