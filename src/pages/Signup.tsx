import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { AuthLayout } from "@/components/AuthLayout";
import { IconLock, IconMail, IconUser, IconUserPlus } from "@/components/icons";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { useTurnstile } from "@/hooks/useTurnstile";
import { LegalLinks } from "@/components/LegalLinks";
import { TERMS_VERSION } from "@/lib/terms";
import { SocialAuthButtons } from "@/components/SocialAuthButtons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";
function safeNext(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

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
  const [agreed, setAgreed] = useState(false);
  const captcha = useTurnstile();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreed) return;
    setError(null);
    setBusy(true);
    try {
      const { error } = await supabase.auth.signUp({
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
      if (error) setError(error.message);
      else navigate(next ?? "/");
    } finally {
      setBusy(false);
      captcha.renew();
    }
  }

  return (
    <AuthLayout title={t`Tạo tài khoản`} subtitle={t`Bắt đầu xây dựng dòng họ`}>
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="display_name">{t`Tên hiển thị`}</Label>
          <Input
            icon={<IconUser />}
            id="display_name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={t`Nguyễn Văn A`}
            autoComplete="name"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="email" required>
            Email
          </Label>
          <Input
            icon={<IconMail />}
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@example.com"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password" required>
            {t`Mật khẩu`}
          </Label>
          <Input
            icon={<IconLock />}
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t`Tạo mật khẩu`}
          />
          <p className="text-sm text-muted-foreground">{t`Tối thiểu 8 ký tự.`}</p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <label className="flex items-start gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
          />
          <span>
            {t`Tôi đã đọc và đồng ý với`} <LegalLinks />, {t`gồm việc lưu dữ liệu trên máy chủ ngoài Việt Nam và xử lý dữ liệu nhạy cảm (tín ngưỡng, sức khoẻ, đời tư) nếu tôi nhập.`}
          </span>
        </label>

        <TurnstileWidget ref={captcha.ref} onToken={captcha.setToken} />

        <Button
          type="submit"
          className="w-full"
          disabled={busy || !agreed || !captcha.ready}
        >
          {busy ? (
            t`Đang tạo…`
          ) : (
            <>
              <IconUserPlus className="h-4 w-4 mr-1.5" />
              {t`Tạo tài khoản`}
            </>
          )}
        </Button>

        <p className="text-center text-base text-muted-foreground">
          {t`Đã có tài khoản?`}{" "}
          <Link to={loginHref} className="text-primary hover:underline">
            {t`Đăng nhập`}
          </Link>
        </p>

        <SocialAuthButtons
          disabled={!agreed}
          redirectTo={next ? `${window.location.origin}${next}` : undefined}
        />
      </form>
    </AuthLayout>
  );
}
