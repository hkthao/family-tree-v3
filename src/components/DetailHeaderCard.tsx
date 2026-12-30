import type { ReactNode } from "react";

/** Card đầu ngăn chi tiết (bản vẽ OTheDau): loại, tên, ngày cập nhật và hàng hành động nằm chung một khung. */
export function DetailHeaderCard({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 overflow-hidden rounded-2xl border border-t-4 border-t-primary bg-card text-center">
      <div className="px-3 py-3 [&_*]:mx-auto [&_header]:mb-0 [&_header]:border-0 [&_header]:pb-0 [&_header_p]:justify-center [&_header_p_*]:mx-0">{children}</div>
      {actions && <div className="flex divide-x border-t [&>*]:min-h-11 [&>*]:flex-1 [&>*]:whitespace-nowrap [&>*]:rounded-none [&>*]:border-0">{actions}</div>}
    </div>
  );
}
