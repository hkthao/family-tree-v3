import { execSync } from "node:child_process";

import { defineConfig, devices } from "playwright/test";

// E2E GHI dữ liệu thật (tạo tài khoản, dòng họ, người) nên CHỈ chạy với Supabase local.
// Địa chỉ viết cứng, không đọc từ .env, để không bao giờ trỏ nhầm lên máy chủ thật.
const SUPABASE_URL = "http://127.0.0.1:54321";
const PORT = 5299;

function localAnonKey(): string {
  const env = execSync("npx --no-install supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const key = /^ANON_KEY="(.+)"$/m.exec(env)?.[1];
  if (!key) throw new Error("Chưa chạy Supabase local: chạy `npx supabase start` trước.");
  return key;
}

// Máy lập trình dùng Chrome có sẵn; CI dùng Chromium của Playwright.
const channel = process.env.CI ? undefined : "chrome";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, locale: "vi-VN", trace: "retain-on-failure", channel },
  projects: [
    { name: "dien-thoai", use: { viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, userAgent: devices["Pixel 7"].userAgent } },
    { name: "may-tinh", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: SUPABASE_URL,
      VITE_SUPABASE_ANON_KEY: localAnonKey(),
      VITE_TURNSTILE_SITE_KEY: "",
      VITE_RECAPTCHA_SITE_KEY: "",
      VITE_SENTRY_DSN: "",
      VITE_UMAMI_URL: "",
      VITE_UMAMI_WEBSITE_ID: "",
    },
  },
});
