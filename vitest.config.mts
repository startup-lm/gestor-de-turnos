import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig usa jsx "preserve" (lo pide Next); las pruebas .tsx necesitan transformarlo
  oxc: {
    jsx: { runtime: "automatic" },
  },
  resolve: {
    tsconfigPaths: true,
  },
  // Sin PostCSS: los componentes que importan CSS no necesitan Tailwind en las pruebas
  css: {
    postcss: {},
  },
  test: {
    environment: "happy-dom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["**/node_modules/**", "**/dist/**", "**/tests/**", "**/e2e/**", "**/*.spec.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: ["node_modules/", ".next/", "tests/", "e2e/", "*.config.*"],
    },
  },
});
