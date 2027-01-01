import type { ReactNode } from "react";

import { t } from "@lingui/core/macro";

import { FilterableSelect, type FilterableOption } from "@/components/FilterableSelect";
import { cn } from "@/lib/utils";
import { IconUser } from "@/components/icons";

/**
 * Ô chọn người dùng chung cho các tab Quan hệ / Bậc thang / Xưng hô. `rightSlot`: các icon nằm trong ô (Tuỳ chọn, Xuất…),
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
  "aria-label": ariaLabel,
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
  "aria-label"?: string;
}) {
  return (
    <FilterableSelect
      id={id}
      aria-label={ariaLabel}
      icon={<IconUser />}
      value={value}
      onChange={(v) => { if (v || placeholder !== undefined) onChange(v); }}
      options={options}
      emptyLabel={emptyLabel ?? t`Chọn người để xem`}
      placeholder={placeholder}
      // Màn luôn phải có người đang xem thì không có nút × (bấm cũng không bỏ được).
      required={placeholder === undefined}
      displayDescription={displayDescription}
      filterPlaceholder={t`Gõ tên để tìm (không cần dấu)`}
      filterLabel={filterLabel ?? t`Tìm người`}
      // Cùng dáng với thanh tìm kiếm chung (SearchInput).
      className={cn("h-11 rounded-full border-0 bg-card text-base dark:bg-card", slots >= 2 ? (placeholder !== undefined && value ? "pr-[10.5rem]" : "pr-[6.25rem]") : slots === 1 && placeholder !== undefined && value ? "pr-[7.5rem]" : "pr-12", className)}
      rightSlot={rightSlot}
    />
  );
}
