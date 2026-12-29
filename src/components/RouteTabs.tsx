import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { IconBell, IconScroll, IconShield, IconSparkles } from "@/components/icons";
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

/** Icon của từng tab theo địa chỉ (danh sách tab nằm ở file .ts dùng chung với hướng dẫn trang). */
const TAB_ICONS: Record<string, ReactNode> = {
  "/announcements": <IconBell />,
  "/changelog": <IconSparkles />,
  "/chinh-sach-rieng-tu": <IconShield />,
  "/dieu-khoan-su-dung": <IconScroll />,
};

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
          tabs={tabs.map(({ to, label }) => ({ id: to, label, icon: TAB_ICONS[to] }))}
          value={active.to}
          onChange={(to) => navigate(to)}
        />
      }
    >
      {children}
    </TabFrame>
  );
}
