import type { ComponentType } from "react";
import { useLocation } from "react-router-dom";

import { ClanDescription } from "@/components/ClanDescription";
import { useLinkedClanItems } from "@/components/ClanLinkedText";
import { IconHome, IconUsers } from "@/components/icons";
import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";

import { t } from "@lingui/core/macro";

/**
 * Tiêu đề cho các trang của dòng họ không thuộc mục gộp (mục gộp do ClanHub lo). Trang tự vẽ tiêu đề riêng
 * (Danh bạ, Cây: cần gắn link hướng dẫn theo kiểu đang xem) thì không nằm trong bảng này.
 */
export function ClanPageTitle({ clanId, about }: { clanId: string; /** Lời giới thiệu dòng họ, hiện chung khối với tiêu đề Tổng quan. */ about?: string | null }) {
  const { pathname } = useLocation();
  const pages: Record<string, [ComponentType<{ className?: string }>, string, string]> = {
    "": [IconHome, t`Tổng quan`, t`Việc sắp tới và thao tác nhanh của dòng họ.`],
    members: [IconUsers, t`Thành viên`, t`Tài khoản được xem và sửa dòng họ này.`],
  };
  const key = pathname.replace(`/clans/${clanId}`, "").replace(/^\/|\/$/g, "");
  const page = pages[key];
  const links = useLinkedClanItems(clanId, key === "");
  if (!page) return null;
  const [Icon, title, description] = page;
  const intro = key === "" && (!!about || links.length > 0);
  return (
    <div className={`mb-2 space-y-2 ${intro ? "on-bg" : ""}`}>
      <PageHeader
        icon={<Icon className="h-7 w-7" />}
        title={title}
        description={description}
        helpLink={key === "members" ? <PageGuide page="members" /> : undefined}
      />
      {intro && <ClanDescription text={about ?? ""} links={links} />}
    </div>
  );
}
