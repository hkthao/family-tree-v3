import { HDR_BTN, HDR_GROUP, MORE_MENU_ITEM, MORE_MENU_PANEL, MORE_MENU_SECTION } from "@/components/headerStyles";
import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState, type ReactNode } from "react";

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
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { LOCALES, currentLocale } from "@/lib/i18n";
import { useChangeLocale } from "@/lib/i18n/useLocale";
import { forceRefreshAll } from "@/lib/queryClient";

/**
 * Cụm nút bên phải thanh đầu app.
 *  - Máy tính (≥1024px): các nút riêng — Tính năng, Tìm kiếm, Thông báo, Ngôn ngữ, Sáng/Tối.
 *  - Điện thoại: Tính năng (khi không có thanh tab), Tìm kiếm, Thông báo + menu ba chấm dọc chứa
 *    phần còn lại, như các app điện thoại.
 */
export function HeaderActions() {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  // Máy tính hẹp (menu trái + cột phụ cùng mở) thì thanh không đủ chỗ cho tên dòng họ: gom Ngôn ngữ, Sáng/Tối vào menu ⋮.
  const roomy = useMediaQuery("(min-width: 1280px)");
  const wide = desktop && roomy;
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
          className={MORE_MENU_ITEM}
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
        className={MORE_MENU_ITEM}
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
        className={MORE_MENU_ITEM}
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

/** Cùng nút mở và khung menu, thêm nhóm tuỳ chọn trên điện thoại. */
function MoreMenu({
  onQr,
  install,
  preferences,
}: {
  onQr: () => void;
  install: InstallApi;
  preferences?: (close: () => void) => ReactNode;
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
          aria-label={t`Tuỳ chọn`}
          className={`${MORE_MENU_PANEL} ${preferences ? "w-[244px]" : "w-[224px]"}`}
        >
          {preferences && (
            <div role="group" className={MORE_MENU_SECTION}>
              {preferences(() => setMenuOpen(false))}
            </div>
          )}
          <div role="group" className={MORE_MENU_SECTION}>
            <UtilityItems
              onQr={onQr}
              install={install}
              close={() => setMenuOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function MobileActions({ onQr, install }: { onQr: () => void; install: InstallApi }) {
  const { dark, toggle } = useThemeToggle();
  const changeLocale = useChangeLocale();

  return (
    <div className={HDR_GROUP}>
      <FeaturesButton />
      <GlobalSearch />
      <NotificationBell />
      <MoreMenu onQr={onQr} install={install} preferences={(close) => (
        <>
          {LOCALES.filter((l) => l.id !== currentLocale()).map((l) => (
            <button
              key={l.id}
              type="button"
              role="menuitem"
              className={MORE_MENU_ITEM}
              onClick={() => {
                close();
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
            className={MORE_MENU_ITEM}
            onClick={() => {
              toggle();
              close();
            }}
          >
            {dark ? (
              <IconSun className="text-muted-foreground" />
            ) : (
              <IconMoon className="text-muted-foreground" />
            )}
            {dark ? t`Giao diện sáng` : t`Giao diện tối`}
          </button>
        </>
      )} />
    </div>
  );
}
