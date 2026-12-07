import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { setSeasonMode } from "@/lib/season";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

export type SeasonThemeValue = "auto" | "off" | "tet";

/**
 * Chọn "Giao diện theo dịp" (hiện có: Tết) của dòng họ — một mục trong card "Cách hiển thị" ở Cài đặt (lưu cùng nút Lưu thay đổi).
 * Tắt (season_theme = "off") thì mọi nơi dùng giao diện mặc định; lịch dịp lễ vẫn dùng bình thường.
 */
export function SeasonThemeFields({
  value,
  onChange,
}: {
  value: SeasonThemeValue;
  onChange: (next: SeasonThemeValue) => void;
}) {
  const toast = useToast();
  const on = value !== "off";
  const options = [
    [
      "auto",
      t`Tự động theo dịp`,
      t`Tự bật từ 20 tháng Chạp đến mùng 10 tháng Giêng, hết dịp tự về giao diện thường.`,
    ],
    [
      "tet",
      t`Luôn bật`,
      t`Cả họ và khách xem trang chia sẻ thấy giao diện Tết ngay, không đợi tới dịp (để xem trước hoặc chạy sớm).`,
    ],
    [
      "off",
      t`Tắt`,
      t`Luôn dùng giao diện mặc định, kể cả trong dịp Tết. Lịch dịp lễ vẫn dùng bình thường.`,
    ],
  ] as const;

  return (
    <fieldset className="space-y-3 border-t pt-4">
      <legend className="sr-only">{t`Giao diện theo dịp của dòng họ`}</legend>
      <div>
        <p className="font-medium">{t`Giao diện theo dịp`}</p>
        <p className="text-sm text-muted-foreground">
          {t`Áp dụng cho mọi người trong họ và khách xem trang chia sẻ. Mỗi người còn tự chọn riêng cho thiết bị của mình ở Tài khoản.`}
        </p>
      </div>
      <div className="space-y-2" role="radiogroup">
        {options.map(([v, title, desc]) => (
          <label key={v} className="flex cursor-pointer items-start gap-3">
            <input
              type="radio"
              name="clan-season"
              checked={value === v}
              onChange={() => onChange(v)}
              className="mt-1.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span>
              <span className="block font-medium">{title}</span>
              <span className="block text-sm text-muted-foreground">{desc}</span>
            </span>
          </label>
        ))}
      </div>
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-4 gap-y-2",
          !on && "opacity-40",
        )}
      >
        <div className="flex shrink-0 pl-1.5" aria-hidden="true">
          {["#A31F26", "#C8962E", "#E7C873"].map((c) => (
            <span
              key={c}
              className="-ml-1.5 h-[22px] w-[22px] rounded-full border-2 border-card"
              style={{ background: c }}
            />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{t`Tết Nguyên Đán`}</div>
          <div className="text-sm text-muted-foreground">
            {t`Từ 20/12 đến 10/01 (âm lịch), tự tính theo lịch âm mỗi năm.`}
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full px-3 text-sm sm:w-auto"
          onClick={() => {
            if (!on) {
              toast.info(t`Giao diện theo dịp của dòng họ đang tắt`, {
                description: t`Chọn "Tự động" hoặc "Luôn bật" rồi bấm Xem thử.`,
              });
              return;
            }
            setSeasonMode("tet");
            toast.success(t`Đang xem thử giao diện Tết trên thiết bị này`, {
              description: t`Đổi lại ở Tài khoản › Giao diện Tết.`,
            });
          }}
        >
          {t`Xem thử trên thiết bị này`}
        </Button>
      </div>
    </fieldset>
  );
}
