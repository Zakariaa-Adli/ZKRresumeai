import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@zkr\/resume-engine$/,
        replacement: fileURLToPath(new URL("./packages/resume-engine/src/index.ts", import.meta.url)),
      },
      {
        find: /^@zkr\/resume-engine\/(.*)$/,
        replacement: fileURLToPath(new URL("./packages/resume-engine/src/", import.meta.url)) + "$1",
      },
      {
        find: /^@\//,
        replacement: fileURLToPath(new URL("./src/", import.meta.url)),
      },
    ],
  },
  test: {
    environment: "jsdom",
    environmentMatchGlobs: [
      ["tests/resume-export-pdf.test.ts", "node"],
      ["tests/resume-export-docx.test.ts", "node"],
      ["tests/resume-model.test.ts", "node"],
      ["tests/text-bidi.test.ts", "node"],
      ["tests/engine-*.test.ts", "node"],
      ["tests/resume-export-json.test.ts", "node"],
    ],
    include: ["tests/**/*.test.{ts,tsx}"],
    reporters: ["default"],
    // Embedding the full CJK font (about 18 MB) legitimately takes several
    // seconds; the default 5s limit is too tight when suites run in parallel.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
