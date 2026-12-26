import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";

import { AppLogo } from "@/components/AppLogo";
import { AuthBackground } from "@/components/AuthBackground";
import { AppVersion } from "@/components/AppVersion";
import { AuthPreferences } from "@/components/auth/AuthPreferences";
import "@/components/auth/auth.css";

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <main className="auth-page">
      <AuthBackground />
      <AuthPreferences />
      <div className="auth-column auth-stack">
        <header className="auth-brand auth-stack">
          <div className="auth-brand-name auth-stack">
            <AppLogo size={64} />
            <span>{t`Dòng Họ Việt`}</span>
          </div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </header>
        {children}
      </div>
      <footer className="auth-footer">
        <span>{t`© 2026 Dòng Họ Việt`}</span>
        <span aria-hidden="true">·</span>
        <AppVersion className="auth-version" />
      </footer>
    </main>
  );
}
