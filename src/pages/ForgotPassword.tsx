import { useState } from "react";

import { AuthLayout } from "@/components/AuthLayout";
import { AuthButton, AuthEmailField, AuthFields, AuthLoginLink, AuthNotice } from "@/components/auth/AuthControls";
import { IconMail } from "@/components/icons";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { useTurnstile } from "@/hooks/useTurnstile";
import { authErrorText } from "@/lib/authError";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";
export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const captcha = useTurnstile();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
        ...captcha.options,
      });
      if (error) setError(authErrorText(error));
      else setSent(true);
    } catch (error) {
      setError(authErrorText(error));
    } finally {
      setBusy(false);
      captcha.renew();
    }
  }

  return (
    <AuthLayout
      title={t`Quên mật khẩu`}
      subtitle={sent ? undefined : t`Nhập email để nhận liên kết đặt lại mật khẩu.`}
    >
      {sent ? (
        <>
          <AuthNotice kind="success">
            {t`Nếu email có trong hệ thống, chúng tôi đã gửi liên kết đặt lại mật khẩu. Xem hộp thư, cả thư rác, rồi bấm vào liên kết.`}
          </AuthNotice>
          <AuthLoginLink />
        </>
      ) : (
        <form onSubmit={onSubmit} className="auth-stack">
          {error && <AuthNotice kind="error">{error}</AuthNotice>}
          <AuthFields>
            <AuthEmailField value={email} onChange={(e) => setEmail(e.target.value)} />
          </AuthFields>
          <TurnstileWidget google={false} ref={captcha.ref} onToken={captcha.setToken} />
          <AuthButton type="submit" disabled={busy || !captcha.ready}>
            <IconMail />
            {busy ? t`Đang gửi…` : t`Gửi liên kết đặt lại`}
          </AuthButton>
          <AuthLoginLink />
        </form>
      )}
    </AuthLayout>
  );
}
