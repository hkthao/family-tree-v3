import type { ReactNode } from "react";

import { t } from "@lingui/core/macro";

import { FilterableSelect, type FilterableOption } from "@/components/FilterableSelect";
import { cn } from "@/lib/utils";
import { IconUser } from "@/components/icons";

/**
 * Ô chọn người dùng chung cho các tab Quan hệ / Bậc thang. `rightSlot`: các icon nằm trong ô (Tuỳ chọn, Xuất…),
 * theo docs/design-language.md. Ô tự chừa chỗ bên phải theo số icon (`slots`).
 */
export function PersonSelect({
  id,
  value,
  options,
  onChange,
  rightSlot,
  slots = 1,
  emptyLabel,
  filterLabel,
  className,
  placeholder,
  displayDescription,
}: {
  id: string;
  value: string;
  options: FilterableOption[];
  onChange: (id: string) => void;
  rightSlot?: ReactNode;
  slots?: number;
  /** Dòng đầu (giá trị rỗng); mặc định "Chọn người để xem". */
  emptyLabel?: string;
  filterLabel?: string;
  className?: string;
  placeholder?: string;
  displayDescription?: boolean;
}) {
  return (
    <FilterableSelect
      id={id}
      icon={<IconUser />}
      value={value}
      onChange={(v) => { if (v || placeholder !== undefined) onChange(v); }}
      options={options}
      emptyLabel={emptyLabel ?? t`Chọn người để xem`}
      placeholder={placeholder}
      displayDescription={displayDescription}
      filterPlaceholder={t`Gõ tên để tìm (không cần dấu)`}
      filterLabel={filterLabel ?? t`Tìm người`}
      className={cn("h-11 rounded-full bg-card text-base sm:h-[38px] sm:text-sm", slots >= 2 ? "pr-[6.25rem]" : "pr-12", className)}
      rightSlot={rightSlot}
    />
  );
}
