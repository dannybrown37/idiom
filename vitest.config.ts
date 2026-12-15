import { defineConfig } from "vitest/config";

// Vitest stubs CSS imports to "" by default; the catalog tests need the real
// ?raw element sources to check what a copied snippet contains.
export default defineConfig({
  test: {
    css: { include: /.+/ },
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts"],
      thresholds: { lines: 100 },
    },
  },
});
