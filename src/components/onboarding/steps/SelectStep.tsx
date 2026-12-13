import { t } from "@lingui/core/macro";
import { useId, type ReactNode } from "react";

import {
  FilterableSelect,
  type FilterableOption,
} from "@/components/FilterableSelect";
import { Label } from "@/components/ui/label";

export function SelectStep({
  label,
  options,
  value,
  onChange,
  disabled,
  icon,
}: {
  label: string;
  options: FilterableOption[];
  value?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <FilterableSelect
        id={id}
        value={value ?? ""}
        options={options}
        onChange={onChange}
        disabled={disabled}
        emptyLabel={t`Chọn một mục…`}
        filterLabel={t`Lọc danh sách`}
        aria-label={label}
        icon={icon}
        withinDialog
        required
      />
    </div>
  );
}
