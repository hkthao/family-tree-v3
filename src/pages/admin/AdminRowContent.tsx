import type { ReactNode } from "react";

import { IconChevronRight } from "@/components/icons";

/** Khung bấm được của một hàng danh sách quản trị (nút hoặc link). */
export const ADMIN_ROW_CLASS = "flex w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-soft";

/**
 * Ruột một hàng danh sách quản trị: icon (hoặc ảnh) | nội dung | nhãn | mũi tên. Máy tính: nhãn nằm cùng hàng bên phải;
 * điện thoại: nhãn xuống dưới nội dung.
 */
export function AdminRowContent({ icon, media, aside, children }: {
  icon?: ReactNode;
  /** Ảnh đại diện thay cho icon. */
  media?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      {media ?? (
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center self-start rounded-full bg-primary/10 text-primary lg:self-center [&>svg]:size-5">
          {icon}
        </span>
      )}
      <span className="grid min-w-0 flex-1 grid-cols-1 gap-x-4 gap-y-1.5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <span className="block min-w-0">{children}</span>
        {aside && <span className="flex flex-wrap gap-1.5 lg:justify-end">{aside}</span>}
      </span>
      <IconChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </>
  );
}
