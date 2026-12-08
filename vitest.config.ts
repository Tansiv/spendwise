import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { configDefaults, defineConfig } from "vitest/config";

const projectRoot = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, "**/.kilo/**"],
  },
  resolve: {
    alias: {
      "@": resolve(projectRoot, "."),
    },
  },
});
