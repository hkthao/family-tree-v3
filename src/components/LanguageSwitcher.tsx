import { MENU_ITEM, MENU_PANEL } from "@/components/headerStyles";
import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState } from "react";

import { IconCheck, IconGlobe } from "@/components/icons";
import { SelectRow } from "@/components/form/SelectRow";
import { LOCALES, currentLocale, isLocale } from "@/lib/i18n";
import { useChangeLocale } from "@/lib/i18n/useLocale";

/** Ô chọn ngôn ngữ cho trang Tài khoản: tên mỗi ngôn ngữ viết bằng chính ngôn ngữ đó. */
export function LanguageSelect() {
  const change = useChangeLocale();
  return (
    <SelectRow
      id="account-locale"
      label={t`Ngôn ngữ giao diện`}
      icon={<IconGlobe />}
      value={currentLocale()}
      onChange={(e) => isLocale(e.target.value) && void change(e.target.value)}
    >
      {LOCALES.map((l) => (
        <option key={l.id} value={l.id}>
          {l.label}
        </option>
      ))}
    </SelectRow>
  );
}

/**
 * Nút đổi ngôn ngữ cho thanh đầu / trang công khai: biểu tượng quả cầu + mã ngôn ngữ đang dùng,
 * bấm mở danh sách nhỏ. Dùng cho khách chưa đăng nhập (trang chia sẻ) lẫn người đã đăng nhập.
 */
export function LanguageButton({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const change = useChangeLocale();
  const current = currentLocale();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t`Ngôn ngữ giao diện`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t`Ngôn ngữ giao diện`}
        className="inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-full px-2.5 hover:bg-hover"
      >
        <IconGlobe className="h-5 w-5" />
        <span className="text-xs font-semibold uppercase lg:hidden">{current}</span>
      </button>
      {open && (
        <div
          role="menu"
          className={MENU_PANEL}
        >
          {LOCALES.map((l) => (
            <button
              key={l.id}
              type="button"
              role="menuitemradio"
              aria-checked={l.id === current}
              onClick={() => {
                setOpen(false);
                if (l.id !== current) void change(l.id);
              }}
              className={MENU_ITEM}
            >
              <span className="flex-1">{l.label}</span>
              {l.id === current && (
                <IconCheck className="h-4 w-4 text-primary" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
