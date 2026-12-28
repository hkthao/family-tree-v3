import { createElement, type ReactNode } from "react";

import {
  IconAlertTriangle,
  IconAward,
  IconBook,
  IconBuildings,
  IconCalendar,
  IconCamera,
  IconChart,
  IconClock,
  IconCube,
  IconFileTree,
  IconGrave,
  IconLantern,
  IconLayers,
  IconList,
  IconMoon,
  IconLink,
  IconMail,
  IconMap,
  IconPencil,
  IconPuzzle,
  IconQrCode,
  IconSettings,
  IconSwap,
  IconWallet,
} from "@/components/icons";
import { canEditClan } from "@/hooks/useClanContext";
import { isFeatureEnabled, type ClanFeatureKey } from "@/lib/clanFeatures";
import type { ClanDetail } from "@/lib/queries/clan-detail";

import { t } from "@lingui/core/macro";

/**
 * CÁC MỤC GỘP của dòng họ (xem docs/plan-gop-menu.md): mỗi mục là một trang có hàng tab gạch chân, bên trong
 * nhúng nguyên các trang cũ. Khai báo ở đây để MỘT nguồn cho menu (navModel), trang vỏ (ClanHub), tìm kiếm toàn
 * cục (GlobalSearch) và chuyển hướng địa chỉ cũ.
 *
 * - `path`: địa chỉ của mục (giữ đúng địa chỉ cũ của tab đầu, nên link và ô "Thao tác nhanh" đã ghim không hỏng).
 * - Tab chọn bằng `?muc=<id>` (KHÔNG dùng `?tab=` vì trang Di sản đã dùng).
 * - `legacyPath`: địa chỉ con cũ của tab; vào đó sẽ chuyển sang `<path>?muc=<id>`.
 * - `aliases`: tên cũ / từ khoá phụ để tìm kiếm toàn cục vẫn ra đúng tab khi gõ tên cũ.
 */

export interface ClanAccess {
  isAdmin: boolean;
  isMember: boolean;
  canEditData: boolean;
  canTree: boolean;
  canEvents: boolean;
  canGraves: boolean;
  canHeritage: boolean;
  historical: boolean;
  feat: (k: ClanFeatureKey) => boolean;
}

/** Quyền xem của người dùng hiện tại trong một dòng họ — cùng luật với menu cũ. */
export function clanAccess(clan: ClanDetail): ClanAccess {
  const isAdmin = clan.isPlatformAdmin || clan.myRole === "admin";
  const isMember = clan.myRole !== null || clan.isPlatformAdmin;
  return {
    isAdmin,
    isMember,
    canEditData: canEditClan(clan),
    canTree: isMember || clan.public_show_tree,
    canEvents: isMember || clan.share_sections.includes("events"),
    canGraves: isMember || clan.share_sections.includes("graves"),
    canHeritage: isMember || clan.share_sections.includes("heritage"),
    historical: clan.kind === "historical",
    feat: (k) => isFeatureEnabled(clan.disabled_features, k),
  };
}

export interface ClanHubTab {
  id: string;
  label: string;
  /** Icon trên hàng tab (điện thoại: từ 3 tab trở lên). */
  icon: ReactNode;
  /** Địa chỉ con cũ (tương đối theo dòng họ) của trang này, để chuyển hướng. */
  legacyPath: string;
  /** Các địa chỉ cũ khác cũng dẫn về tab này (tab gộp từ nhiều trang). */
  moreLegacyPaths?: string[];
  /** Tên cũ / từ khoá phụ cho tìm kiếm toàn cục. */
  aliases: string[];
  /** Không đưa ra ô "Thao tác nhanh". */
  noQuick?: boolean;
  visible: (a: ClanAccess) => boolean;
}

export interface ClanHubDef {
  /** Khoá bền, dùng cho ClanHub và test. */
  key: ClanHubKey;
  /** Địa chỉ con của mục (tương đối theo dòng họ), cũng là địa chỉ cũ của tab đầu. */
  path: string;
  label: string;
  hint: string;
  tabs: ClanHubTab[];
  /** Mục chỉ có MỘT trang: hiện thẳng như trang thường (tiêu đề + nội dung), không khung tab. */
  bare?: boolean;
  /** Tiền tố địa chỉ con (trang chi tiết…) cũng làm mục này sáng, tương đối theo dòng họ. */
  alsoActive: string[];
}

export type ClanHubKey =
  | "lich"
  | "thiep"
  | "dong-gop"
  | "ky-uc"
  | "di-san"
  | "quy"
  | "du-lieu"
  | "chia-se"
  | "ban-do"
  | "cai-dat";

export const HUB_PARAM = "muc";

/** Gọi lúc dùng (không phải lúc nạp module) để chuỗi dịch theo ngôn ngữ hiện tại. */
export function clanHubs(): ClanHubDef[] {
  return [
    {
      key: "lich",
      path: "events",
      label: t`Lịch`,
      hint: t`Giỗ, sinh nhật, lễ tết, họp họ; lịch âm dương và ngày tốt xấu.`,
      alsoActive: ["events", "xem-ngay"],
      tabs: [
        {
          id: "am-duong",
          icon: createElement(IconCalendar),
          label: t`Lịch`,
          legacyPath: "xem-ngay",
          aliases: ["xem ngày", "ngày tốt xấu", "lịch tháng"],
          visible: (a) => a.isMember,
        },
        {
          id: "su-kien",
          icon: createElement(IconList),
          label: t`Sự kiện`,
          legacyPath: "events",
          aliases: ["Sự kiện", "giỗ", "sinh nhật", "họp họ", "lễ tết"],
          visible: (a) => a.canEvents,
        },
        {
          id: "tien-ich",
          icon: createElement(IconMoon),
          label: t`Tiện ích`,
          legacyPath: "tien-ich-lich",
          aliases: ["tìm ngày đẹp", "đổi ngày âm dương"],
          visible: (a) => a.isMember,
        },
      ],
    },
    {
      key: "thiep",
      path: "thiep",
      label: t`Thiệp`,
      hint: t`Thiết kế và gửi thiệp chúc Tết, Vu Lan, Trung thu, Noel…; thiệp giới thiệu gia phả để mời người thân góp thông tin.`,
      alsoActive: ["thiep"],
      bare: true,
      tabs: [
        {
          id: "danh-sach",
          icon: createElement(IconMail),
          label: t`Danh sách thiệp`,
          legacyPath: "dip-le-da-gui",
          aliases: [
            "gửi thiệp",
            "tạo thiệp",
            "thiết kế thiệp",
            "thiệp đã gửi",
            "link thiệp",
            "thiệp đã tạo",
            "thiệp khoe",
            "thiệp giới thiệu gia phả",
            "thiệp mời góp",
            "khoe gia phả",
            "link khoe",
            "chúc tết",
            "lời chúc",
            "thiệp tết",
            "thiệp xuân",
            "chúc mừng năm mới",
            "xưng hô",
            "dịp lễ",
            "tết",
            "noel",
            "vu lan",
            "trung thu",
          ],
          visible: (a) => a.isMember,
        },
      ],
    },
    {
      key: "dong-gop",
      path: "dong-gop",
      label: t`Đóng góp`,
      hint: t`Câu chuyện, ảnh cũ, ghi âm; duyệt đề xuất sửa gia phả từ người thân.`,
      alsoActive: ["dong-gop", "contributions"],
      tabs: [
        {
          id: "cau-chuyen",
          icon: createElement(IconCamera),
          label: t`Câu chuyện và ảnh`,
          legacyPath: "dong-gop",
          aliases: ["đóng góp nội dung", "ghi âm", "ảnh cũ", "mời góp"],
          visible: (a) => a.isMember && !a.historical,
        },
        {
          id: "de-xuat",
          icon: createElement(IconPencil),
          label: t`Đề xuất sửa`,
          legacyPath: "contributions",
          noQuick: true,
          aliases: [
            "đóng góp từ cộng đồng",
            "duyệt đóng góp",
            "đề xuất chỉnh sửa",
          ],
          visible: (a) => a.canEditData,
        },
      ],
    },
    {
      key: "ky-uc",
      path: "memory-room",
      label: t`Ảnh & ký ức`,
      hint: t`Phòng trưng bày ảnh 3D và ảnh ghép đại gia đình.`,
      alsoActive: ["memory-room", "mosaics"],
      tabs: [
        {
          id: "phong-ky-uc",
          icon: createElement(IconCube),
          label: t`Phòng ký ức`,
          legacyPath: "memory-room",
          aliases: ["phòng trưng bày", "ảnh 3d"],
          visible: (a) => a.isMember && a.feat("memory_room"),
        },
        {
          id: "anh-ghep",
          icon: createElement(IconPuzzle),
          label: t`Ảnh ghép`,
          legacyPath: "mosaics",
          aliases: ["mosaic", "ảnh đại gia đình", "ghép mảnh"],
          visible: (a) => a.isMember && a.feat("mosaic"),
        },
      ],
    },
    {
      key: "di-san",
      path: "heritage",
      label: t`Di sản & mộ phần`,
      hint: t`Từ đường, tục lệ, kỷ vật; nơi an nghỉ của các cụ.`,
      alsoActive: ["heritage", "graves"],
      tabs: [
        {
          id: "di-san",
          icon: createElement(IconLantern),
          label: t`Di sản`,
          legacyPath: "heritage",
          aliases: ["di sản dòng họ", "từ đường", "tục lệ", "kỷ vật"],
          visible: (a) => a.canHeritage && a.feat("heritage"),
        },
        {
          id: "mo-phan",
          icon: createElement(IconGrave),
          label: t`Mộ phần`,
          legacyPath: "graves",
          aliases: [
            "mộ phần và tro cốt",
            "tro cốt",
            "nghĩa trang",
            "chỉ đường",
          ],
          visible: (a) => a.canGraves && a.feat("graves"),
        },
        {
          id: "co-so-an-tang",
          icon: createElement(IconBuildings),
          label: t`Cơ sở an táng`,
          legacyPath: "graves/cemeteries",
          aliases: ["quản lý cơ sở", "cơ sở / nghĩa trang", "chùa", "tháp lưu tro"],
          noQuick: true,
          visible: (a) => a.canGraves && a.feat("graves"),
        },
      ],
    },
    {
      key: "quy",
      path: "fund",
      label: t`Quỹ & công đức`,
      hint: t`Sổ thu chi minh bạch và bảng vàng ghi nhận công đức.`,
      alsoActive: ["fund", "honor"],
      tabs: [
        {
          id: "quy-ho",
          icon: createElement(IconWallet),
          label: t`Quỹ họ`,
          legacyPath: "fund",
          aliases: ["thu chi", "sổ quỹ"],
          visible: (a) => a.isMember && a.feat("fund"),
        },
        {
          id: "bang-vang",
          icon: createElement(IconAward),
          label: t`Bảng vàng`,
          legacyPath: "honor",
          aliases: ["bảng vàng công đức", "công đức", "vinh danh"],
          visible: (a) => a.isMember && a.feat("honor"),
        },
      ],
    },
    {
      key: "du-lieu",
      path: "du-lieu",
      label: t`Dữ liệu`,
      hint: t`Chỗ còn thiếu cần bổ sung, nhập xuất Excel và GEDCOM, nhật ký thay đổi.`,
      alsoActive: [
        "du-lieu",
        "todo",
        "import",
        "import-gedcom",
        "audit",
      ],
      tabs: [
        {
          id: "can-bo-sung",
          icon: createElement(IconAlertTriangle),
          label: t`Cần bổ sung`,
          legacyPath: "todo",
          aliases: ["việc cần làm", "thiếu cha mẹ", "thiếu năm sinh"],
          visible: (a) => a.isMember,
        },
        {
          id: "thong-ke",
          icon: createElement(IconChart),
          label: t`Thống kê & kiểm tra`,
          legacyPath: "thong-ke-kiem-tra",
          aliases: [
            "thống kê gia phả",
            "kiểm tra dữ liệu",
            "dữ liệu bất thường",
            "gộp người trùng",
            "gộp trùng",
            "gợi ý năm sinh",
            "ước năm sinh",
            "tuổi thọ",
          ],
          visible: (a) => a.isMember,
        },
        {
          id: "nhap-xuat",
          icon: createElement(IconSwap),
          label: t`Nhập / xuất`,
          legacyPath: "import",
          moreLegacyPaths: ["import-gedcom"],
          aliases: [
            "nhập excel",
            "nhập từ excel",
            "nhập hàng loạt",
            "csv",
            "gedcom",
            "nhập gedcom",
            "ged",
            "gpvn",
            "chuyển từ phần mềm khác",
            "gramps",
            "myheritage",
            "nhập dữ liệu",
            "xuất dữ liệu",
            "xuất gedcom",
            "sao lưu",
          ],
          visible: (a) => a.canEditData || a.isAdmin,
        },
        {
          id: "nhat-ky",
          icon: createElement(IconClock),
          label: t`Nhật ký`,
          legacyPath: "audit",
          aliases: ["lịch sử thay đổi", "audit"],
          visible: (a) => a.isMember,
        },
      ],
    },
    {
      key: "chia-se",
      path: "chia-se",
      label: t`Chia sẻ & Mã QR`,
      hint: t`Mọi liên kết và mã QR của dòng họ; mã QR từng người để in, khắc.`,
      alsoActive: ["chia-se", "qr-export"],
      tabs: [
        {
          id: "lien-ket",
          icon: createElement(IconLink),
          label: t`Liên kết & QR`,
          legacyPath: "chia-se",
          aliases: [
            "trung tâm chia sẻ",
            "link chia sẻ",
            "thu hồi link",
            "gia hạn",
          ],
          visible: (a) => a.isAdmin,
        },
        {
          id: "qr-ca-nhan",
          icon: createElement(IconQrCode),
          label: t`QR cá nhân`,
          legacyPath: "qr-export",
          aliases: ["xuất qr", "mã qr", "in qr", "khắc bia"],
          visible: (a) => a.isAdmin,
        },
      ],
    },
    {
      key: "ban-do",
      path: "map",
      label: t`Bản đồ & dòng thời gian`,
      hint: t`Con cháu, mộ phần theo tỉnh thành; câu chuyện dòng họ qua các thế hệ.`,
      alsoActive: ["map", "timeline"],
      tabs: [
        {
          id: "ban-do",
          icon: createElement(IconMap),
          label: t`Bản đồ`,
          legacyPath: "map",
          aliases: ["con cháu theo tỉnh", "phân bố"],
          visible: (a) => a.isMember,
        },
        {
          id: "dong-thoi-gian",
          icon: createElement(IconLayers),
          label: t`Dòng thời gian`,
          legacyPath: "timeline",
          aliases: ["poster", "qua các thế hệ", "our story"],
          visible: (a) => a.isMember,
        },
      ],
    },
    {
      key: "cai-dat",
      path: "settings",
      label: t`Cài đặt dòng họ`,
      hint: t`Tính năng, trang chia sẻ, giao diện; thông tin và sổ gia phả; các chi (nhánh).`,
      alsoActive: ["settings", "so-gia-pha", "branches"],
      tabs: [
        {
          id: "chung",
          icon: createElement(IconSettings),
          label: t`Chung`,
          legacyPath: "settings",
          aliases: [
            "hiển thị",
            "quyền xem",
            "riêng tư",
            "công khai",
            "viền avatar",
            "tính năng hiển thị",
            "tắt tính năng",
            "giao diện",
            "giới hạn",
            "loại dòng họ",
          ],
          visible: (a) => a.isAdmin,
        },
        {
          id: "so-gia-pha",
          icon: createElement(IconBook),
          label: t`Sổ gia phả`,
          legacyPath: "so-gia-pha",
          aliases: [
            "thông tin và sổ gia phả",
            "lời nói đầu",
            "phả ký",
            "ngoại phả",
            "tên dòng họ",
          ],
          visible: (a) => a.isAdmin,
        },
        {
          id: "chi",
          icon: createElement(IconFileTree),
          label: t`Chi (nhánh)`,
          legacyPath: "branches",
          aliases: ["các chi", "trưởng chi", "nhà thờ chi", "nhánh"],
          visible: (a) => a.isAdmin,
        },
      ],
    },
  ];
}

export function visibleHubTabs(hub: ClanHubDef, a: ClanAccess): ClanHubTab[] {
  return hub.tabs.filter((tab) => tab.visible(a));
}

/** Địa chỉ con cũ (vd `xem-ngay`) → mục + tab mới. null nếu không phải địa chỉ đã gộp. */
export function findHubByLegacyPath(
  relPath: string,
): { hub: ClanHubDef; tab: ClanHubTab } | null {
  for (const hub of clanHubs()) {
    for (const tab of hub.tabs) {
      if (tab.legacyPath === relPath || tab.moreLegacyPaths?.includes(relPath))
        return { hub, tab };
    }
  }
  return null;
}

export function hubPath(
  clanId: string,
  hub: ClanHubDef,
  tabId?: string,
): string {
  const base = `/clans/${clanId}/${hub.path}`;
  return tabId ? `${base}?${HUB_PARAM}=${tabId}` : base;
}
