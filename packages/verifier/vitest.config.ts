import { defineConfig } from "vitest/config";

// Coverage is part of every test run, so CI fails if the verifier drops below 90% lines.
export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // Type-only files and the re-export barrel contain no logic to run.
      exclude: ["src/types.ts", "src/index.ts"],
      reporter: ["text-summary", "text"],
      thresholds: { lines: 90 },
    },
  },
});
