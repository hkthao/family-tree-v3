import type { ReactNode } from "react";
import { CardIcon } from "@/components/CardIcon";

/**
 * Tiêu đề section dùng chung — đồng nhất kiểu chữ + icon (tông accent)
 * cho mọi khối trên Dashboard và các trang khác. Có chỗ cho action
 * bên phải (vd link "Xem tất cả →").
 */
export function SectionHeading({
  icon,
  title,
  action,
}: {
  icon: ReactNode;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="text-lg font-semibold inline-flex items-center gap-2">
        <CardIcon>{icon}</CardIcon>
        {title}
      </h3>
      {action}
    </div>
  );
}
