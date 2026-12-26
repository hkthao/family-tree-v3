import { useId } from "react";

import { CheckControl } from "@/components/ui/check-control";
import { t } from "@lingui/core/macro";

/**
 * Chọn giới tính — MỘT kiểu duy nhất cho mọi form (thêm/sửa người, thêm nhanh vợ/chồng/con…): nhãn và hai nút tròn
 * Nam / Nữ trên cùng một hàng. Người lớn tuổi quen nút tròn hơn nút dạng tab; cùng một control thì cùng một dáng
 * (xem docs/design-language.md). Mỗi nhóm có `name` riêng nên nhiều form trên một trang không đè lên nhau.
 */
export function GenderRadioGroup({
  value,
  onChange,
  className,
  showLabel = true,
}: {
  value: "M" | "F";
  onChange: (g: "M" | "F") => void;
  className?: string;
  /** false = không hiện chữ "Giới tính" (dòng nhập nhiều người, chỗ hẹp); nhãn vẫn có cho trình đọc màn hình. */
  showLabel?: boolean;
}) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={`${id}-legend`}
      className={`flex flex-wrap items-center gap-x-6 gap-y-1 ${className ?? ""}`}
    >
      <span id={`${id}-legend`} className={showLabel ? "text-base font-medium" : "sr-only"}>
        {t`Giới tính`}
      </span>
      {(
        [
          ["M", t`Nam`],
          ["F", t`Nữ`],
        ] as const
      ).map(([g, label]) => (
        <label key={g} className="flex min-h-10 cursor-pointer items-center gap-2.5">
          <CheckControl
            type="radio"
            name={`${id}-gender`}
            value={g}
            checked={value === g}
            onChange={() => onChange(g)}
          />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
}
