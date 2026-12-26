import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { AuthLayout } from "@/components/AuthLayout";
import { IconLogIn, IconMail, IconQrCode, IconUserPlus } from "@/components/icons";
import { AuthButton, AuthButtonLink, AuthDivider, AuthEmailField, AuthFields,
  AuthGoogleButton, AuthLink, AuthLinkButton, AuthNotice, AuthPasswordField } from "@/components/auth/AuthControls";
import { AuthTerms } from "@/components/auth/AuthTerms";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { useTurnstile } from "@/hooks/useTurnstile";
import { QrScannerModal } from "@/components/QrScannerModal";
import { authErrorText } from "@/lib/authError";
import { track } from "@/lib/analytics";
import { useOAuthSignIn } from "@/hooks/useOAuthSignIn";
import { safeNext } from "@/lib/safeNext";
import { getDemoClanIds } from "@/lib/queries/platformSettings";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";
type Mode = "password" | "magic-link";

export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const signupHref = next
    ? `/signup?next=${encodeURIComponent(next)}`
    : "/signup";
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Form email/mật khẩu là phụ — mặc định ẩn để không "dội" khách mới. Người
  // đã có tài khoản bấm "Đăng nhập bằng email" để mở.
  const [showEmail, setShowEmail] = useState(false);
  const oauth = useOAuthSignIn();
  const [scannerOpen, setScannerOpen] = useState(false);
  const captcha = useTurnstile();

  // Dòng họ demo (cấu hình động ở /admin) — cho khách xem thử TRƯỚC khi đăng
  // nhập, giảm rơi ở trang /login (nguồn chính từ Facebook).
  const { data: demoClanIds } = useQuery({
    queryKey: ["demo-clan-ids"],
    queryFn: () => getDemoClanIds(),
    staleTime: 10 * 60 * 1000,
  });
  // Nhiều dòng họ demo → nút "Xem thử" mở dòng họ đầu tiên.
  const demoClanId = demoClanIds?.[0];

  // Đăng nhập bằng Google (1 chạm) — kênh chính. Sau OAuth quay lại đúng link
  // khách muốn xem (next) hoặc /clans.
  function signInGoogle() {
    track("login_google_click");
    void oauth.signIn("google", next ? `${window.location.origin}${next}` : undefined);
  }

  function onScan(text: string) {
    setScannerOpen(false);
    // Trust only same-origin URLs (or relative). Anything else is
    // a hostile QR (sneaky phishing payload).
    try {
      const url = new URL(text, window.location.origin);
      if (url.origin !== window.location.origin) {
        setError(
          t`Mã QR không thuộc Dòng Họ Việt. Bỏ qua để bảo vệ tài khoản.`,
        );
        return;
      }
      // Hard-navigate so Supabase JS picks up the hash/code on
      // the fresh load.
      window.location.href = url.toString();
    } catch {
      setError(t`Mã QR không hợp lệ.`);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (oauth.busy) return;
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === "password") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
          options: captcha.options,
        });
        if (error) setError(authErrorText(error));
        else {
          track("signed_in", { method: "password" });
          navigate(next ?? "/");
        }
      } else {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            ...captcha.options,
            emailRedirectTo: `${window.location.origin}${next ?? "/clans"}`,
          },
        });
        if (error) setError(authErrorText(error));
        else {
          track("login_link_sent");
          setInfo(t`Đã gửi liên kết đăng nhập. Kiểm tra email của bạn.`);
        }
      }
    } catch (error) {
      setError(authErrorText(error));
    } finally {
      setBusy(false);
      captcha.renew();
    }
  }

  return (
    <AuthLayout
      title={showEmail ? t`Đăng nhập bằng email` : t`Đăng nhập`}
      subtitle={showEmail ? undefined : t`Xem cây gia phả và cùng vun đắp dòng họ của bạn.`}
    >
      {!scannerOpen && (
        <>
          <AuthGoogleButton variant="primary" onClick={signInGoogle}
            busy={oauth.busy !== null} disabled={busy || oauth.busy !== null} />
          {oauth.error && <AuthNotice kind="error">{oauth.error}</AuthNotice>}

          {demoClanId && (
            <AuthButtonLink to={`/xem/clans/${demoClanId}`} onClick={() => track("demo_view_click")}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z" />
              </svg>
              {t`Xem thử gia phả mẫu`}
            </AuthButtonLink>
          )}
        </>
      )}

      {showEmail ? (
        <>
          {!scannerOpen && <AuthDivider>{t`hoặc`}</AuthDivider>}
          <form onSubmit={onSubmit} className="auth-stack">
            {error && <AuthNotice kind="error">{error}</AuthNotice>}
            {info && <AuthNotice kind="success">{info}</AuthNotice>}

            <AuthFields>
              <AuthEmailField value={email} onChange={(e) => setEmail(e.target.value)}
                autoComplete={mode === "password" ? "username" : "email"}
                // Máy có chuột: đưa con trỏ vào ô email ngay. Điện thoại không, để bàn phím khỏi bật che màn.
                autoFocus={window.matchMedia?.("(pointer: fine)").matches}
                placeholder={mode === "magic-link" ? t`Nhập email` : undefined} />
              {mode === "password" && (
                <AuthPasswordField id="password" label={t`Mật khẩu`} autoComplete="current-password"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder={t`Ít nhất 8 ký tự`} />
              )}
            </AuthFields>

            {mode === "password" && (
              <AuthLink to="/forgot-password" className="auth-link--end">{t`Quên mật khẩu?`}</AuthLink>
            )}
            <TurnstileWidget ref={captcha.ref} onToken={captcha.setToken} />
            <AuthButton data-testid="login-submit" type="submit" disabled={busy || oauth.busy !== null || !captcha.ready}>
              <IconLogIn />
              {busy ? t`Đang xử lý…` : mode === "password" ? t`Đăng nhập` : t`Gửi liên kết qua email`}
            </AuthButton>

            {mode === "password" && (
              <AuthButton variant="secondary" disabled={busy || oauth.busy !== null} onClick={() => setScannerOpen(true)}>
                <IconQrCode />
                {t`Đăng nhập nhanh (quét mã QR)`}
              </AuthButton>
            )}

            <AuthLinkButton disabled={busy} onClick={() => {
              setMode(mode === "password" ? "magic-link" : "password");
              setError(null);
              setInfo(null);
            }}>
              {mode === "password" ? t`Đăng nhập bằng liên kết qua email` : t`Dùng mật khẩu`}
            </AuthLinkButton>
          </form>
          <AuthLink to={signupHref}>{t`Đăng ký tài khoản mới`}</AuthLink>
          {/* Màn này vẫn có nút Google (tạo được tài khoản mới) nên giữ câu đồng ý điều khoản. */}
          <AuthTerms />
        </>
      ) : (
        <>
          <AuthButton data-testid="login-email-open" variant="secondary" onClick={() => setShowEmail(true)}>
            <IconMail />
            {t`Đăng nhập bằng email`}
          </AuthButton>
          <AuthButtonLink to={signupHref}>
            <IconUserPlus />
            {t`Đăng ký tài khoản mới`}
          </AuthButtonLink>
          <AuthTerms />
        </>
      )}

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDecode={onScan}
      />
    </AuthLayout>
  );
}
