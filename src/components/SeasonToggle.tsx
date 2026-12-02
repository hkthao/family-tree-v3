import { msg, t } from "@lingui/core/macro";

import { lazyMessages } from "@/lib/i18n/lazy";
import { setSeasonMode, useSeasonMode, type SeasonMode } from "@/lib/season";

const OPTIONS = lazyMessages([
  {
    value: "auto",
    label: msg`Tự động`,
    description: msg`Bật giao diện Tết từ 20 tháng Chạp đến mùng 10 tháng Giêng.`,
  },
  { value: "off", label: msg`Tắt`, description: msg`Luôn dùng màu thường.` },
  {
    value: "tet",
    label: msg`Luôn bật (xem thử)`,
    description: msg`Dùng màu đỏ – vàng ngay cả ngoài dịp Tết.`,
  },
]) as unknown as { value: SeasonMode; label: string; description: string }[];

/** Chọn giao diện mùa Tết cho riêng thiết bị này. Áp dụng ngay, không có nút Lưu. */
export function SeasonToggle() {
  const mode = useSeasonMode();
  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 text-base font-medium">{t`Giao diện Tết`}</legend>
      <p className="mb-3 text-sm text-muted-foreground">
        {t`Chỉ áp dụng cho thiết bị này. Dòng họ nào đã tắt “Giao diện theo dịp” trong Cài đặt dòng họ thì luôn dùng giao diện thường.`}
      </p>
      <div className="space-y-2">
        {OPTIONS.map((opt) => (
          <label
            key={opt.value}
            className="flex cursor-pointer items-start gap-3"
          >
            <input
              type="radio"
              name="season"
              checked={mode === opt.value}
              onChange={() => setSeasonMode(opt.value)}
              className="mt-1.5 h-4 w-4 accent-primary"
            />
            <div>
              <p className="font-medium">{opt.label}</p>
              <p className="text-sm text-muted-foreground">{opt.description}</p>
            </div>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
