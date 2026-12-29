import { t } from "@lingui/core/macro";
import { type ReactNode } from "react";

import { type FilterableOption } from "@/components/FilterableSelect";
import { RichSelect } from "@/components/ui/rich-select";
import { FormSection } from "@/components/form/FormSection";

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
  return (
    <FormSection>
      <RichSelect
        variant="row"
        searchable
        label={label}
        ariaLabel={label}
        value={value ?? ""}
        options={options}
        onChange={onChange}
        disabled={disabled}
        placeholder={t`Chọn một mục…`}
        searchPlaceholder={t`Lọc danh sách`}
        icon={icon}
      />
    </FormSection>
  );
}
