import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";

import { AppLogo } from "@/components/AppLogo";
import { AuthBackground } from "@/components/AuthBackground";
import { AppFooter } from "@/components/AppFooter";
import { AuthPreferences } from "@/components/auth/AuthPreferences";
import "@/components/auth/auth.css";

interface Props {
  /** Bỏ trống khi tiêu đề nằm trong thẻ (trang lời mời). */
  title?: string;
  subtitle?: string;
  children: ReactNode;
  centerContent?: boolean;
}

export function AuthLayout({ title, subtitle, children, centerContent }: Props) {
  return (
    <main className={centerContent ? "auth-page auth-page--center-content" : "auth-page"}>
      <AuthBackground />
      <AuthPreferences />
      <div className="auth-column auth-stack">
        <header className="auth-brand auth-stack">
          <div className="auth-brand-name auth-stack">
            <AppLogo size={64} />
            <span>{t`Dòng Họ Việt`}</span>
          </div>
          {title && <h1>{title}</h1>}
          {subtitle && <p>{subtitle}</p>}
        </header>
        {centerContent ? <div className="auth-centered-content">{children}</div> : children}
      </div>
      <AppFooter className="auth-footer" versionClassName="auth-version" />
    </main>
  );
}
