import { useState } from "react";
import { Link } from "react-router-dom";

import { TurnstileWidget } from "@/components/TurnstileWidget";
import { useTurnstile } from "@/hooks/useTurnstile";
import { AuthLayout } from "@/components/AuthLayout";
import { IconMail } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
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
      if (error) setError(error.message);
      else setSent(true);
    } finally {
      setBusy(false);
      captcha.renew();
    }
  }

  return (
    <AuthLayout
      title={t`Quên mật khẩu`}
      subtitle={t`Nhập email để nhận liên kết đặt lại mật khẩu`}
    >
      {sent ? (
        <div className="space-y-5">
          <Alert>
            <AlertDescription>
              <Trans>
                <Trans>
                  <Trans>
                    <Trans>
                      Nếu email có trong hệ thống, chúng tôi đã gửi liên kết đặt
                      lại mật khẩu. Kiểm tra hộp thư (cả thư mục spam) và bấm
                      vào liên kết để đặt mật khẩu mới.
                    </Trans>
                  </Trans>
                </Trans>
              </Trans>
            </AlertDescription>
          </Alert>
          <Link
            to="/login"
            className="block text-center text-base text-primary hover:underline"
          >
            {t`← Về đăng nhập`}
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" required>
              Email
            </Label>
            <Input
              id="email"
              icon={<IconMail />}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ban@example.com"
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <TurnstileWidget ref={captcha.ref} onToken={captcha.setToken} />

          <Button
            type="submit"
            className="w-full"
            disabled={busy || !captcha.ready}
          >
            <IconMail className="h-4 w-4 mr-1.5" />
            {busy ? t`Đang gửi…` : t`Gửi liên kết đặt lại`}
          </Button>

          <p className="text-center text-base text-muted-foreground">
            {t`Nhớ ra rồi?`}{" "}
            <Link to="/login" className="text-primary hover:underline">
              {t`Về đăng nhập`}
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
