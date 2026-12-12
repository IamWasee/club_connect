import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Vitest needs the same `@/` alias `tsconfig.json` gives the app, or a test can
 * only import modules that happen to use relative paths — which quietly means
 * the modules worth testing (they all import `@/lib/...`) cannot be tested.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
