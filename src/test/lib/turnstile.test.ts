import { describe, expect, it } from "vitest";

import { turnstileEnabled, turnstileSiteKey } from "@/lib/turnstile";

describe("turnstile", () => {
  it("không có VITE_TURNSTILE_SITE_KEY → tắt (form chạy như cũ, không chặn nút gửi)", () => {
    expect(turnstileSiteKey()).toBe("");
    expect(turnstileEnabled()).toBe(false);
  });
});
