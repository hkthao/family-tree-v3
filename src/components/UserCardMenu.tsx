import { MORE_BUTTON } from "@/components/ui/moreButton";
import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState } from "react";

import { MENU_ITEM, MENU_PANEL } from "@/components/headerStyles";
import { IconKey, IconLogOut, IconMore, IconQrCode, IconUser } from "@/components/icons";
import { accountDialog } from "@/lib/accountDialog";
import { signOutAndClearCache } from "@/lib/auth-actions";
import { phoneLogin } from "@/lib/phoneLogin";

/** Nút ⋮ cạnh tên người dùng ở chân menu trái: các việc của tài khoản. */
export function UserCardMenu({ onPick }: { onPick: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    // Bắt ở pha capture để Escape chỉ đóng menu này, không đóng luôn ngăn kéo.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const pick = () => {
    setOpen(false);
    onPick();
  };

  return (
    <div
      ref={root}
      className="relative shrink-0"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t`Tuỳ chọn tài khoản`}
        title={t`Tuỳ chọn tài khoản`}
        data-testid="drawer-user-menu"
        className={MORE_BUTTON}
      >
        <IconMore className="size-5" />
      </button>
      {open && (
        <div className={`${MENU_PANEL} !bottom-full !top-auto mb-2 !min-w-[min(236px,calc(85vw_-_2rem))] !max-w-[calc(min(280px,85vw)_-_2rem)] max-h-[calc(100dvh_-_9rem)] overflow-y-auto`}>
          <button type="button" onClick={() => { pick(); accountDialog.set("account"); }} className={MENU_ITEM}>
            <IconUser />
            {t`Tài khoản của tôi`}
          </button>
          <button type="button" onClick={() => { pick(); accountDialog.set("password"); }} className={MENU_ITEM}>
            <IconKey />
            {t`Đổi mật khẩu`}
          </button>
          <button type="button" onClick={() => { pick(); phoneLogin.set(true); }} className={MENU_ITEM}>
            <IconQrCode />
            {t`Đăng nhập trên điện thoại`}
          </button>
          <button
            type="button"
            data-testid="drawer-logout-button"
            onClick={() => {
              pick();
              void signOutAndClearCache();
            }}
            className={`${MENU_ITEM} text-primary`}
          >
            <IconLogOut />
            {t`Đăng xuất`}
          </button>
        </div>
      )}
    </div>
  );
}
