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
    canEditData: isAdmin || clan.myRole === "editor",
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
  /** Địa chỉ con cũ (tương đối theo dòng họ) của trang này, để chuyển hướng. */
  legacyPath: string;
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
  /** Tiền tố địa chỉ con (trang chi tiết…) cũng làm mục này sáng, tương đối theo dòng họ. */
  alsoActive: string[];
}

export type ClanHubKey =
  | "lich"
  | "dip-le"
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
          id: "su-kien",
          label: t`Sự kiện`,
          legacyPath: "events",
          aliases: ["giỗ", "sinh nhật", "họp họ", "lễ tết"],
          visible: (a) => a.canEvents,
        },
        {
          id: "am-duong",
          label: t`Lịch âm dương`,
          legacyPath: "xem-ngay",
          aliases: ["xem ngày", "ngày tốt xấu", "lịch tháng"],
          visible: (a) => a.isMember,
        },
      ],
    },
    {
      key: "dip-le",
      path: "dip-le",
      label: t`Tết`,
      hint: t`Đếm ngược, gửi thiệp và lời chúc cho người thân dịp Tết, Vu Lan, Trung thu, Noel…`,
      alsoActive: ["dip-le"],
      tabs: [
        {
          id: "tong-quan",
          label: t`Tổng quan`,
          legacyPath: "dip-le",
          aliases: ["dịp lễ", "đếm ngược", "tết", "tết đinh mùi", "giao diện tết", "noel", "vu lan", "trung thu", "ngày lễ"],
          visible: (a) => a.isMember,
        },
        {
          id: "lich",
          label: t`Lịch`,
          legacyPath: "dip-le-lich",
          aliases: [
            "lịch tết",
            "lịch dịp lễ",
            "việc của tôi",
            "giỗ",
            "thanh minh",
            "vu lan",
            "trung thu",
            "noel",
            "giáng sinh",
            "chia việc",
          ],
          visible: (a) => a.isMember,
        },
        {
          id: "gui-thiep",
          label: t`Gửi thiệp`,
          legacyPath: "dip-le-gui-thiep",
          aliases: [
            "chúc tết",
            "lời chúc",
            "thiệp tết",
            "thiệp xuân",
            "chúc mừng năm mới",
            "xưng hô",
          ],
          visible: (a) => a.isMember,
        },
        {
          id: "da-gui",
          label: t`Đã gửi`,
          legacyPath: "dip-le-da-gui",
          aliases: ["thiệp đã gửi", "link thiệp", "thiệp đã tạo"],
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
          label: t`Câu chuyện và ảnh`,
          legacyPath: "dong-gop",
          aliases: ["đóng góp nội dung", "ghi âm", "ảnh cũ", "mời góp"],
          visible: (a) => a.isMember && !a.historical,
        },
        {
          id: "de-xuat",
          label: t`Đề xuất sửa`,
          legacyPath: "contributions",
          noQuick: true,
          aliases: [
            "đóng góp từ cộng đồng",
            "duyệt đóng góp",
            "đề xuất chỉnh sửa",
          ],
          visible: (a) => a.isMember,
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
          label: t`Phòng ký ức`,
          legacyPath: "memory-room",
          aliases: ["phòng trưng bày", "ảnh 3d"],
          visible: (a) => a.isMember && a.feat("memory_room"),
        },
        {
          id: "anh-ghep",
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
          label: t`Di sản`,
          legacyPath: "heritage",
          aliases: ["di sản dòng họ", "từ đường", "tục lệ", "kỷ vật"],
          visible: (a) => a.canHeritage && a.feat("heritage"),
        },
        {
          id: "mo-phan",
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
          label: t`Quỹ họ`,
          legacyPath: "fund",
          aliases: ["thu chi", "sổ quỹ"],
          visible: (a) => a.isMember && a.feat("fund"),
        },
        {
          id: "bang-vang",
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
      hint: t`Chỗ còn thiếu cần bổ sung, nhập từ Excel hoặc GEDCOM, gộp người trùng và nhật ký thay đổi.`,
      alsoActive: ["du-lieu", "todo", "import", "import-gedcom", "merge", "audit"],
      tabs: [
        {
          id: "can-bo-sung",
          label: t`Cần bổ sung`,
          legacyPath: "todo",
          aliases: ["việc cần làm", "thiếu cha mẹ", "thiếu năm sinh"],
          visible: (a) => a.isMember,
        },
        {
          id: "nhap-excel",
          label: t`Nhập Excel`,
          legacyPath: "import",
          aliases: ["nhập từ excel", "nhập hàng loạt", "csv"],
          visible: (a) => a.canEditData,
        },
        {
          id: "nhap-gedcom",
          label: t`Nhập GEDCOM`,
          legacyPath: "import-gedcom",
          aliases: ["gedcom", "nhập gedcom", "ged", "gpvn", "chuyển từ phần mềm khác", "gramps", "myheritage"],
          visible: (a) => a.canEditData,
        },
        {
          id: "gop-trung",
          label: t`Gộp trùng`,
          legacyPath: "merge",
          aliases: ["gộp người trùng", "người trùng"],
          visible: (a) => a.canEditData,
        },
        {
          id: "nhat-ky",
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
      label: t`Chia sẻ & xuất`,
      hint: t`Mọi liên kết và mã QR của dòng họ; thiệp khoe; mã QR từng người để in, khắc.`,
      alsoActive: ["chia-se", "qr-export"],
      tabs: [
        {
          id: "lien-ket",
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
          id: "thiep-khoe",
          label: t`Thiệp khoe`,
          legacyPath: "thiep-khoe",
          noQuick: true,
          aliases: ["thiệp", "thiệp mời góp", "khoe gia phả", "thiệp tết"],
          visible: (a) => a.isAdmin,
        },
        {
          id: "qr-ca-nhan",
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
          label: t`Bản đồ`,
          legacyPath: "map",
          aliases: ["con cháu theo tỉnh", "phân bố"],
          visible: (a) => a.isMember,
        },
        {
          id: "dong-thoi-gian",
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
      hint: t`Hiển thị và quyền xem; xuất nhập GEDCOM; thông tin và sổ gia phả; các chi (nhánh).`,
      alsoActive: ["settings", "so-gia-pha", "branches"],
      tabs: [
        {
          id: "hien-thi",
          label: t`Hiển thị`,
          legacyPath: "settings",
          aliases: [
            "quyền xem",
            "riêng tư",
            "công khai",
            "viền avatar",
            "tính năng hiển thị",
            "tắt tính năng",
            "giao diện",
          ],
          visible: (a) => a.isAdmin,
        },
        {
          id: "chung",
          label: t`Chung`,
          legacyPath: "cai-dat-chung",
          noQuick: true,
          aliases: [
            "xuất dữ liệu",
            "nhập dữ liệu",
            "gedcom",
            "csv",
            "giới hạn",
            "loại dòng họ",
          ],
          visible: (a) => a.isAdmin,
        },
        {
          id: "so-gia-pha",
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
      if (tab.legacyPath === relPath) return { hub, tab };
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
