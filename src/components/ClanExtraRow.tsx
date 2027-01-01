import type { ReactNode } from "react";

import { IconChevronRight } from "@/components/icons";

/** Nhóm mục phụ cuối trang Dòng họ: hàng có ô biểu tượng, chữ, mũi tên; đặt trong `DividedList inset="icon"`. */
export const CLAN_EXTRA_ROW = "flex min-h-[52px] w-full items-center px-4 py-1.5 text-left text-base hover:bg-hover";

export function ClanExtraLabel({ icon, children, description, trailing }: {
  icon: ReactNode;
  children: ReactNode;
  description?: string;
  trailing?: ReactNode;
}) {
  return (
    <>
      <span aria-hidden="true" className="mr-3 grid size-8 shrink-0 place-items-center rounded-[9px] bg-soft text-primary [&>svg]:size-[18px]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        {children}
        {description && <span className="block whitespace-normal text-[13px] text-muted-foreground">{description}</span>}
      </span>
      {trailing ?? <IconChevronRight className="size-5 shrink-0 text-muted-foreground" />}
    </>
  );
}
