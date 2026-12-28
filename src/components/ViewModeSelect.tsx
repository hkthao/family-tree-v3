import { FormSection } from "@/components/form/FormSection";
import { SelectRow } from "@/components/form/SelectRow";
import { useId } from "react";

import { IconGrid } from "@/components/icons";

import { t } from "@lingui/core/macro";

/**
 * "Cách xem" (Danh sách / Lưới / Lịch / Puzzle…) trong ngăn kéo Tuỳ chọn — MỘT ô chọn có nhãn, giống các bộ lọc khác
 * trong ngăn kéo. Không đặt nhóm nút cách xem ngoài trang hay nhóm nút trong ngăn kéo (xem docs/design-language.md).
 */
export function ViewModeSelect<T extends string>({
  value,
  onChange,
  options,
  label = t`Cách xem`,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label?: string;
}) {
  const id = useId();
  return (
    <FormSection>
      <SelectRow id={id} label={label} icon={<IconGrid />} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectRow>
    </FormSection>
  );
}
