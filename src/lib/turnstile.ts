/**
 * Cloudflare Turnstile cho đăng nhập / đăng ký / quên mật khẩu (Supabase Auth/GoTrue hỗ trợ sẵn, reCAPTCHA thì không).
 *
 * - Site key ở VITE_TURNSTILE_SITE_KEY (công khai). Không có key → tắt hoàn toàn (dev / CI / chưa bật), form chạy như cũ.
 * - Script chỉ nạp khi một form có widget được mở.
 * - Token dùng MỘT LẦN: sau mỗi lần gửi phải `reset()` để lấy token mới.
 * - Máy chủ (GoTrue) mới là nơi quyết định: bật bằng GOTRUE_SECURITY_CAPTCHA_ENABLED + PROVIDER=turnstile + SECRET.
 */

export type TurnstileApi = {
  render: (
    el: HTMLElement,
    opts: {
      sitekey: string;
      appearance?: "always" | "execute" | "interaction-only";
      theme?: "auto" | "light" | "dark";
      /** Ngôn ngữ chữ trong ô ("vi", "en"…). */
      language?: string;
      /** `flexible` = giãn theo bề ngang khung chứa (tối thiểu 300px) để khớp ô nhập. */
      size?: "normal" | "flexible" | "compact";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};

export const turnstileSiteKey = (): string =>
  (
    (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? ""
  ).trim();

export const turnstileEnabled = (): boolean => turnstileSiteKey() !== "";

let loading: Promise<TurnstileApi | null> | null = null;

/** Nạp script một lần. Trả null khi bị chặn (trình chặn quảng cáo, mạng) — để giao diện báo rõ và gợi ý Google. */
export function loadTurnstile(): Promise<TurnstileApi | null> {
  if (typeof document === "undefined" || !turnstileEnabled())
    return Promise.resolve(null);
  const w = window as unknown as { turnstile?: TurnstileApi };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  if (loading) return loading;
  loading = new Promise<TurnstileApi | null>((resolve) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve(w.turnstile ?? null);
    s.onerror = () => {
      loading = null; // cho phép thử lại
      resolve(null);
    };
    document.head.appendChild(s);
  });
  return loading;
}
