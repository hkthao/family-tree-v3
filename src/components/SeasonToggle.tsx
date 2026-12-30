import { CheckRow } from "@/components/form/CheckRow";
import { t } from "@lingui/core/macro";

import { setThemeDeviceOff, useDeviceThemeOff } from "@/lib/themes/runtime";

/**
 * Lối thoát trợ năng: tắt chủ đề (màu + hình trang trí) chỉ trên thiết bị này. Không ảnh hưởng ai khác;
 * chủ đề do quản trị dòng họ đặt, người dùng không chọn chủ đề khác. Áp dụng ngay, không có nút Lưu.
 */
export function SeasonToggle() {
  const off = useDeviceThemeOff();
  return (
    <CheckRow
      label={t`Tắt chủ đề dòng họ`}
      note={t`Trên máy này: dùng màu thường, không trang trí Tết, Noel…`}
      checked={off}
      onChange={(e) => setThemeDeviceOff(e.target.checked)}
    />
  );
}
