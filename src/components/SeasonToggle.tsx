import { CheckControl } from "@/components/ui/check-control";
import { t } from "@lingui/core/macro";

import { setThemeDeviceOff, useDeviceThemeOff } from "@/lib/themes/runtime";

/**
 * Lối thoát trợ năng: tắt chủ đề (màu + hình trang trí) chỉ trên thiết bị này. Không ảnh hưởng ai khác;
 * chủ đề do quản trị dòng họ đặt, người dùng không chọn chủ đề khác. Áp dụng ngay, không có nút Lưu.
 */
export function SeasonToggle() {
  const off = useDeviceThemeOff();
  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 text-base font-medium">{t`Chủ đề của dòng họ`}</legend>
      <p className="mb-3 text-sm text-muted-foreground">
        {t`Chủ đề (Tết, Noel…) do quản trị dòng họ đặt cho cả họ và trang chia sẻ. Ở đây chỉ có thể tắt trên thiết bị này.`}
      </p>
      <label className="flex cursor-pointer items-start gap-3">
        <CheckControl
          type="checkbox"
          checked={off}
          onChange={(e) => setThemeDeviceOff(e.target.checked)}
          className="mt-0.5"
        />
        <div>
          <p className="font-medium">{t`Tắt chủ đề trên thiết bị này`}</p>
          <p className="text-sm text-muted-foreground">
            {t`Luôn dùng màu thường, không trang trí (hợp cho người nhạy với hình động hay màu rực).`}
          </p>
        </div>
      </label>
    </fieldset>
  );
}
