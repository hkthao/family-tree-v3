import { useSyncExternalStore, type ReactNode } from "react";
import { t } from "@lingui/core/macro";

import { IconMoon, IconSun } from "@/components/icons";
import { LOCALES, currentLocale } from "@/lib/i18n";
import { useChangeLocale } from "@/lib/i18n/useLocale";
import { setTheme, subscribeTheme } from "@/lib/theme";

function PreferenceButton({ label, onClick, children, pressed, theme }: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean;
  theme?: "light" | "dark";
}) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed}
      data-theme={theme} onClick={onClick}>
      {children}
    </button>
  );
}

export function AuthPreferences() {
  const changeLocale = useChangeLocale();
  const locale = currentLocale();
  const dark = useSyncExternalStore(subscribeTheme, () => document.documentElement.classList.contains("dark"));

  return (
    <div className="auth-preferences">
      <div className="auth-pill" role="group" aria-label={t`Giao diện sáng tối`}>
        <PreferenceButton label={t`Giao diện sáng`} theme="light" pressed={!dark} onClick={() => setTheme("light")}>
          <IconSun />
        </PreferenceButton>
        <PreferenceButton label={t`Giao diện tối`} theme="dark" pressed={dark} onClick={() => setTheme("dark")}>
          <IconMoon />
        </PreferenceButton>
      </div>
      <div className="auth-pill" role="group" aria-label={t`Ngôn ngữ giao diện`}>
        {LOCALES.map(({ id, label }) => (
          <PreferenceButton key={id} label={label} pressed={id === locale}
            onClick={() => { if (id !== locale) void changeLocale(id); }}>
            <Flag vietnamese={id === "vi"} />
          </PreferenceButton>
        ))}
      </div>
    </div>
  );
}

function Flag({ vietnamese }: { vietnamese: boolean }) {
  return (
    <svg className="auth-flag" aria-hidden="true" width="22" height="15" viewBox="0 0 30 20">
      {vietnamese ? (
        <>
          <rect width="30" height="20" fill="#DA251D" />
          <polygon fill="#FFDD00" points="15,4 16.35,8.15 20.7,8.15 17.18,10.7 18.53,14.85 15,12.3 11.47,14.85 12.82,10.7 9.3,8.15 13.65,8.15" />
        </>
      ) : (
        <>
          <rect width="30" height="20" fill="#012169" />
          <path d="M0 0L30 20M30 0L0 20" stroke="white" strokeWidth="4" />
          <path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" strokeWidth="1.6" />
          <path d="M15 0V20M0 10H30" stroke="white" strokeWidth="6" />
          <path d="M15 0V20M0 10H30" stroke="#C8102E" strokeWidth="3.4" />
        </>
      )}
    </svg>
  );
}
