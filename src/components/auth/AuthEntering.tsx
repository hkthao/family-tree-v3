import { t } from "@lingui/core/macro";

import { AuthLayout } from "@/components/AuthLayout";
import { SpokeSpinner } from "@/components/SpokeSpinner";

/** Màn "đang vào": hiện trong lúc kiểm tra phiên đăng nhập và việc đồng ý điều khoản. */
export function AuthEntering() {
  return (
    <AuthLayout>
      <div className="auth-entering auth-stack" role="status" aria-busy="true">
        <SpokeSpinner />
        <p className="auth-note">{t`Đang tải…`}</p>
      </div>
    </AuthLayout>
  );
}
