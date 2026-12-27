import { useEffect, useState } from "react";
import { t } from "@lingui/core/macro";

import { AuthLayout } from "@/components/AuthLayout";
import { SpokeSpinner } from "@/components/SpokeSpinner";
import { AuthButton, AuthLinkButton } from "@/components/auth/AuthControls";
import { IconRefresh } from "@/components/icons";
import { signOutEvenOffline } from "@/lib/auth-actions";

/** Màn "đang vào": hiện trong lúc kiểm tra phiên đăng nhập và việc đồng ý điều khoản. */
export function AuthEntering() {
  const [takingLong, setTakingLong] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setTakingLong(true), 10_000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AuthLayout>
      <div className="auth-stack">
        <div className="auth-entering auth-stack" role="status" aria-busy="true">
          <SpokeSpinner />
          <p className="auth-note">{t`Đang tải…`}</p>
        </div>
        {takingLong && (
          <div className="auth-stack">
            <p className="auth-note" role="status">{t`Tải lâu hơn bình thường. Kiểm tra mạng rồi thử lại.`}</p>
            <AuthButton onClick={() => window.location.reload()}>
              <IconRefresh aria-hidden="true" />
              {t`Thử lại`}
            </AuthButton>
            <AuthLinkButton disabled={leaving} onClick={() => {
              setLeaving(true);
              void signOutEvenOffline().then(() => window.location.assign("/login"));
            }}>
              {t`Đăng xuất`}
            </AuthLinkButton>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
