import { useEffect, useState } from "react";

import { IconCheck } from "@/components/icons";
import {
  BACKGROUNDS,
  DIM_MAX,
  DIM_MIN,
  backgroundUrl,
  setBackground,
  useBackground,
} from "@/lib/background";
import { cn } from "@/lib/utils";
import { getTheme, subscribeTheme, type Theme } from "@/lib/theme";

import { msg, t } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";

const BG_LABEL: Record<string, string> = lazyMessages({
  "nui-suong": msg`Núi sương`,
  "son-thuy": msg`Sơn thuỷ`,
  "tung-nui": msg`Tùng và núi`,
  truc: msg`Trúc`,
  sen: msg`Sen`,
  mai: msg`Mai dưới trăng`,
  "tet-hoa-dao": msg`Hoa đào`,
  "tet-hoa-mai": msg`Hoa mai`,
  "tet-cau-doi": msg`Câu đối`,
  "tet-mam-ngu-qua": msg`Mâm ngũ quả`,
  "tet-banh-chung": msg`Bánh chưng`,
  "tet-sum-hop": msg`Mâm cơm sum họp`,
}) as Record<string, string>;
function isDark(t: Theme): boolean {
  return (
    t === "dark" ||
    (t === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

/** Chọn hình nền thuỷ mặc + độ phủ. Áp dụng ngay, lưu theo thiết bị (không có nút Lưu). */
export function BackgroundPicker() {
  const { id, dim, seasonal } = useBackground();
  const [theme, setLocalTheme] = useState<Theme>(() => getTheme());
  useEffect(() => subscribeTheme(setLocalTheme), []);
  const dark = isDark(theme);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setBackground({ id: null })}
          aria-pressed={id === null}
          className={cn(
            "flex aspect-video items-center justify-center rounded-lg border-2 bg-muted text-sm text-muted-foreground",
            id === null
              ? "border-primary text-foreground"
              : "border-border hover:border-primary/50",
          )}
        >
          {id === null && <IconCheck className="mr-1 h-4 w-4" />}Không dùng
        </button>
        {BACKGROUNDS.filter((b) => !b.id.startsWith("tet-")).map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setBackground({ id: b.id })}
            aria-pressed={id === b.id}
            title={BG_LABEL[b.id]}
            className={cn(
              "relative aspect-video overflow-hidden rounded-lg border-2",
              id === b.id
                ? "border-primary"
                : "border-border hover:border-primary/50",
            )}
          >
            <img
              src={backgroundUrl(b.id, dark, true)}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-background/80 px-2 py-1 text-left text-xs font-medium text-foreground">
              {id === b.id && (
                <IconCheck className="h-3.5 w-3.5 text-primary" />
              )}
              {BG_LABEL[b.id]}
            </span>
          </button>
        ))}
      </div>
      <div className="space-y-2">
        <div className="text-sm font-medium">{t`Hình Tết`}</div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {BACKGROUNDS.filter((b) => b.id.startsWith("tet-")).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBackground({ id: b.id })}
              aria-pressed={id === b.id}
              title={BG_LABEL[b.id]}
              className={cn(
                "relative aspect-video overflow-hidden rounded-lg border-2",
                id === b.id
                  ? "border-primary"
                  : "border-border hover:border-primary/50",
              )}
            >
              <img
                src={backgroundUrl(b.id, dark, true)}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-background/80 px-2 py-1 text-left text-xs font-medium text-foreground">
                {id === b.id && (
                  <IconCheck className="h-3.5 w-3.5 text-primary" />
                )}
                {BG_LABEL[b.id]}
              </span>
            </button>
          ))}
        </div>
      </div>
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={seasonal}
          onChange={(e) => setBackground({ seasonal: e.target.checked })}
          className="mt-1 h-5 w-5 shrink-0 accent-primary"
        />
        <span>
          <span className="block font-medium">{t`Tự bật hình nền theo dịp`}</span>
          <span className="block text-sm text-muted-foreground">
            {t`Trong mùa Tết (20 tháng Chạp đến mùng 10 tháng Giêng) tự dùng hình hoa đào; hết mùa tự về như cũ. Hình bạn đã chọn ở trên luôn được ưu tiên.`}
          </span>
        </span>
      </label>
      <label className="block space-y-1.5">
        <span className="flex items-center justify-between text-sm font-medium">
          {t`Độ mờ lớp phủ`}
          <span className="text-muted-foreground">
            {Math.round(dim * 100)}%
          </span>
        </span>
        <input
          type="range"
          min={DIM_MIN * 100}
          max={DIM_MAX * 100}
          step={1}
          value={Math.round(dim * 100)}
          disabled={id === null}
          onChange={(e) => setBackground({ dim: Number(e.target.value) / 100 })}
          className="w-full accent-primary disabled:opacity-50"
        />
        <span className="block text-xs text-muted-foreground">
          {t`Cao hơn → tranh mờ hơn, chữ dễ đọc hơn. Chỉ áp dụng trong app, không áp dụng cho trang chia sẻ công khai.`}
        </span>
      </label>
    </div>
  );
}
