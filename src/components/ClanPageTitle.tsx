import type { ComponentType } from "react";
import { useLocation } from "react-router-dom";

import { IconHome, IconUsers } from "@/components/icons";
import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";

import { t } from "@lingui/core/macro";

/**
 * Tiêu đề cho các trang của dòng họ không thuộc mục gộp (mục gộp do ClanHub lo). Trang tự vẽ tiêu đề riêng
 * (Danh bạ, Cây: cần gắn link hướng dẫn theo kiểu đang xem) thì không nằm trong bảng này.
 */
export function ClanPageTitle({ clanId }: { clanId: string }) {
  const { pathname } = useLocation();
  const pages: Record<string, [ComponentType<{ className?: string }>, string, string]> = {
    "": [IconHome, t`Tổng quan`, t`Việc sắp tới và thao tác nhanh của dòng họ.`],
    members: [IconUsers, t`Thành viên`, t`Tài khoản được xem và sửa dòng họ này.`],
  };
  const key = pathname.replace(`/clans/${clanId}`, "").replace(/^\/|\/$/g, "");
  const page = pages[key];
  if (!page) return null;
  const [Icon, title, description] = page;
  return (
    <div className="mb-3">
      <PageHeader
        icon={<Icon className="h-7 w-7" />}
        title={title}
        description={description}
        helpLink={key === "members" ? <PageGuide page="members" /> : undefined}
      />
    </div>
  );
}
