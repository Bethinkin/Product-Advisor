import { defineConfig } from "vitest/config";

// Needs a local Supabase: npx supabase start
export default defineConfig({
  test: { include: ["tests/integration/**/*.test.ts"], fileParallelism: false, testTimeout: 20_000, hookTimeout: 30_000 },
});
