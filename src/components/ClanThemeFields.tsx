import { CheckControl } from "@/components/ui/check-control";
import { IconCheck } from "@/components/icons";
import { cn } from "@/lib/utils";
import { hslToHex } from "@/lib/themes/color";
import { themeBackgrounds, usePublishedThemes } from "@/lib/themes/runtime";
import type { Theme, ThemeMode } from "@/lib/themes/types";

import { t } from "@lingui/core/macro";

export interface ClanThemeValue {
  mode: ThemeMode;
  themeId: string | null;
  background: string | null;
}

const swatches = (theme: Theme) =>
  [
    theme.tokens.light?.primary,
    theme.tokens.light?.accent,
    theme.tokens.light?.gold,
    theme.tokens.light?.background,
  ]
    .map((v) => (v ? hslToHex(v) : null))
    .filter((c): c is string => !!c);

/**
 * Chọn chủ đề của dòng họ (Cài đặt › Chủ đề): Tự động theo lịch / chọn một chủ đề cố định (có "Mặc định" = giao diện gốc),
 * và (nếu chủ đề có) hình nền. Áp dụng cho cả app của họ và trang chia sẻ; sáng/tối vẫn do từng người chọn.
 */
export function ClanThemeFields({
  value,
  onChange,
}: {
  value: ClanThemeValue;
  onChange: (next: ClanThemeValue) => void;
}) {
  const { themes, assets } = usePublishedThemes();
  // Hai cách: Tự động theo lịch, hoặc chọn MỘT chủ đề cố định trong thư viện — trong đó có "Mặc định" (giao diện gốc của app).
  const picking = value.mode !== "auto";
  const options: ["auto" | "pick", string, string][] = [
    [
      "auto",
      t`Tự động theo dịp`,
      t`Mỗi chủ đề tự bật trong khoảng ngày quản trị hệ thống đặt; hết dịp tự về giao diện Mặc định.`,
    ],
    [
      "pick",
      t`Chọn một chủ đề`,
      t`Cả họ và khách xem trang chia sẻ thấy chủ đề đã chọn ngay, không đợi tới dịp. Chọn "Mặc định" để luôn dùng giao diện gốc, kể cả trong dịp lễ.`,
    ],
  ];
  const chosen = themes.find((th) => th.id === value.themeId) ?? null;
  const bgs =
    chosen && value.mode === "fixed" ? themeBackgrounds(chosen, assets) : [];
  const defaultOn = value.mode === "off";

  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">{t`Chủ đề của dòng họ`}</legend>
      <p className="text-sm text-muted-foreground">
        {t`Áp dụng cho cả app của họ và trang chia sẻ: mọi người trong họ và khách xem đều thấy cùng một chủ đề. Chế độ sáng/tối vẫn do từng người chọn.`}
      </p>
      <div className="space-y-2" role="radiogroup">
        {options.map(([v, title, desc]) => (
          <label key={v} className="flex cursor-pointer items-start gap-3">
            <CheckControl
              type="radio"
              name="clan-theme-mode"
              checked={(v === "pick") === picking}
              onChange={() =>
                onChange(
                  v === "auto"
                    ? { mode: "auto", themeId: null, background: null }
                    : { mode: "off", themeId: null, background: null },
                )
              }
              className="mt-0.5"
            />
            <span>
              <span className="block font-medium">{title}</span>
              <span className="block text-sm text-muted-foreground">
                {desc}
              </span>
            </span>
          </label>
        ))}
      </div>

      {picking && (
        <div
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          role="radiogroup"
          aria-label={t`Chủ đề`}
        >
          <button
            type="button"
            role="radio"
            aria-checked={defaultOn}
            onClick={() =>
              onChange({ mode: "off", themeId: null, background: null })
            }
            className={cn(
              "flex items-center gap-3 rounded-lg border-2 p-3 text-left",
              defaultOn
                ? "border-primary"
                : "border-border hover:border-primary/50",
            )}
          >
            <span className="flex shrink-0 pl-1.5" aria-hidden="true">
              {["#F5F1E8", "#8B1E1E", "#B58A2A"].map((c) => (
                <span
                  key={c}
                  className="-ml-1.5 h-[22px] w-[22px] rounded-full border-2 border-card"
                  style={{ background: c }}
                />
              ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{t`Mặc định`}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {t`Giao diện gốc của app`}
              </span>
            </span>
            {defaultOn && <IconCheck className="h-4 w-4 text-primary" />}
          </button>
          {themes.map((th) => {
            const on = th.id === value.themeId;
            return (
              <button
                key={th.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() =>
                  onChange({ mode: "fixed", themeId: th.id, background: null })
                }
                className={cn(
                  "flex items-center gap-3 rounded-lg border-2 p-3 text-left",
                  on
                    ? "border-primary"
                    : "border-border hover:border-primary/50",
                )}
              >
                <span className="flex shrink-0 pl-1.5" aria-hidden="true">
                  {swatches(th).map((c, i) => (
                    <span
                      key={i}
                      className="-ml-1.5 h-[22px] w-[22px] rounded-full border-2 border-card"
                      style={{ background: c }}
                    />
                  ))}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">
                  {th.name}
                </span>
                {on && <IconCheck className="h-4 w-4 text-primary" />}
              </button>
            );
          })}
        </div>
      )}

      {bgs.length > 0 && (
        <div className="space-y-2">
          <p className="font-medium">{t`Hình nền`}</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            <button
              type="button"
              aria-pressed={!value.background}
              onClick={() => onChange({ ...value, background: null })}
              className={cn(
                "flex aspect-video items-center justify-center rounded-lg border-2 bg-muted px-1 text-center text-xs text-muted-foreground",
                !value.background
                  ? "border-primary text-foreground"
                  : "border-border hover:border-primary/50",
              )}
            >
              {t`Theo chủ đề`}
            </button>
            <button
              type="button"
              aria-pressed={value.background === "none"}
              onClick={() => onChange({ ...value, background: "none" })}
              className={cn(
                "flex aspect-video items-center justify-center rounded-lg border-2 bg-muted px-1 text-center text-xs text-muted-foreground",
                value.background === "none"
                  ? "border-primary text-foreground"
                  : "border-border hover:border-primary/50",
              )}
            >
              {t`Không hình`}
            </button>
            {bgs.map((b) => (
              <button
                key={b.key}
                type="button"
                aria-pressed={value.background === b.key}
                onClick={() => onChange({ ...value, background: b.key })}
                className={cn(
                  "aspect-video overflow-hidden rounded-lg border-2 bg-cover bg-center",
                  value.background === b.key
                    ? "border-primary"
                    : "border-border hover:border-primary/50",
                )}
                style={{ backgroundImage: `url(${b.url(false, false)})` }}
                aria-label={b.key}
              />
            ))}
          </div>
        </div>
      )}
    </fieldset>
  );
}
