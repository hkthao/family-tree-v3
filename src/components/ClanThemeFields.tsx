import { useId } from "react";

import { ChoiceRow } from "@/components/form/ChoiceRow";
import { FilterableSelect } from "@/components/FilterableSelect";
import { FormSection } from "@/components/form/FormSection";
import { IconImage } from "@/components/icons";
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
  const modeId = useId();
  // Hai cách: Tự động theo lịch, hoặc chọn MỘT chủ đề cố định trong thư viện — trong đó có "Mặc định" (giao diện gốc của app).
  const picking = value.mode !== "auto";
  const chosen = themes.find((th) => th.id === value.themeId) ?? null;
  const bgs =
    chosen && value.mode === "fixed" ? themeBackgrounds(chosen, assets) : [];
  const defaultOn = value.mode === "off";

  const dots = (colors: string[]) => () => (
    <span aria-hidden="true" className="flex shrink-0 pl-1.5">
      {colors.map((c, i) => <span key={i} className="-ml-1.5 size-[18px] rounded-full border-2 border-card" style={{ background: c }} />)}
    </span>
  );
  const NONE = "default";

  return (
    <FormSection footer={t`Áp dụng cho cả app của họ và trang chia sẻ: mọi người trong họ và khách xem đều thấy cùng một chủ đề. Chế độ sáng/tối vẫn do từng người chọn.`}>
      <div role="radiogroup" aria-label={t`Cách áp dụng chủ đề`}>
        {(
          [
            ["auto", t`Tự động theo dịp`, t`Mỗi chủ đề tự bật trong khoảng ngày quản trị hệ thống đặt; hết dịp tự về giao diện Mặc định.`],
            ["pick", t`Chọn một chủ đề`, t`Cả họ và khách xem trang chia sẻ thấy chủ đề đã chọn ngay, không đợi tới dịp. Chọn "Mặc định" để luôn dùng giao diện gốc, kể cả trong dịp lễ.`],
          ] as const
        ).map(([v, title, desc]) => (
          <ChoiceRow
            key={v}
            type="radio"
            name={modeId}
            value={v}
            checked={(v === "pick") === picking}
            onChange={() => onChange({ mode: v === "auto" ? "auto" : "off", themeId: null, background: null })}
            label={title}
            note={desc}
          />
        ))}
      </div>

      {picking && (
        <FilterableSelect
          id={`${modeId}-theme`} variant="row" required icon={<IconImage />}
          label={t`Chủ đề`} filterLabel={t`Chủ đề`} emptyLabel={t`Chọn chủ đề`}
          value={defaultOn ? NONE : value.themeId ?? ""}
          onChange={(v) => { if (v) onChange(v === NONE ? { mode: "off", themeId: null, background: null } : { mode: "fixed", themeId: v, background: null }); }}
          options={[
            { value: NONE, label: t`Mặc định`, description: t`Giao diện gốc của app`, leading: dots(["#F5F1E8", "#8B1E1E", "#B58A2A"]) },
            ...themes.map((th) => ({ value: th.id, label: th.name, leading: dots(swatches(th)) })),
          ]}
        />
      )}

      {bgs.length > 0 && (
        <div className="segment-row">
          <span aria-hidden="true" className="segment-row-icon"><IconImage /></span>
          <p className="segment-row-label">{t`Hình nền`}</p>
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
    </FormSection>
  );
}
