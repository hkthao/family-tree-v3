import { defineConfig } from "vitest/config";
import { reactWithLingui } from "./vite.i18n";
import path from "node:path";

export default defineConfig({
  // Hằng số phiên bản do vite.config chèn lúc build; test dùng giá trị giả.
  define: {
    __APP_VERSION__: JSON.stringify("0.0.0"),
    __APP_COMMIT__: JSON.stringify("test"),
    __APP_BUILD_DATE__: JSON.stringify("2026-01-01"),
  },
  plugins: [...reactWithLingui()],
  resolve: {
    alias: [
      { find: /^@\//, replacement: path.resolve(__dirname, "./src") + "/" },
      // Bản vendor dùng chung với edge function ghi `npm:pkg@x.y.z`; test nạp cả máy chủ MCP nên cần đổi như build.mjs.
      { find: /^npm:(@?[^@]+)@[\w.-]+$/, replacement: "$1" },
    ],
  },
  test: {
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    // RLS tests hit a real local Supabase — be patient on first run.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Integration tests all share one PostgREST + Kong + Postgres. Running
    // them in parallel produced intermittent "invalid response from
    // upstream" failures in CI — too many concurrent requests hammered
    // the gateway. Single-fork keeps the suite stable at the cost of a
    // few seconds of wall-clock; suite still finishes in ~30s.
    fileParallelism: false,
    environmentMatchGlobs: [
      // Component tests get jsdom; everything else stays Node.
      ["src/test/components/**", "jsdom"],
      ["src/**/*.dom.test.{ts,tsx}", "jsdom"],
    ],
  },
});
