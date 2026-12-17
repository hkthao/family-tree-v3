import type { ReactNode } from "react";

import { t } from "@lingui/core/macro";

import { FilterableSelect } from "@/components/FilterableSelect";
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
}: {
  id: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (id: string) => void;
  rightSlot?: ReactNode;
  slots?: number;
}) {
  return (
    <FilterableSelect
      id={id}
      icon={<IconUser />}
      value={value}
      onChange={(v) => v && onChange(v)}
      options={options}
      emptyLabel={t`Chọn người để xem`}
      filterPlaceholder={t`Gõ tên để tìm (không cần dấu)`}
      filterLabel={t`Tìm người`}
      className={`h-10 text-sm ${slots >= 2 ? "pr-[6.25rem]" : "pr-12"}`}
      rightSlot={rightSlot}
    />
  );
}
