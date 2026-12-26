import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { AuthLayout } from "@/components/AuthLayout";
import { AuthButton, AuthEmailField, AuthField, AuthFields, AuthLoginLink,
  AuthNotice, AuthPasswordField } from "@/components/auth/AuthControls";
import { AuthTerms } from "@/components/auth/AuthTerms";
import { IconUser, IconUserPlus } from "@/components/icons";
import { SocialAuthButtons } from "@/components/SocialAuthButtons";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { useTurnstile } from "@/hooks/useTurnstile";
import { authErrorText } from "@/lib/authError";
import { useOAuthSignIn } from "@/hooks/useOAuthSignIn";
import { safeNext } from "@/lib/safeNext";
import { TERMS_VERSION } from "@/lib/terms";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";
export default function Signup() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const captcha = useTurnstile();
  const oauth = useOAuthSignIn();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreed || oauth.busy) return;
    setError(null);
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          ...captcha.options,
          data: {
            display_name: displayName || email.split("@")[0],
            // Bằng chứng đã đồng ý điều khoản + chính sách (Nghị định 356/2025).
            terms_accepted_at: new Date().toISOString(),
            terms_version: TERMS_VERSION,
          },
          emailRedirectTo: `${window.location.origin}${next ?? "/clans"}`,
        },
      });
      if (error) setError(authErrorText(error));
      // Máy chủ bật bắt buộc xác nhận thì chưa có phiên: chuyển trang lúc này sẽ bị đá về đăng nhập.
      else if (!data?.session) setConfirmEmail(true);
      else navigate(next ?? "/");
    } catch (error) {
      setError(authErrorText(error));
    } finally {
      setBusy(false);
      captcha.renew();
    }
  }

  return (
    <AuthLayout title={t`Tạo tài khoản`} subtitle={t`Bắt đầu xây dựng dòng họ`}>
      {confirmEmail ? (
        <>
          <AuthNotice kind="success">
            {t`Đã gửi email xác nhận. Xem hộp thư, cả thư rác, rồi bấm vào liên kết.`}
          </AuthNotice>
          <AuthLoginLink to={loginHref} />
        </>
      ) : (
      <form onSubmit={onSubmit} className="auth-stack">
        {error && <AuthNotice kind="error">{error}</AuthNotice>}
        <AuthFields>
          <AuthField id="display_name" label={t`Tên hiển thị`} icon={<IconUser />}
            type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)}
            placeholder={t`Nguyễn Văn A`} autoComplete="name" />
          <AuthEmailField value={email} onChange={(e) => setEmail(e.target.value)} />
          <AuthPasswordField id="password" label={t`Mật khẩu`} autoComplete="new-password"
            value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder={t`Tạo mật khẩu`} note={t`Tối thiểu 8 ký tự.`} />
        </AuthFields>

        <AuthTerms consent={{ checked: agreed, onChange: setAgreed }} />
        {!agreed && <p className="auth-note">{t`Đánh dấu đồng ý ở trên để tiếp tục.`}</p>}
        <TurnstileWidget ref={captcha.ref} onToken={captcha.setToken} />

        <AuthButton data-testid="signup-submit" type="submit" disabled={busy || oauth.busy !== null || !agreed || !captcha.ready}>
          <IconUserPlus />
          {busy ? t`Đang tạo…` : t`Tạo tài khoản`}
        </AuthButton>

        <SocialAuthButtons
          oauth={oauth}
          disabled={busy || !agreed}
          redirectTo={next ? `${window.location.origin}${next}` : undefined}
        />
        <AuthLoginLink to={loginHref} />
      </form>
      )}
    </AuthLayout>
  );
}
