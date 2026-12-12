import { useRef, useState } from "react";

import type { TurnstileHandle } from "@/components/TurnstileWidget";
import { turnstileEnabled } from "@/lib/turnstile";

/**
 * Trạng thái Turnstile của một form auth.
 * - `ready`: được phép bấm gửi (tắt captcha, hoặc đã có token).
 * - `options`: nhét vào `options` của supabase.auth.* (rỗng khi tắt).
 * - `renew()`: gọi sau MỖI lần gửi (token dùng một lần).
 */
export function useTurnstile() {
  const enabled = turnstileEnabled();
  const [token, setToken] = useState<string | null>(null);
  const ref = useRef<TurnstileHandle>(null);
  return {
    enabled,
    ref,
    setToken,
    ready: !enabled || token !== null,
    options: token ? { captchaToken: token } : {},
    renew: () => ref.current?.reset(),
  };
}
