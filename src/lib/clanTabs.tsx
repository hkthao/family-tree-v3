import { IconCalendar, IconGrid, IconHome, IconTree, IconUsers } from "@/components/icons";
import { clanAccess } from "@/lib/clanHubs";
import type { ClanDetail } from "@/lib/queries/clan-detail";

import { t } from "@lingui/core/macro";

/** Các tab của thanh dưới trong một dòng họ — CÙNG THỨ TỰ với nhóm lõi trong menu trái (lib/navModel.tsx). */
export function clanTabs(clan: ClanDetail) {
  const { canTree, canEvents } = clanAccess(clan);
  return [
    {
      to: `/clans/${clan.id}`,
      label: t`Tổng quan`,
      icon: <IconHome className="h-5 w-5" />,
      end: true,
    },
    ...(canTree ? [
      {
        to: `/clans/${clan.id}/tree`,
        label: t`Cây`,
        icon: <IconTree className="h-5 w-5" />,
      },
      {
        to: `/clans/${clan.id}/people`,
        label: t`Danh bạ`,
        icon: <IconUsers className="h-5 w-5" />,
      },
    ] : []),
    ...(canEvents ? [{
      to: `/clans/${clan.id}/events`,
      label: t`Lịch`,
      icon: <IconCalendar className="h-5 w-5" />,
    }] : []),
    {
      // Lối vào trang "Tất cả tính năng" (mọi mục ngoài các tab này) — trên điện thoại trước đây chỉ vào được qua ☰.
      to: `/clans/${clan.id}/menu`,
      label: t`Tính năng`,
      icon: <IconGrid className="h-5 w-5" />,
      activePaths: [
        `/clans/${clan.id}/thiep`,
        `/clans/${clan.id}/heritage`,
        `/clans/${clan.id}/graves`,
        `/clans/${clan.id}/fund`,
        `/clans/${clan.id}/honor`,
        `/clans/${clan.id}/memory-room`,
        `/clans/${clan.id}/mosaics`,
        `/clans/${clan.id}/dong-gop`,
        `/clans/${clan.id}/contributions`,
      ],
    },
  ];
}
