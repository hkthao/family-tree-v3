import type { ReactNode } from "react";
import { IconSun, IconCompass, IconStar, IconMoon, IconAlertTriangle } from "@/components/icons";
import { CheckRow } from "@/components/form/CheckRow";
import { useState } from "react";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";

export type AlmanacPrefKey = "hoangDao" | "truc" | "tu" | "tietKhi" | "kieng";

export type AlmanacPrefs = Record<AlmanacPrefKey, boolean>;

const DEFAULT_PREFS: AlmanacPrefs = {
  hoangDao: true,
  truc: true,
  tu: true,
  tietKhi: true,
  kieng: true,
};

export const ALMANAC_PREF_ITEMS: { key: AlmanacPrefKey; label: string }[] =
  lazyMessages([
    { key: "hoangDao", label: msg`Ngày & giờ hoàng đạo` },
    { key: "truc", label: msg`Trực & việc nên/kiêng` },
    { key: "tu", label: msg`Nhị thập bát tú (28 sao)` },
    { key: "tietKhi", label: msg`Tiết khí` },
    { key: "kieng", label: msg`Cảnh báo ngày kiêng` },
  ]) as unknown as { key: AlmanacPrefKey; label: string }[];

const ITEM_ICONS: Record<AlmanacPrefKey, ReactNode> = {
  hoangDao: <IconSun />,
  truc: <IconCompass />,
  tu: <IconStar />,
  tietKhi: <IconMoon />,
  kieng: <IconAlertTriangle />,
};

const STORAGE_KEY = "almanac-display-prefs";

/** Tuỳ chọn hiển thị các loại thông tin lịch — lưu localStorage, dùng chung
 *  cho thẻ Hôm nay và trang Xem ngày tốt. */
export function useAlmanacPrefs() {
  const [prefs, setPrefs] = useState<AlmanacPrefs>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      /* localStorage không dùng được → mặc định */
    }
    return DEFAULT_PREFS;
  });

  const toggle = (key: AlmanacPrefKey) =>
    setPrefs((p) => {
      const next = { ...p, [key]: !p[key] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* bỏ qua */
      }
      return next;
    });

  return { prefs, toggle };
}

/** Hàng nút bật/tắt (chip) — bật = tô đậm có ✓, tắt = viền mờ. */
export function AlmanacDisplayToggles({
  prefs,
  toggle,
  list = false,
}: {
  prefs: AlmanacPrefs;
  toggle: (key: AlmanacPrefKey) => void;
  /** Trong ngăn kéo Tuỳ chọn: mỗi loại một dòng có ô đánh dấu, full chiều ngang (kiểu chung của app). */
  list?: boolean;
}) {
  if (list)
    return (
      <div className="grid min-w-0 rounded-[14px] bg-card">
        {ALMANAC_PREF_ITEMS.map((it) => (
          <CheckRow key={it.key} icon={ITEM_ICONS[it.key]} label={it.label} checked={prefs[it.key]} onChange={() => toggle(it.key)} />
        ))}
      </div>
    );
  return (
    <div className="flex flex-wrap gap-2">
      {ALMANAC_PREF_ITEMS.map((it) => {
        const on = prefs[it.key];
        return (
          <button
            key={it.key}
            type="button"
            onClick={() => toggle(it.key)}
            aria-pressed={on}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:bg-hover"
            }`}
          >
            {on ? "✓ " : ""}
            {it.label}
          </button>
        );
      })}
    </div>
  );
}
