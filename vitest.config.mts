import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@convex": fileURLToPath(new URL("./convex", import.meta.url)) },
  },
  // The edge runtime is the closest match to Convex's own function runtime.
  test: { environment: "edge-runtime", include: ["tests/**/*.test.ts"] },
});
