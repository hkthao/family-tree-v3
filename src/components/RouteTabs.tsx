import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import {
  TabFrame,
  UnderlineTabs,
} from "@/components/ui/underline-tabs";

/**
 * Tab cho các trang rời nhau nhưng thuộc MỘT mục menu (Thông báo ↔ Có gì mới, Chính sách ↔ Điều khoản):
 * mỗi tab là một địa chỉ, tab đang chọn theo địa chỉ hiện tại; nội dung của trang nằm trong cùng khung với
 * hàng tab (TabFrame). `hidden` thì chỉ vẽ nội dung, không khung (vd khách chưa đăng nhập).
 */
export interface RouteTab {
  to: string;
  label: string;
}

export function RouteTabs({
  tabs,
  ariaLabel,
  hidden,
  children,
  contentClassName,
}: {
  tabs: RouteTab[];
  ariaLabel: string;
  hidden?: boolean;
  children: ReactNode;
  contentClassName?: string;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (hidden) return <>{children}</>;
  const active = tabs.find((x) => pathname === x.to) ?? tabs[0];
  return (
    <TabFrame
      contentClassName={contentClassName}
      bar={
        <UnderlineTabs
          ariaLabel={ariaLabel}
          tabs={tabs.map(({ to, label }) => ({ id: to, label }))}
          value={active.to}
          onChange={(to) => navigate(to)}
        />
      }
    >
      {children}
    </TabFrame>
  );
}
