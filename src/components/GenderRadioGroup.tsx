import { useId } from "react";

import "@/components/form/form.css";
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
    <div role="radiogroup" aria-labelledby={`${id}-legend`} className={`segmented-radio ${className ?? ""}`}>
      <span id={`${id}-legend`} className="sr-only">
        {t`Giới tính`}
      </span>
      {(
        [
          ["M", t`Nam`],
          ["F", t`Nữ`],
        ] as const
      ).map(([g, label]) => (
        <label key={g}>
          <input
            type="radio"
            className="sr-only"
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
