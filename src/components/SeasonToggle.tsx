import { CheckRow } from "@/components/form/CheckRow";
import { FormSection } from "@/components/form/FormSection";
import { t } from "@lingui/core/macro";

import { setThemeDeviceOff, useDeviceThemeOff } from "@/lib/themes/runtime";

/**
 * Lối thoát trợ năng: tắt chủ đề (màu + hình trang trí) chỉ trên thiết bị này. Không ảnh hưởng ai khác;
 * chủ đề do quản trị dòng họ đặt, người dùng không chọn chủ đề khác. Áp dụng ngay, không có nút Lưu.
 */
export function SeasonToggle() {
  const off = useDeviceThemeOff();
  return (
    <FormSection
      title={t`Chủ đề của dòng họ`}
      footer={t`Chủ đề (Tết, Noel…) do quản trị dòng họ đặt cho cả họ và trang chia sẻ. Ở đây chỉ có thể tắt trên thiết bị này.`}
    >
      <CheckRow
        label={t`Tắt chủ đề trên thiết bị này`}
        note={t`Luôn dùng màu thường, không trang trí (hợp cho người nhạy với hình động hay màu rực).`}
        checked={off}
        onChange={(e) => setThemeDeviceOff(e.target.checked)}
      />
    </FormSection>
  );
}
