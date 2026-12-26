import { HDR_BTN, HDR_GROUP, MENU_ITEM, MENU_PANEL } from "@/components/headerStyles";
import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState } from "react";

import { FeaturesButton } from "@/components/FeaturesButton";
import { GlobalSearch } from "@/components/GlobalSearch";
import {
  IconGlobe,
  IconMoon,
  IconMore,
  IconPhoneDownload,
  IconQrCode,
  IconRefresh,
  IconSun,
} from "@/components/icons";
import { useInstallApp } from "@/components/InstallAppButton";
import { QrCodeModal } from "@/components/QrCodeModal";
import { LanguageButton } from "@/components/LanguageSwitcher";
import { NotificationBell } from "@/components/NotificationBell";
import {
  ThemeQuickToggle,
  useThemeToggle,
} from "@/components/ThemeQuickToggle";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { LOCALES, currentLocale } from "@/lib/i18n";
import { useChangeLocale } from "@/lib/i18n/useLocale";
import { forceRefreshAll } from "@/lib/queryClient";

/**
 * Cụm nút bên phải thanh đầu app.
 *  - Màn rộng (≥sm): các nút riêng — Tính năng, Tìm kiếm, Thông báo, Ngôn ngữ, Sáng/Tối.
 *  - Điện thoại: Tính năng (khi không có thanh tab), Tìm kiếm, Thông báo + menu ba chấm dọc chứa
 *    phần còn lại, như các app điện thoại.
 */
export function HeaderActions() {
  const wide = useMediaQuery("(min-width: 640px)");
  const [qrOpen, setQrOpen] = useState(false);
  // Gắn ở đây (luôn mounted) chứ không trong menu: sự kiện beforeinstallprompt chỉ phát một lần lúc tải trang.
  const install = useInstallApp();
  const url = typeof window === "undefined" ? "" : window.location.origin;
  return (
    <>
      {wide ? (
        <div className={HDR_GROUP}>
          <FeaturesButton />
          <GlobalSearch />
          <NotificationBell />
          <LanguageButton />
          <ThemeQuickToggle />
          {/* Tiện ích ít dùng (QR mở app, tải lại dữ liệu) luôn nằm trong menu ba chấm, kể cả trên máy tính, để thanh đầu không chật. */}
          <MoreMenu onQr={() => setQrOpen(true)} install={install} />
        </div>
      ) : (
        <MobileActions onQr={() => setQrOpen(true)} install={install} />
      )}
      <QrCodeModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        url={url}
        title={t`Mở Dòng Họ Việt trên điện thoại`}
        description={t`Mở camera điện thoại, hướng vào mã QR để mở app.`}
      />
    </>
  );
}

/** Hai mục tiện ích dùng chung cho menu ba chấm (điện thoại + máy tính). */
type InstallApi = ReturnType<typeof useInstallApp>;

function UtilityItems({
  onQr,
  install,
  close,
}: {
  onQr: () => void;
  install: InstallApi;
  close: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      {install.canInstall && (
        <button
          type="button"
          role="menuitem"
          className={MENU_ITEM}
          onClick={() => {
            close();
            void install.install();
          }}
        >
          <IconPhoneDownload className="text-muted-foreground" />
          {t`Cài app lên màn hình`}
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        className={MENU_ITEM}
        onClick={() => {
          close();
          onQr();
        }}
      >
        <IconQrCode className="text-muted-foreground" />
        {t`Mã QR mở app`}
      </button>
      <button
        type="button"
        role="menuitem"
        className={MENU_ITEM}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await forceRefreshAll();
          } catch {
            setBusy(false);
          }
        }}
      >
        <IconRefresh
          className={`text-muted-foreground ${busy ? "animate-spin" : ""}`}
        />
        {busy ? t`Đang tải lại…` : t`Tải lại dữ liệu`}
      </button>
    </>
  );
}

/** Menu ba chấm cho màn rộng: chỉ chứa tiện ích (các nút chính vẫn nằm ngoài thanh). */
function MoreMenu({
  onQr,
  install,
}: {
  onQr: () => void;
  install: InstallApi;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);
  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        aria-label={t`Tuỳ chọn`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        title={t`Tuỳ chọn`}
        className={`${HDR_BTN} inline-flex aria-expanded:bg-soft`}
      >
        <IconMore className="size-[22px]" />
      </button>
      {menuOpen && (
        <div
          role="menu"
          className={MENU_PANEL}
        >
          <UtilityItems
            onQr={onQr}
            install={install}
            close={() => setMenuOpen(false)}
          />
        </div>
      )}
    </div>
  );
}

function MobileActions({
  onQr,
  install,
}: {
  onQr: () => void;
  install: InstallApi;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const { dark, toggle } = useThemeToggle();
  const changeLocale = useChangeLocale();

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <div className={HDR_GROUP}>
      <FeaturesButton />
      <GlobalSearch />
      <NotificationBell />
      <div ref={wrapRef} className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={t`Tuỳ chọn`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title={t`Tuỳ chọn`}
          className={`${HDR_BTN} inline-flex aria-expanded:bg-soft`}
        >
          <IconMore className="size-[22px]" />
        </button>
        {menuOpen && (
          <div
            role="menu"
            className={MENU_PANEL}
          >
            {LOCALES.filter((l) => l.id !== currentLocale()).map((l) => (
              <button
                key={l.id}
                type="button"
                role="menuitem"
                className={MENU_ITEM}
                onClick={() => {
                  setMenuOpen(false);
                  void changeLocale(l.id);
                }}
              >
                <IconGlobe className="text-muted-foreground" />
                {l.label}
              </button>
            ))}
            <button
              type="button"
              role="menuitem"
              className={MENU_ITEM}
              onClick={() => {
                toggle();
                setMenuOpen(false);
              }}
            >
              {dark ? (
                <IconSun className="text-muted-foreground" />
              ) : (
                <IconMoon className="text-muted-foreground" />
              )}
              {dark ? t`Giao diện sáng` : t`Giao diện tối`}
            </button>
            <UtilityItems
              onQr={onQr}
              install={install}
              close={() => setMenuOpen(false)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
