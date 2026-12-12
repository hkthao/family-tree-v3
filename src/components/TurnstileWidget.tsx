import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

import {
  loadTurnstile,
  turnstileEnabled,
  turnstileSiteKey,
  type TurnstileApi,
} from "@/lib/turnstile";

import { i18n } from "@lingui/core";
import { t } from "@lingui/core/macro";

export interface TurnstileHandle {
  /** Xin token mới (token chỉ dùng một lần) — gọi sau mỗi lần gửi form. */
  reset: () => void;
}

/**
 * Ô kiểm tra Turnstile. `interaction-only`: thường vô hình, chỉ hiện khi Cloudflare nghi ngờ.
 * Không có site key thì không vẽ gì và `onToken` không bao giờ được gọi — form nhận biết bằng `turnstileEnabled()`.
 */
export const TurnstileWidget = forwardRef<
  TurnstileHandle,
  { onToken: (token: string | null) => void }
>(function TurnstileWidget({ onToken }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const idRef = useRef<string | null>(null);
  const apiRef = useRef<TurnstileApi | null>(null);
  const [blocked, setBlocked] = useState(false);
  const cb = useRef(onToken);
  cb.current = onToken;

  useImperativeHandle(ref, () => ({
    reset: () => {
      cb.current(null);
      if (apiRef.current && idRef.current) apiRef.current.reset(idRef.current);
    },
  }));

  useEffect(() => {
    if (!turnstileEnabled()) return;
    let dead = false;
    void loadTurnstile().then((api) => {
      if (dead) return;
      if (!api || !box.current) {
        setBlocked(true);
        return;
      }
      apiRef.current = api;
      idRef.current = api.render(box.current, {
        sitekey: turnstileSiteKey(),
        appearance: "interaction-only",
        // Theo theme của APP (class `dark` trên <html>), không theo hệ điều hành; giãn bằng ô nhập.
        theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
        size: "flexible",
        language: i18n.locale === "en" ? "en" : "vi",
        callback: (tok) => cb.current(tok),
        "expired-callback": () => cb.current(null),
        "error-callback": () => cb.current(null),
      });
    });
    return () => {
      dead = true;
      if (apiRef.current && idRef.current) apiRef.current.remove(idRef.current);
      idRef.current = null;
    };
  }, []);

  if (!turnstileEnabled()) return null;
  return (
    <div>
      <div ref={box} className="w-full overflow-hidden rounded-md" />
      {blocked && (
        <p className="text-sm text-destructive">
          {t`Không tải được bước kiểm tra bảo mật. Hãy tắt trình chặn quảng cáo hoặc đăng nhập bằng Google.`}
        </p>
      )}
    </div>
  );
});
