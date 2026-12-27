import { forwardRef, useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from "react";

import {
  loadTurnstile,
  turnstileEnabled,
  turnstileSiteKey,
  type TurnstileApi,
} from "@/lib/turnstile";

import { i18n } from "@lingui/core";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { getTheme, subscribeTheme } from "@/lib/theme";
import { t } from "@lingui/core/macro";

const subscribeLocale = (listener: () => void) => i18n.on("change", listener);
const getLanguage = () => i18n.locale === "en" ? "en" : "vi";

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
  { onToken: (token: string | null) => void; google?: boolean }
>(function TurnstileWidget({ onToken, google = true }, ref) {
  const language = useSyncExternalStore(subscribeLocale, getLanguage, getLanguage);
  const [theme, setTheme] = useState(getTheme);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const dark = theme === "dark" || (theme === "system" && systemDark);
  useEffect(() => subscribeTheme(setTheme), []);
  const box = useRef<HTMLDivElement>(null);
  const idRef = useRef<string | null>(null);
  const apiRef = useRef<TurnstileApi | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [failed, setFailed] = useState(false);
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
    cb.current(null);
    setBlocked(false);
    setFailed(false);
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
        theme: dark ? "dark" : "light",
        size: "flexible",
        language,
        callback: (tok) => {
          if (dead) return;
          setFailed(false);
          cb.current(tok);
        },
        "expired-callback": () => { if (!dead) cb.current(null); },
        "error-callback": () => {
          if (dead) return;
          setFailed(true);
          cb.current(null);
        },
      });
    })
      // Tải hoặc vẽ widget ném lỗi cũng phải báo cho người dùng.
      .catch(() => { if (!dead) setBlocked(true); });
    return () => {
      dead = true;
      if (apiRef.current && idRef.current) apiRef.current.remove(idRef.current);
      idRef.current = null;
    };
  }, [dark, language]);

  if (!turnstileEnabled()) return null;
  return (
    <div>
      <div ref={box} className="w-full overflow-hidden rounded-md" />
      {blocked && (
        <p className="auth-turnstile-error" role="alert">
          {google
            ? t`Không tải được bước kiểm tra bảo mật. Hãy tắt trình chặn quảng cáo hoặc đăng nhập bằng Google.`
            : t`Không tải được bước kiểm tra bảo mật. Hãy tắt trình chặn quảng cáo rồi tải lại trang.`}
        </p>
      )}
      {failed && !blocked && (
        <p className="auth-turnstile-error" role="alert">
          {t`Bước kiểm tra bảo mật chưa đạt.`}{" "}
          <button type="button" className="underline" onClick={() => {
            setFailed(false);
            if (apiRef.current && idRef.current) apiRef.current.reset(idRef.current);
          }}>{t`Thử lại`}</button>
        </p>
      )}
    </div>
  );
});
