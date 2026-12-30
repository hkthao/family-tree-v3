import { lazy, Suspense, useEffect, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";

import { LoadingState } from "@/components/LoadingState";
import { SidePanel } from "@/components/SidePanel";
import { useAuth } from "@/hooks/useAuth";
import { accountDialog } from "@/lib/accountDialog";

import { t } from "@lingui/core/macro";

const AccountContent = lazy(() => import("@/pages/Account").then((m) => ({ default: m.AccountContent })));
const PasswordForm = lazy(() => import("@/pages/AccountPassword").then((m) => ({ default: m.PasswordForm })));

/** Hộp giữa màn hình cho các việc của tài khoản, không phải rời trang đang xem. */
export function AccountDialogHost() {
  const which = useSyncExternalStore(accountDialog.subscribe, accountDialog.get, () => null);
  const { user } = useAuth();
  const { pathname } = useLocation();

  // Bấm một liên kết trong hộp (hoặc đăng xuất) là đã sang trang khác: đóng hộp.
  useEffect(() => accountDialog.set(null), [pathname, user?.id]);

  const close = () => accountDialog.set(null);
  return (
    <SidePanel
      open={!!user && which !== null}
      layout="center"
      title={which === "password" ? t`Đổi mật khẩu` : t`Tài khoản`}
      subtitle={which === "password" ? t`Mật khẩu mới có ít nhất 8 ký tự.` : t`Hồ sơ, thông báo, ngôn ngữ và giao diện.`}
      // Tuỳ chọn ở Tài khoản lưu ngay khi bấm; chỉ hộp mật khẩu mới có dữ liệu đang gõ dở để hỏi lại.
      guard={which === "password"}
      onClose={close}
    >
      <Suspense fallback={<LoadingState />}>
        {which === "password" ? (
          <PasswordForm onCancel={close} />
        ) : (
          <div data-account-page className="space-y-3">
            <AccountContent />
          </div>
        )}
      </Suspense>
    </SidePanel>
  );
}
