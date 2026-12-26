import { AuthButton, AuthDivider, AuthGoogleButton, AuthNotice } from "@/components/auth/AuthControls";
import type { useOAuthSignIn } from "@/hooks/useOAuthSignIn";

import { t } from "@lingui/core/macro";

// Tạm ẩn nút Facebook: app Facebook chưa trả email về GoTrue
// ("Error getting user email from external provider") nên không tạo được
// tài khoản. Đổi thành true khi đã bật Advanced Access cho quyền `email`
// và chuyển app Facebook sang Live.
const SHOW_FACEBOOK = false;

interface Props {
  /** Do trang giữ, để trang khoá được các nút khác khi đang chuyển hướng. */
  oauth: ReturnType<typeof useOAuthSignIn>;
  /** Where Supabase should redirect after the provider OAuth flow. */
  redirectTo?: string;
  /** Khoá nút (vd. chưa tick đồng ý điều khoản ở trang đăng ký). */
  disabled?: boolean;
}

/** Nút "Tiếp tục với Google / Facebook". Nhà cung cấp phải được bật trong cấu hình Auth của máy chủ. */
export function SocialAuthButtons({ oauth, redirectTo, disabled }: Props) {
  const { busy, error } = oauth;
  const signIn = (provider: "google" | "facebook") => oauth.signIn(provider, redirectTo);

  return (
    <div className="auth-stack">
      <AuthDivider>{t`hoặc tiếp tục với`}</AuthDivider>
      {error && <AuthNotice kind="error">{error}</AuthNotice>}
      <div className={SHOW_FACEBOOK ? "grid grid-cols-2 gap-2" : "contents"}>
        <AuthGoogleButton
          variant="secondary"
          onClick={() => signIn("google")}
          busy={busy === "google"}
          disabled={disabled || busy !== null}
        />
        {SHOW_FACEBOOK && (
          <ProviderButton
            label="Facebook"
            onClick={() => signIn("facebook")}
            busy={busy === "facebook"}
            disabled={disabled || busy !== null}
            icon={<FacebookGlyph />}
          />
        )}
      </div>
    </div>
  );
}

function ProviderButton({
  label,
  onClick,
  busy,
  disabled,
  icon,
}: {
  label: string;
  onClick: () => void;
  busy: boolean;
  disabled: boolean;
  icon: React.ReactNode;
}) {
  // icon-audit: ok — icon do nơi gọi truyền vào (logo từng nhà cung cấp)

  return (
    <AuthButton
      type="button"
      variant="secondary"
      onClick={onClick}
      disabled={disabled}
      aria-label={t`Tiếp tục với ${label}`}
      title={t`Tiếp tục với ${label}`}
      className="w-full"
    >
      {busy ? (
        <span className="text-sm">…</span>
      ) : (
        <span className="inline-flex items-center gap-1.5">
          {icon}
          <span className="hidden sm:inline text-sm">{label}</span>
        </span>
      )}
    </AuthButton>
  );
}

// ─── Brand glyphs ────────────────────────────────────────────────────

function FacebookGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12c0-6.627-5.373-12-12-12S0 5.373 0 12c0 5.99 4.388 10.954 10.125 11.854V15.469H7.078V12h3.047V9.356c0-3.007 1.792-4.668 4.533-4.668 1.312 0 2.686.234 2.686.234v2.953H15.83c-1.491 0-1.956.925-1.956 1.874V12h3.328l-.532 3.469h-2.796v8.385C19.612 22.954 24 17.99 24 12z"
      />
    </svg>
  );
}
