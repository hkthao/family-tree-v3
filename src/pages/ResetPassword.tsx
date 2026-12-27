import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { AuthLayout } from "@/components/AuthLayout";
import { AuthButton, AuthFields, AuthLink, AuthLoginLink, AuthNotice, AuthPasswordField } from "@/components/auth/AuthControls";
import { IconCheck, IconLogIn } from "@/components/icons";
import { authErrorText } from "@/lib/authError";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";
export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  // Recovery session: supabase-js parses the token from the email link's
  // URL on load and fires PASSWORD_RECOVERY. We gate the form on having a
  // session so a direct visit (no link) shows guidance instead.
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    // Liên kết hỏng hoặc hết hạn thì không có phiên: sau vài giây phải nói rõ, không treo "Đang xác thực".
    let timer: number | undefined;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN")) {
        setReady(true);
      }
      if (event === "SIGNED_OUT") {
        setReady(false);
        setInvalid(true);
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
      // Chỉ đếm giờ sau khi biết chắc chưa có phiên: phiên từ liên kết có thể tới chậm một nhịp.
      else timer = window.setTimeout(() => setInvalid(true), 5000);
    }).catch(() => setInvalid(true));
    return () => {
      window.clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError(t`Mật khẩu tối thiểu 8 ký tự.`);
      return;
    }
    if (password !== confirm) {
      setError(t`Mật khẩu nhập lại không khớp.`);
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) setError(authErrorText(error));
      else setDone(true);
    } catch (error) {
      setError(authErrorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={t`Đặt lại mật khẩu`}
      subtitle={done ? undefined : t`Nhập mật khẩu mới cho tài khoản.`}
    >
      {done ? (
        <>
          <AuthNotice kind="success">
            {t`Đã đổi mật khẩu. Từ nay đăng nhập bằng mật khẩu mới.`}
          </AuthNotice>
          <AuthButton onClick={() => navigate("/")}>
            <IconLogIn />
            {t`Vào ứng dụng`}
          </AuthButton>
        </>
      ) : (
        <form onSubmit={onSubmit} className="auth-stack">
          {error && <AuthNotice kind="error">{error}</AuthNotice>}
          <AuthFields>
            <AuthPasswordField id="password" label={t`Mật khẩu mới`} autoComplete="new-password"
              value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder={t`Ít nhất 8 ký tự`} />
            <AuthPasswordField id="confirm" minLength={0} label={t`Nhập lại mật khẩu`} autoComplete="new-password"
              value={confirm} onChange={(e) => setConfirm(e.target.value)}
              placeholder={t`Nhập lại mật khẩu mới`} />
          </AuthFields>

          {!ready && invalid && (
            <>
              <AuthNotice kind="error">{t`Liên kết không hợp lệ hoặc đã hết hạn.`}</AuthNotice>
              <AuthLink to="/forgot-password">{t`Gửi lại liên kết đặt lại mật khẩu`}</AuthLink>
            </>
          )}
          {!ready && !invalid && (
            <AuthNotice>
              {t`Đang xác thực liên kết… Nếu bạn mở thẳng trang này, hãy bấm vào liên kết trong email “Đặt lại mật khẩu Dòng Họ Việt”.`}
            </AuthNotice>
          )}
          <AuthButton type="submit" disabled={busy || !ready}>
            <IconCheck />
            {busy ? t`Đang lưu…` : t`Đổi mật khẩu`}
          </AuthButton>
          <AuthLoginLink />
        </form>
      )}
    </AuthLayout>
  );
}
