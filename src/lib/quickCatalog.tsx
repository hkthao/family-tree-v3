import type { ReactNode } from "react";

import {
  IconCamera,
  IconDownload,
  IconPlus,
  IconShare2,
} from "@/components/icons";
import { isClanAdmin } from "@/hooks/useClanContext";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import type { DrawerSection } from "@/lib/navModel";

import { t } from "@lingui/core/macro";

/**
 * Danh mục MỌI ô có thể ghim ra "Thao tác nhanh" ở trang chủ. Nguồn là chính menu (buildSections) nên mục nào
 * hiện ở menu/hub thì ghim được, mục nào người dùng không có quyền hay tính năng đã tắt thì không có trong danh
 * sách — không ghim nhầm thứ không mở được. Thêm hai ô hành động không phải trang: "Thêm người" và "Xuất PDF".
 *
 * Khoá ô = đường dẫn con của dòng họ (`tree`, `todo`, `memory-room`…) — bền qua các lần đổi nhãn/dịch.
 */
export interface QuickEntry {
  key: string;
  /** Nhãn đầy đủ (dùng trong danh sách tuỳ chỉnh). */
  label: string;
  /** Nhãn NGẮN cho ô trên trang chủ (một dòng, không bị cắt). */
  short: string;
  icon: ReactNode;
  to?: string;
  badge?: string | number;
  /** Ô thuộc nhóm lõi: luôn đứng đầu khi người dùng chưa ghim. */
  core?: boolean;
  /** Ô hành động đặc biệt không phải liên kết. */
  special?: "pdf" | "share" | "invite-image";
}

/** Nhóm lõi (Tổng quan là chính trang chủ nên không có ô). */
export const CORE_QUICK_KEYS = [
  "tree",
  "people",
  "relations",
  "events",
] as const;

/**
 * Thứ tự ưu tiên MẶC ĐỊNH của phần không phải lõi: mức dùng thật (Umami) + giá trị hành động. Mục nằm ngoài danh
 * sách này vẫn có trong danh mục, xếp sau theo thứ tự menu.
 */
const DEFAULT_ORDER = [
  "people/new",
  "dong-gop",
  "share",
  "invite-image",
  "todo",
  "graves",
  "board",
  "memory-room",
  "heritage",
  "settings",
  "xem-ngay",
  "import",
  "pdf",
  "fund",
  "inlaws",
  "honor",
] as const;

function shortLabel(key: string, label: string): string {
  switch (key) {
    case "events":
      return t`Lịch`;
    case "todo":
      return t`Cần bổ sung`;
    case "graves":
      return t`Mộ phần`;
    case "heritage":
      return t`Di sản`;
    case "honor":
      return t`Bảng vàng`;
    case "inlaws":
      return t`Liên kết họ`;
    case "xem-ngay":
      return t`Xem ngày tốt`;
    case "dong-gop":
      return t`Đóng góp`;
    default:
      return label;
  }
}

export function buildQuickCatalog(
  sections: DrawerSection[],
  opts: { clan: ClanDetail; canEdit: boolean; isMember: boolean },
): QuickEntry[] {
  const base = `/clans/${opts.clan.id}/`;
  const seen = new Set<string>();
  const entries: QuickEntry[] = [];

  for (const sec of sections) {
    // Chỉ các nhóm của DÒNG HỌ này; nhóm Chung / Quản trị hệ thống không ghim ra trang chủ của dòng họ.
    if (!sec.id.startsWith("clan-")) continue;
    for (const it of sec.items) {
      // Mục gộp: mỗi tab một ô, khoá = địa chỉ con cũ của tab (`graves`, `todo`…) nên ô đã ghim trước khi gộp vẫn đúng.
      if (it.tabs?.length) {
        for (const tab of it.tabs) {
          if (tab.noQuick || seen.has(tab.legacyPath)) continue;
          seen.add(tab.legacyPath);
          entries.push({
            key: tab.legacyPath,
            label: tab.label,
            short: shortLabel(tab.legacyPath, tab.label),
            icon: it.icon,
            to: tab.to,
            badge: tab.id === it.tabs[0].id ? it.badge : undefined,
            core: (CORE_QUICK_KEYS as readonly string[]).includes(
              tab.legacyPath,
            ),
          });
        }
        continue;
      }
      const path = it.to.split("?")[0];
      if (!path.startsWith(base)) continue;
      const key = path.slice(base.length);
      if (!key || seen.has(key)) continue; // bỏ Tổng quan (đường dẫn gốc)
      seen.add(key);
      entries.push({
        key,
        label: it.label,
        short: shortLabel(key, it.label),
        icon: it.icon,
        to: path,
        badge: it.badge,
        core: (CORE_QUICK_KEYS as readonly string[]).includes(key),
      });
    }
  }

  if (opts.canEdit) {
    entries.push({
      key: "people/new",
      label: t`Thêm người`,
      short: t`Thêm người`,
      icon: <IconPlus className="h-5 w-5" />,
      to: `${base}people/new`,
    });
  }
  if (isClanAdmin(opts.clan)) {
    // Mở ngăn kéo "Chia sẻ cây gia phả" (link chỉ-đọc + chọn phần chia sẻ).
    entries.push({
      key: "share",
      label: t`Gửi link xem`,
      short: t`Gửi link xem`,
      icon: <IconShare2 className="h-5 w-5" />,
      special: "share",
    });
  }
  if (opts.isMember && opts.clan.kind !== "historical") {
    // Mở thẳng trình tạo ảnh mời góp (tự lấy link mời góp chung của mình).
    entries.push({
      key: "invite-image",
      label: t`Ảnh mời cả nhà góp`,
      short: t`Ảnh mời góp`,
      icon: <IconCamera className="h-5 w-5" />,
      special: "invite-image",
    });
  }
  if (opts.isMember) {
    entries.push({
      key: "pdf",
      label: t`Xuất PDF`,
      short: t`Xuất PDF`,
      icon: <IconDownload className="h-5 w-5" />,
      special: "pdf",
    });
  }

  // Lõi theo thứ tự khai báo; phần còn lại theo DEFAULT_ORDER rồi tới thứ tự menu.
  const rank = (e: QuickEntry) => {
    if (e.core)
      return (
        -1000 +
        CORE_QUICK_KEYS.indexOf(e.key as (typeof CORE_QUICK_KEYS)[number])
      );
    const i = (DEFAULT_ORDER as readonly string[]).indexOf(e.key);
    return i === -1 ? 1000 : i;
  };
  return entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i)
    .map(({ e }) => e);
}
