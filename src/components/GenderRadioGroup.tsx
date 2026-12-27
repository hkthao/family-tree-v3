import { useId } from "react";

import { SegmentedRadio } from "@/components/form/SegmentedRadio";
import { t } from "@lingui/core/macro";

/**
 * Chọn giới tính — MỘT kiểu duy nhất cho mọi form: thanh hai đoạn Nam / Nữ (bản vẽ OChonDoan). Bên trong vẫn là
 * radio nên bàn phím và trình đọc màn hình dùng như cũ. Mỗi nhóm có `name` riêng nên nhiều form không đè nhau.
 */
export function GenderRadioGroup({
  value,
  onChange,
  className,
}: {
  value: "M" | "F";
  onChange: (g: "M" | "F") => void;
  className?: string;
}) {
  const id = useId();
  return (
    <SegmentedRadio
      name={`${id}-gender`}
      label={t`Giới tính`}
      value={value}
      options={[
        ["M", t`Nam`],
        ["F", t`Nữ`],
      ]}
      onChange={onChange}
      className={className}
    />
  );
}
