import { useCallback, useState, type ReactNode } from "react";

import {
  IconBell,
  IconClock,
  IconBook,
  IconBuildings,
  IconCalendar,
  IconCube,
  IconGlobe,
  IconHelp,
  IconGrid,
  IconMicrophone,
  IconHome,
  IconLink,
  IconList,
  IconLock,
  IconMail,
  IconMapPin,
  IconScroll,
  IconSettings,
  IconShare2,
  IconShield,
  IconSparkles,
  IconTree,
  IconUserPlus,
  IconUsers,
  IconWallet,
} from "@/components/icons";
import {
  clanAccess,
  clanHubs,
  hubPath,
  visibleHubTabs,
  type ClanHubKey,
} from "@/lib/clanHubs";
import { isFeatureEnabled, type ClanFeatureKey } from "@/lib/clanFeatures";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import {
  COMMUNITY_ONBOARDING_PATH,
  DAI_GIA_PHA_OPEN,
} from "@/lib/daiGiaPhaAccess";
import type { MyProfile } from "@/lib/queries/profile";

import { t } from "@lingui/core/macro";
/**
 * MÔ HÌNH MENU — tách khỏi AppDrawer để test được.
 *
 * Không phải chia file cho đẹp: AppDrawer kéo theo cả chuỗi PWA
 * (`virtual:pwa-register`) mà môi trường test không nạp nổi, nên logic
 * menu nằm chung ở đó là logic không ai kiểm được. Mà đây lại đúng là
 * thứ vỡ theo kiểu im lặng: một mục hiện nhầm cho người không có quyền,
 * một nhóm gập nuốt mất badge việc-cần-làm.
 *
 * File .tsx vì mỗi mục mang sẵn icon.
 */

/*
 * THỨ TỰ VÀ TRẠNG THÁI GẬP DỰA TRÊN SỐ LIỆU THẬT, không phải cảm tính.
 * Umami, 90 ngày tính tới 30/08/2026, gộp mọi dòng họ (lượt xem trang):
 *
 *   Tổng quan 336 · Cây 243 · Danh bạ 144 (+192 trang một người)
 *   Sự kiện 66 · Hôm nay 44 · Mộ phần 40 · Cài đặt dòng họ 38
 *   Phòng ký ức 32 · Di sản 32 · Việc cần làm 28 · Bảng tin 28
 *   Thông gia 15 · Công cụ 14 · Công đức 11 · Quỹ họ 11 · Đóng góp 8
 *   Xưng hô 7 · Nhật ký 7 · Thành viên 7
 *
 *   Ngoài dòng họ: Danh sách dòng họ 193 · Thông báo 88 · Trợ giúp 36
 *   · Sổ tay 30
 *
 * Hai điều số liệu nói ngược lại linh cảm ban đầu:
 *  - **Cài đặt dòng họ đứng thứ tư** (38 lượt), trên cả Việc cần làm và
 *    Bảng tin — nên nhóm Quản trị dòng họ mở sẵn chứ không gập.
 *  - **Quỹ họ và Công đức là hai mục ít dùng nhất** (11 mỗi cái), nên
 *    Tài chính gập sẵn — dù nó dính tiền, không ai vào hằng ngày.
 *
 * Cập nhật lại khi có số liệu mới; đừng đổi thứ tự theo cảm giác.
 */

/** Badge quá 99 thì hiện "99+" — số dài làm vỡ hàng menu. */
function formatBadge(n: number): string {
  return n > 99 ? "99+" : String(n);
}

// ---------------------------------------------------------------------------
// Nhóm gập được

const COLLAPSE_KEY = "drawer:sections";

/**
 * Lựa chọn đã lưu: id nhóm → đang mở hay không.
 *
 * Cố tình lưu CẢ HAI trạng thái chứ không chỉ danh sách "đang gập". Bản
 * đầu tôi lưu tập đang-gập, và nó sai ngay ở nhóm mặc định đóng: nhóm
 * đó không nằm trong tập, nên cú bấm đầu tiên lại ĐƯA NÓ VÀO tập —
 * người dùng bấm "mở" mà nhóm vẫn đóng, bấm mãi không ra.
 */
function readState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(COLLAPSE_KEY);
    const obj = raw ? (JSON.parse(raw) as unknown) : {};
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>).map(([k, v]) => [
        k,
        v === true,
      ]),
    );
  } catch {
    return {};
  }
}

/**
 * Nhóm nào đang mở.
 *
 * Ba luật, theo đúng thứ tự ưu tiên:
 *  1. Nhóm không gập được thì luôn mở.
 *  2. **Nhóm chứa trang đang xem luôn mở** — kể cả người dùng đã gập nó.
 *     Nếu không thì bấm vào một trang rồi thấy menu không sáng chỗ nào,
 *     và người ta tưởng mình lạc.
 *  3. Còn lại: theo lựa chọn đã lưu; chưa chọn bao giờ thì theo
 *     `defaultOpen`.
 */
export function useCollapsedSections(pathname: string) {
  const [state, setState] = useState<Record<string, boolean>>(readState);
  // Nhóm người dùng VỪA BẤM gập khi đang ở một trang của chính nhóm đó → nhớ trang đó. Luật 2 ("nhóm
  // chứa trang đang xem luôn mở") tạm nhường cho cú bấm này, nhưng chỉ cho tới khi chuyển trang: sang
  // trang khác trong nhóm thì nhóm tự mở lại, nên không ai bị lạc.
  const [forcedClosed, setForcedClosed] = useState<Record<string, string>>({});

  const isOpenById = useCallback(
    (section: DrawerSection) => {
      const saved = state[section.id];
      return saved === undefined ? (section.defaultOpen ?? true) : saved;
    },
    [state],
  );

  const isOpen = useCallback(
    (section: DrawerSection) => {
      if (section.collapsible === false) return true;
      if (
        sectionHasPath(section, pathname) &&
        forcedClosed[section.id] !== pathname
      )
        return true;
      return isOpenById(section);
    },
    [isOpenById, pathname, forcedClosed],
  );

  const toggle = useCallback(
    (section: DrawerSection) => {
      const closing = isOpen(section);
      setState((prev) => {
        const next = { ...prev, [section.id]: !closing };
        try {
          localStorage.setItem(COLLAPSE_KEY, JSON.stringify(next));
        } catch {
          /* hết chỗ lưu thì thôi, không đáng chặn điều hướng */
        }
        return next;
      });
      setForcedClosed((prev) => {
        const next = { ...prev };
        if (closing && sectionHasPath(section, pathname))
          next[section.id] = pathname;
        else delete next[section.id];
        return next;
      });
    },
    [isOpen, pathname],
  );

  return { isOpen, toggle };
}

/** Trang đang xem có nằm trong nhóm này không (bỏ qua query string). */
export function sectionHasPath(
  section: DrawerSection,
  pathname: string,
): boolean {
  return section.items.some((item) => {
    const path = item.to.split("?")[0];
    if (!path.startsWith("/")) return false;
    if (item.end) return pathname === path;
    if (pathname === path || pathname.startsWith(`${path}/`)) return true;
    // Mục gộp: các địa chỉ con cũ (trang chi tiết…) cũng thuộc mục này.
    return (
      item.alsoActive?.some(
        (p) => pathname === p || pathname.startsWith(`${p}/`),
      ) ?? false
    );
  });
}

/** Tổng badge của một nhóm, để hiện ra ngoài khi nhóm đang gập. */
export function sectionBadge(section: DrawerSection): number | undefined {
  let total = 0;
  for (const item of section.items) {
    const b = item.badge;
    if (typeof b === "number") total += b;
    // Badge dạng chuỗi ("99+") thì không cộng được, coi như có việc.
    else if (typeof b === "string") total += 1;
  }
  return total > 0 ? total : undefined;
}

/**
 * Mục quản trị trỏ tới `/admin?tab=x`, mà NavLink chỉ so sánh ĐƯỜNG DẪN
 * nên năm mục cùng `/admin` sáng hết cùng lúc — menu đỏ rực, không nói
 * được người dùng đang ở đâu.
 *
 * Nên với mục có query thì bỏ hẳn kết luận của NavLink và tự so `tab`.
 * Chỉ `||` thêm vào là không sửa được gì: NavLink vẫn nói "active" cho
 * cả năm mục. Đây đúng là lỗi đã lọt ra production một lần.
 */
/** Giá trị MẶC ĐỊNH của tham số khi vắng trên URL (vd `?xem` vắng = "cay" ở Đại gia phả). */
const QUERY_DEFAULTS: Record<string, string> = { xem: "cay" };

export function isTabActive(
  to: string,
  location: { pathname: string; search: string },
): boolean {
  const [path, query] = to.split("?");
  if (!query || path !== location.pathname) return false;
  const want = new URLSearchParams(query);
  const have = new URLSearchParams(location.search);
  let any = false;
  for (const [k, v] of want) {
    any = true;
    if ((have.get(k) ?? QUERY_DEFAULTS[k] ?? null) !== v) return false;
  }
  return any;
}

/**
 * Mục này có đang được chọn không.
 *
 * `navLinkActive` là kết luận của NavLink (chỉ theo đường dẫn). Mục có
 * query thì KHÔNG dùng kết luận đó nữa — xem chú thích trên.
 */
export function isItemActive(
  to: string,
  location: { pathname: string; search: string },
  navLinkActive: boolean,
  alsoActive?: string[],
): boolean {
  if (
    alsoActive?.some(
      (p) => location.pathname === p || location.pathname.startsWith(`${p}/`),
    )
  )
    return true;
  return to.includes("?") ? isTabActive(to, location) : navLinkActive;
}

// ---------------------------------------------------------------------------

export interface DrawerTab {
  id: string;
  label: string;
  /** Địa chỉ con cũ của tab (tương đối theo dòng họ) — khoá bền cho ô "Thao tác nhanh" đã ghim. */
  legacyPath: string;
  /** Tên cũ / từ khoá phụ cho tìm kiếm. */
  aliases: string[];
  /** Địa chỉ đầy đủ tới tab (`<mục>?muc=<tab>`). */
  to: string;
  /** Không đưa ra "Thao tác nhanh". */
  noQuick?: boolean;
}

export interface DrawerItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
  /** Optional pill rendered after the label — e.g. pending count. */
  badge?: string | number;
  /** Tính năng vừa ra, người dùng chưa mở — hiện nhãn "Mới" (xem lib/whatsNew). */
  isNew?: boolean;
  /** Một câu mô tả ngắn — hiện ở trang "Tất cả tính năng" (menu trái không dùng). */
  hint?: string;
  /** Mục gộp: các tab xem được (menu hiển thị một mục; tìm kiếm và "Thao tác nhanh" trải ra từng tab). */
  tabs?: DrawerTab[];
  /** Đường dẫn khác cũng làm mục này sáng (vd mục "Tất cả tính năng" sáng khi đang ở một trang con của nó). */
  alsoActive?: string[];
}

export interface DrawerSection {
  /** Khoá bền để nhớ trạng thái gập. KHÔNG dùng label — label đổi theo
   *  tên dòng họ, mà người dùng thì không mong trạng thái gập reset khi
   *  họ đổi tên dòng họ. */
  id: string;
  label: string;
  /** Một câu mô tả nhóm — hiện dưới tiêu đề nhóm ở trang "Tất cả tính năng". */
  hint?: string;
  items: DrawerItem[];
  /**
   * Gập được hay không. Nhóm lõi (mục hay dùng nhất) KHÔNG gập được:
   * gập nó đi rồi quên mở lại là mất luôn đường vào Cây và Danh bạ.
   */
  collapsible?: boolean;
  /** Mặc định mở khi người dùng chưa từng đụng vào. */
  defaultOpen?: boolean;
}

/** Icon của các mục gộp (xem lib/clanHubs.ts). */
export function hubIcon(key: ClanHubKey, className: string): ReactNode {
  switch (key) {
    case "lich":
      return <IconCalendar className={className} />;
    case "thiep":
      return <IconSparkles className={className} />;
    case "dong-gop":
      return <IconBook className={className} />;
    case "ky-uc":
      return <IconCube className={className} />;
    case "di-san":
      return <IconScroll className={className} />;
    case "quy":
      return <IconWallet className={className} />;
    case "du-lieu":
      return <IconList className={className} />;
    case "chia-se":
      return <IconShare2 className={className} />;
    case "ban-do":
      return <IconMapPin className={className} />;
    case "cai-dat":
      return <IconSettings className={className} />;
  }
}

/**
 * Compute the visible item set for the current viewer + clan context.
 * Centralised so we have a single place to change when a new clan page
 * lands. Permission helpers mirror useClanContext — platform admin
 * counts as clan admin everywhere.
 */
export function buildSections(
  clanId: string | undefined,
  clan: ClanDetail | null,
  profile: MyProfile | null,
  /** Còn nhận để giữ chữ ký hàm; mục "Đóng góp" đã bỏ khỏi menu. */
  _pendingContribCount: number,
  pendingInlawCount: number,
  todoCount: number,
): DrawerSection[] {
  const sections: DrawerSection[] = [];

  // Single icon size used across the drawer — matches typical sidebar
  // density and lets the lucide-style strokes stay legible at small
  // text-sm row heights.
  const ic = "h-5 w-5";

  // ─── Nhóm Chung ──────────────────────────────────────────────────
  const global: DrawerItem[] = [
    {
      to: "/clans",
      label: profile?.is_platform_admin
        ? t`Tất cả dòng họ`
        : t`Dòng họ của tôi`,
      hint: profile?.is_platform_admin
        ? t`Mọi dòng họ trên nền tảng.`
        : t`Danh sách dòng họ bạn tham gia.`,
      icon: <IconBuildings className={ic} />,
      end: true,
    },
    // Thông báo + Có gì mới: MỘT mục, hai tab (hai trang rời nhau, tab theo địa chỉ — xem RouteTabs).
    {
      to: "/announcements",
      label: t`Thông báo & cập nhật`,
      hint: t`Tin từ hệ thống và dòng họ; tính năng mới.`,
      icon: <IconBell className={ic} />,
      alsoActive: ["/announcements", "/changelog"],
      tabs: [
        {
          id: "thong-bao",
          label: t`Thông báo`,
          legacyPath: "announcements",
          aliases: ["tin hệ thống", "bảo trì"],
          to: "/announcements",
        },
        {
          id: "co-gi-moi",
          label: t`Có gì mới`,
          legacyPath: "changelog",
          aliases: ["cập nhật mới", "tính năng mới", "changelog"],
          to: "/changelog",
        },
      ],
    },
    {
      to: "/docs",
      label: t`Trợ giúp`,
      hint: t`Hướng dẫn dùng từng tính năng.`,
      icon: <IconBook className={ic} />,
    },
    {
      to: "/so-tay",
      label: t`Sổ tay Văn hoá`,
      hint: t`Phong tục, nghi lễ, tín ngưỡng.`,
      icon: <IconGlobe className={ic} />,
    },
    {
      to: "/podcast",
      label: "Podcast",
      hint: t`Nghe những câu chuyện ngắn về gia phả.`,
      icon: <IconMicrophone className={ic} />,
    },
    // Góp ý về hẳn menu: trước đây nó là một nút nhỏ lẫn trong hàng
    // tiện ích ở chân drawer, cạnh QR và Cập nhật — chỗ người dùng chỉ
    // nhìn khi đã đi tìm. Muốn nghe góp ý thì phải để chỗ dễ thấy.
    {
      to: "/gop-y",
      label: t`Góp ý / báo lỗi`,
      hint: t`Gửi ý kiến hoặc báo lỗi cho chúng tôi.`,
      icon: <IconMail className={ic} />,
    },
    // Chính sách + điều khoản: MỘT mục, hai tab (hai trang công khai riêng).
    {
      to: "/chinh-sach-rieng-tu",
      label: t`Chính sách & điều khoản`,
      hint: t`Chúng tôi dùng và bảo vệ dữ liệu thế nào; quy định khi dùng.`,
      icon: <IconLock className={ic} />,
      alsoActive: ["/chinh-sach-rieng-tu", "/dieu-khoan-su-dung"],
      tabs: [
        {
          id: "chinh-sach",
          label: t`Chính sách riêng tư`,
          legacyPath: "chinh-sach-rieng-tu",
          aliases: ["quyền riêng tư", "dữ liệu cá nhân"],
          to: "/chinh-sach-rieng-tu",
        },
        {
          id: "dieu-khoan",
          label: t`Điều khoản sử dụng`,
          legacyPath: "dieu-khoan-su-dung",
          aliases: ["quy định", "điều khoản"],
          to: "/dieu-khoan-su-dung",
        },
      ],
    },
  ];
  sections.push({
    id: "global",
    label: t`Chung`,
    hint: t`Dành cho mọi người, không thuộc riêng dòng họ nào.`,
    items: global,
    // Gập được (mặc định mở): nhóm dùng chung không phải thứ người ta cần hằng ngày bằng nhóm lõi
    // của dòng họ, nên cho thu gọn để menu ngắn lại. Nhóm lõi của dòng họ (Cây, Danh bạ) vẫn không gập được.
    defaultOpen: true,
  });

  // ─── Đại gia phả ─────────────────────────────────────────────────
  // Nhóm lớn riêng, gập / mở như nhóm "Chung". Các mục cây và danh sách là CÁCH XEM của trang /dai-gia-pha (tham số ?xem=…); ngăn kéo
  // "Tuỳ chọn" trong trang chỉ hiện tuỳ chọn của mục con đang xem. Đang dựng cây cơ bản: chỉ admin hệ thống thấy nhóm này
  // (xem lib/daiGiaPhaAccess.ts).
  if (DAI_GIA_PHA_OPEN || profile?.is_platform_admin) {
    const dgpItems: DrawerItem[] = [
      {
        to: "/dai-gia-pha?xem=cay",
        label: t`Cây`,
        hint: t`Cây gia phả chung của người Việt, bắt đầu từ Lạc Long Quân – Âu Cơ.`,
        icon: <IconTree className={ic} />,
      },
      {
        to: "/dai-gia-pha?xem=danhba",
        label: t`Danh bạ`,
        hint: t`Mọi người trong Đại gia phả, tìm theo tên.`,
        icon: <IconUsers className={ic} />,
      },
      {
        to: "/dai-gia-pha?xem=nhanh",
        label: t`Các nhánh`,
        hint: t`Người đầu nhánh (chưa rõ cha mẹ), treo dưới gốc chung.`,
        icon: <IconList className={ic} />,
      },
      {
        to: "/dai-gia-pha?xem=hoatdong",
        label: t`Bảng hoạt động`,
        hint: t`Ai vừa thêm, sửa gì trong Đại gia phả.`,
        icon: <IconClock className={ic} />,
      },
      {
        to: "/dai-gia-pha?xem=thongbao",
        label: t`Thông báo`,
        hint: t`Thông báo riêng của bạn trong Đại gia phả.`,
        icon: <IconBell className={ic} />,
      },
    ];
    if (profile?.is_platform_admin) {
      dgpItems.push({
        to: "/dai-gia-pha?xem=xuly",
        label: t`Hàng chờ xử lý`,
        hint: t`Nội dung bị báo cáo hoặc tự ẩn, chờ người điều hành.`,
        icon: <IconShield className={ic} />,
      });
    }
    dgpItems.push({
      to: COMMUNITY_ONBOARDING_PATH,
      label: t`Xem lại hướng dẫn`,
      icon: <IconHelp className={ic} />,
    });
    sections.push({
      id: "dai-gia-pha",
      label: t`Đại gia phả`,
      hint: t`Cây gia phả chung của người Việt, ai cũng cùng xây.`,
      items: dgpItems,
      defaultOpen: true,
    });
  }

  if (clanId && clan) {
    const isAdmin = clan.isPlatformAdmin || clan.myRole === "admin";
    const isMember = clan.myRole !== null || clan.isPlatformAdmin;
    const canTree = isMember || clan.public_show_tree;
    const feat = (k: ClanFeatureKey) =>
      isFeatureEnabled(clan.disabled_features, k);
    // Mục gộp: hiện khi còn ít nhất một tab xem được; mô tả/nhãn/địa chỉ lấy từ lib/clanHubs.ts.
    const access = clanAccess(clan);
    const hubItem = (
      key: ClanHubKey,
      extra?: Partial<DrawerItem>,
    ): DrawerItem | null => {
      const def = clanHubs().find((h) => h.key === key);
      const visible = def ? visibleHubTabs(def, access) : [];
      if (!def || visible.length === 0) return null;
      return {
        tabs: visible.map((tab) => ({
          id: tab.id,
          label: tab.label,
          legacyPath: tab.legacyPath,
          aliases: tab.aliases,
          to: hubPath(clanId, def, tab.id),
          noQuick: tab.noQuick,
        })),
        to: `/clans/${clanId}/${def.path}`,
        label: def.label,
        hint: def.hint,
        icon: hubIcon(key, ic),
        alsoActive: def.alsoActive.map((p) => `/clans/${clanId}/${p}`),
        ...extra,
      };
    };

    // ─── Nhóm lõi: đúng những mục vào hằng ngày ────────────────────
    // Cùng bộ với thanh tab dưới trên điện thoại, và cùng THỨ TỰ — hai
    // thanh điều hướng nói khác nhau thì người dùng phải học hai lần.
    const topItems: DrawerItem[] = [
      {
        to: `/clans/${clanId}`,
        label: t`Tổng quan`,
        hint: t`Trang chủ của dòng họ.`,
        icon: <IconHome className={ic} />,
        end: true,
      },
    ];
    if (canTree) {
      topItems.push(
        {
          to: `/clans/${clanId}/tree`,
          label: t`Cây gia phả`,
          hint: t`Xem và khám phá cây các đời.`,
          icon: <IconTree className={ic} />,
        },
        {
          to: `/clans/${clanId}/people`,
          label: t`Danh bạ`,
          hint: t`Tìm, thêm, sửa người trong họ.`,
          icon: <IconUsers className={ic} />,
        },
      );
      // Tra cứu quan hệ của một người — đứng ngay dưới Danh bạ (cùng việc tra cứu người trong họ).
      if (isMember) {
        topItems.push({
          to: `/clans/${clanId}/relations`,
          label: t`Tra cứu quan hệ`,
          hint: t`Tổ tiên, anh em, con cháu một người.`,
          icon: <IconTree className={ic} />,
        });
      }
    }
    // "Lịch": Sự kiện + Lịch âm dương (hai tab), về sau thêm tab "Dịp lễ".
    const lichItem = hubItem("lich");
    if (lichItem) topItems.push(lichItem);
    // "Thiệp": thiết kế và gửi thiệp (Tết, Vu Lan, Trung thu, Noel…), thiệp đã gửi và thiệp khoe gia phả.
    const thiepItem = hubItem("thiep");
    if (thiepItem) topItems.push(thiepItem);
    // "Hôm nay" đã gộp thành một thẻ ở ĐẦU trang Tổng quan; `/today` (link trong email, push) chuyển hướng về đó.
    sections.push({
      id: "clan-core",
      label: clan.name,
      hint: t`Những mục dùng hằng ngày.`,
      items: topItems,
      // Gập được (mặc định mở). Vẫn an toàn: nhóm chứa trang đang xem luôn tự mở (xem
      // useCollapsedSections), nên gập rồi bấm vào Cây / Danh bạ thì nhóm mở lại, không ai lạc.
      defaultOpen: true,
    });

    // ─── Hai nhóm gộp của dòng họ ──────────────────────────────────
    // Trước đây năm nhóm (Cộng đồng, Văn hoá & Tưởng niệm, Tài chính, Cập nhật & Công cụ, Quản trị
    // dòng họ) làm menu dài và rời rạc; gộp thành hai nhóm theo việc người ta đến để làm:
    //   1. "Cộng đồng & Di sản": nội dung của dòng họ (tin, bản đồ, ký ức, di sản, mộ phần, quỹ).
    //   2. "Công cụ & Quản trị": việc cần làm, công cụ và quản lý dòng họ (thành viên, liên kết, cài đặt).
    const communityItems: DrawerItem[] = [];
    if (isMember && feat("board")) {
      communityItems.push({
        to: `/clans/${clanId}/board`,
        label: t`Bảng tin`,
        hint: t`Tin tức, tin vui, thông báo chung của họ.`,
        icon: <IconSparkles className={ic} />,
      });
    }
    const dongGopItem = hubItem("dong-gop");
    if (dongGopItem) communityItems.push(dongGopItem);
    const banDo = hubItem("ban-do");
    if (banDo) communityItems.push(banDo);
    for (const key of ["ky-uc", "di-san", "quy"] as const) {
      const it = hubItem(key);
      if (it) communityItems.push(it);
    }
    if (communityItems.length) {
      sections.push({
        id: "clan-community",
        label: t`Cộng đồng & Di sản`,
        hint: t`Tin tức, tư liệu, ký ức và nơi chốn của dòng họ.`,
        items: communityItems,
        defaultOpen: true,
      });
    }

    const workItems: DrawerItem[] = [];
    // MỘT nhóm "Công cụ & Quản trị" cho gọn: mục QUẢN TRỊ dòng họ (chỉ admin) đứng trước, rồi việc cần làm, tra cứu,
    // nhập & dọn dữ liệu (trước đây là trang "Công cụ" trung gian, giờ trải thẳng ở đây). Mục chỉ người sửa được thì chỉ
    // người sửa được mới thấy; mục quản trị chỉ admin.
    if (isAdmin) {
      workItems.push({
        to: `/clans/${clanId}/members`,
        label: t`Cấp quyền gia phả`,
        hint: t`Mời người, đổi vai trò.`,
        icon: <IconUserPlus className={ic} />,
      });
      if (feat("inlaws")) {
        workItems.push({
          to: `/clans/${clanId}/inlaws`,
          label: t`Liên kết dòng họ`,
          hint: t`Nối thông gia, họ hàng giữa các họ.`,
          icon: <IconLink className={ic} />,
          badge: pendingInlawCount > 0 ? pendingInlawCount : undefined,
        });
      }
      // Chia sẻ & Mã QR: Liên kết & QR · QR cá nhân. (GEDCOM/CSV nằm trong Dữ liệu › Nhập / xuất.)
      const chiaSe = hubItem("chia-se");
      if (chiaSe) workItems.push(chiaSe);
      // Cài đặt dòng họ: Chung (hiển thị, quyền xem, xuất nhập) + Sổ gia phả (thông tin, lời nói đầu…).
      const caiDat = hubItem("cai-dat");
      if (caiDat) workItems.push(caiDat);
      workItems.push({
        to: `/clans/${clanId}/ket-noi-ai`,
        label: t`Kết nối AI`,
        hint: t`Cho Claude, ChatGPT… làm việc với gia phả; xem và thu hồi kết nối.`,
        icon: <IconSparkles className={ic} />,
      });
    }
    // Dữ liệu: Cần bổ sung (app dò chỗ thiếu) · Nhập Excel · Gộp trùng · Nhật ký. Badge = số việc cần bổ sung.
    const duLieu = hubItem("du-lieu", {
      badge: todoCount > 0 ? formatBadge(todoCount) : undefined,
    });
    if (duLieu) workItems.push(duLieu);
    if (workItems.length) {
      sections.push({
        id: "clan-work",
        label: t`Công cụ & Quản trị`,
        hint: t`Việc cần làm, tra cứu, nhập & dọn dữ liệu, quản lý dòng họ.`,
        items: workItems,
        // Có việc / liên kết đang chờ thì badge phải thấy; còn không, Cài đặt dòng họ vẫn là mục hay
        // tìm (xem nhiều thứ tư trong một dòng họ) — nên mặc định mở.
        defaultOpen: true,
      });
    }
  }

  // ─── Quản trị hệ thống (chỉ platform admin) ──────────────────────
  // Gom MỌI chức năng của admin hệ thống vào MỘT nhóm riêng, đặt DƯỚI CÙNG menu: tách khỏi nhóm
  // "Chung" (dành cho mọi người) để không lẫn vào việc hằng ngày. Gập được và mặc định gập; khi
  // đang ở một trang quản trị thì nhóm tự mở (xem useCollapsedSections).
  if (profile?.is_platform_admin) {
    // CHỈ MỘT mục dẫn vào trang hub /admin: mọi màn quản trị đã có đủ ở đó (lưới các màn kèm mô tả), liệt
    // kê lại hết ở menu trái chỉ làm menu dài thêm. Mục không có `end` nên mọi trang con /admin/* vẫn làm
    // nó sáng.
    sections.push({
      id: "platform-admin",
      label: t`Quản trị hệ thống`,
      items: [
        {
          to: "/admin",
          label: t`Mở trang quản trị`,
          icon: <IconShield className={ic} />,
        },
      ],
      collapsible: false,
    });
  }

  return sections;
}

/** Trang "Tất cả tính năng" của một dòng họ: mọi mục ngoài sáu mục lõi, gom theo nhóm. */
export function menuHubPath(clanId: string): string {
  return `/clans/${clanId}/menu`;
}

/**
 * Menu trái rút gọn: CHỈ nhóm lõi của dòng họ (Tổng quan, Cây, Danh bạ, Tra cứu quan hệ, Sự kiện, Hôm nay)
 * + một mục "Tất cả tính năng" mở trang hub chứa các mục còn lại. Thứ tự menu trái: Gia phả → Chung → Quản trị
 * hệ thống (hai nhóm sau ở lại menu trái, không đưa vào hub). Menu trước đây dài ~25 mục, trên điện thoại
 * phải cuộn mới thấy cuối; trang hub thì nhóm theo việc, mỗi ô một icon, dễ nhìn và dễ tìm hơn.
 *
 * Mục hub mang badge TỔNG của các nhóm đã gập vào (việc cần làm, liên kết chờ…) — badge giấu trong
 * trang con là badge vô dụng. Ngoài dòng họ (không có nhóm lõi) thì giữ nguyên danh sách đầy đủ.
 */
export function toDrawerSections(
  sections: DrawerSection[],
  clanId: string | undefined,
): DrawerSection[] {
  const core = sections.find((x) => x.id === "clan-core");
  if (!clanId || !core) return sections;
  // Hai nhóm GIỮ Ở MENU TRÁI, không đưa vào hub: "Chung" (Dòng họ của tôi, Thông báo, Trợ giúp, Sổ tay…, dành
  // cho mọi người) đặt ngay dưới nhóm Gia phả; "Quản trị hệ thống" (chỉ admin nền tảng) dưới cùng.
  const general = sections.filter((x) => x.id === "global");
  const dgp = sections.filter((x) => x.id === "dai-gia-pha");
  const admin = sections.filter((x) => x.id === "platform-admin");
  const rest = sections.filter(
    (x) =>
      x.id !== "clan-core" &&
      x.id !== "global" &&
      x.id !== "dai-gia-pha" &&
      x.id !== "platform-admin",
  );
  // Cộng giá trị THẬT của badge (số, hoặc chuỗi như "12"/"99+"), không đếm mỗi badge chuỗi là 1.
  const badge = rest.reduce(
    (n, sec) =>
      n +
      sec.items.reduce((m, i) => {
        const b = i.badge;
        return (
          m +
          (typeof b === "number"
            ? b
            : typeof b === "string"
              ? parseInt(b, 10) || 1
              : 0)
        );
      }, 0),
    0,
  );
  return [
    {
      ...core,
      items: [
        ...core.items,
        {
          to: menuHubPath(clanId),
          label: t`Tất cả tính năng`,
          icon: <IconGrid className="h-5 w-5" />,
          badge: badge > 0 ? formatBadge(badge) : undefined,
          // `/clans` (danh sách dòng họ) là tiền tố của mọi trang dòng họ, nên KHÔNG đưa vào: nếu không thì mọi trang đều làm mục hub sáng.
          alsoActive: rest
            .flatMap((sec) =>
              sec.items.flatMap((i) => [
                i.to.split("?")[0],
                ...(i.alsoActive ?? []),
              ]),
            )
            .filter((p) => p !== "/clans"),
        },
      ],
    },
    ...general,
    ...dgp,
    ...admin,
  ];
}
