import type { ReactNode } from "react";

import { IconChevronRight } from "@/components/icons";

/** Nhóm mục phụ cuối trang Dòng họ: hàng có ô biểu tượng, chữ, mũi tên; đặt trong `DividedList inset="icon"`. */
export const CLAN_EXTRA_ROW = "flex min-h-[52px] w-full items-center px-4 text-left text-base hover:bg-soft";

export function ClanExtraLabel({ icon, children, trailing }: { icon: ReactNode; children: ReactNode; trailing?: ReactNode }) {
  return (
    <>
      <span aria-hidden="true" className="mr-3 grid size-8 shrink-0 place-items-center rounded-[9px] bg-soft text-primary [&>svg]:size-[18px]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
      {trailing ?? <IconChevronRight className="size-5 shrink-0 text-muted-foreground" />}
    </>
  );
}
