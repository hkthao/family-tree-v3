/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { act, render, renderHook, screen } from "@testing-library/react";

import { MemoryRouter } from "react-router-dom";

import { AppDrawer } from "@/components/AppDrawer";
import { filterHubGroups, useHubGroups } from "@/hooks/useHubGroups";
import { menuSearchEntries } from "@/lib/globalSearchStatic";
import { buildQuickCatalog } from "@/lib/quickCatalog";
import { useNavSections } from "@/hooks/useNavSections";
import {
  buildSections,
  isItemActive,
  isTabActive,
  useCollapsedSections,
  sectionBadge,
  sectionHasPath,
  toDrawerSections,
  menuHubPath,
  type DrawerSection,
} from "@/lib/navModel";
import { ADMIN_SCREENS, adminPath, pathForLegacyTab } from "@/lib/adminScreens";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import type { MyProfile } from "@/lib/queries/profile";

vi.mock("@/components/AppVersion", () => ({ AppVersion: () => null }));
vi.mock("@/hooks/useNavSections", () => ({ useNavSections: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/lib/auth-actions", () => ({ signOutAndClearCache: vi.fn() }));

/**
 * Menu là thứ người dùng gặp mọi lúc, và nó vỡ theo kiểu im lặng: một
 * mục hiện nhầm cho người không có quyền, một nhóm gập nuốt mất badge,
 * hay khu quản trị lẫn vào menu thường. Mấy ca dưới đây canh đúng những
 * kiểu đó.
 */

const clan = {
  id: "c1",
  name: "Họ Nguyễn",
  myRole: "admin",
  isPlatformAdmin: false,
  disabled_features: [],
  public_show_tree: true,
  share_sections: ["events", "graves", "heritage"],
} as unknown as ClanDetail;

const admin = { is_platform_admin: true } as unknown as MyProfile;
const normal = { is_platform_admin: false } as unknown as MyProfile;

const build = (
  opts: {
    clan?: ClanDetail | null;
    profile?: MyProfile | null;
    todo?: number;
    contrib?: number;
    inlaw?: number;
  } = {},
) =>
  buildSections(
    opts.clan === null ? undefined : "c1",
    opts.clan === undefined ? clan : opts.clan,
    opts.profile ?? normal,
    opts.contrib ?? 0,
    opts.inlaw ?? 0,
    opts.todo ?? 0,
  );

it("menu Đại gia phả hiển thị link Xem lại hướng dẫn", () => {
  const sections = build({ profile: admin });
  vi.mocked(useNavSections).mockReturnValue({
    profile: admin,
    sections,
    drawerSections: toDrawerSections(sections, undefined),
    clanId: undefined,
    clan: undefined,
  });
  render(
    <MemoryRouter initialEntries={["/dai-gia-pha"]}>
      <AppDrawer open onClose={() => {}} />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("link", { name: "Xem lại hướng dẫn" }),
  ).toHaveAttribute("href", "/dai-gia-pha/bat-dau");
});

const ids = (sections: DrawerSection[]) => sections.map((s) => s.id);

describe("buildSections — nhóm Quản trị hệ thống", () => {
  it("nhóm Chung không còn mục quản trị nào", () => {
    const global = build({ profile: admin }).find((x) => x.id === "global")!;
    expect(global.items.filter((i) => i.to.startsWith("/admin"))).toHaveLength(
      0,
    );
  });

  it("admin thấy MỘT nhóm quản trị hệ thống chỉ có MỘT mục dẫn vào trang hub /admin (các màn con đã nằm ở hub)", () => {
    const group = build({ profile: admin }).find(
      (x) => x.id === "platform-admin",
    )!;
    expect(group).toBeDefined();
    expect(group.items.map((i) => i.to)).toEqual(["/admin"]);
    // Không liệt kê lại từng màn quản trị ở menu trái.
    for (const sc of ADMIN_SCREENS)
      expect(group.items.map((i) => i.to)).not.toContain(adminPath(sc.slug));
  });

  it("mục quản trị sáng ở mọi trang con /admin/*", () => {
    const group = build({ profile: admin }).find(
      (x) => x.id === "platform-admin",
    )!;
    expect(sectionHasPath(group, "/admin")).toBe(true);
    expect(sectionHasPath(group, "/admin/nguoi-dung")).toBe(true);
    expect(sectionHasPath(group, "/clans")).toBe(false);
  });

  it("nhóm quản trị nằm DƯỚI CÙNG, kể cả khi đang ở trong một dòng họ", () => {
    for (const withClan of [undefined, { clan: clan }]) {
      const all = ids(build({ profile: admin, ...(withClan ?? {}) }));
      expect(all[all.length - 1]).toBe("platform-admin");
    }
  });

  it("nhóm quản trị gập được như các nhóm khác, mặc định gập", () => {
    const group = build({ profile: admin }).find(
      (x) => x.id === "platform-admin",
    )!;
    expect(group.collapsible).not.toBe(false);
    expect(group.defaultOpen).toBe(false);
  });

  it("nhóm Chung gập được và mặc định mở", () => {
    const global = build().find((x) => x.id === "global")!;
    expect(global.collapsible).not.toBe(false);
    expect(global.defaultOpen).toBe(true);
  });

  it("người thường không thấy nhóm quản trị", () => {
    expect(ids(build({ profile: normal }))).not.toContain("platform-admin");
    const all = build({ profile: normal }).flatMap((x) =>
      x.items.map((i) => i.to),
    );
    expect(all.some((t) => t.startsWith("/admin"))).toBe(false);
  });
});

describe("buildSections — nhóm của dòng họ", () => {
  it("nhóm lõi của dòng họ gập được, mặc định mở", () => {
    const core = build().find((s) => s.id === "clan-core")!;
    expect(core.collapsible).not.toBe(false);
    expect(core.defaultOpen).toBe(true);
    expect(core.items.map((i) => i.label)).toEqual([
      "Tổng quan",
      "Cây gia phả",
      "Danh bạ",
      "Quan hệ và dòng dõi",
      "Lịch",
      "Thiệp",
    ]); // "Hôm nay" đã gộp thành thẻ ở đầu Tổng quan
  });

  it("tìm và ghim Tra cứu quan hệ theo địa chỉ riêng", () => {
    const sections = build();
    const to = "/clans/c1/relations";
    vi.mocked(useNavSections).mockReturnValue({
      profile: normal,
      sections,
      drawerSections: toDrawerSections(sections, "c1"),
      clanId: "c1",
      clan,
    });
    const { result } = renderHook(useHubGroups);
    expect(filterHubGroups(result.current, "to tien").flatMap((s) => s.tiles.map((i) => i.to))).toEqual([to]);
    expect(menuSearchEntries(sections).filter((i) => i.keywords?.includes("tổ tiên")))
      .toEqual([expect.objectContaining({ to, title: "Quan hệ và dòng dõi" })]);
    expect(buildQuickCatalog(sections, { clan, canEdit: true, isMember: true }).filter((i) => i.key === "relations"))
      .toEqual([expect.objectContaining({ to, label: "Quan hệ và dòng dõi", core: true })]);
  });

  it.each([
    ["relations?p=person-1", "Danh bạ", "Tổng quan"],
    ["people?view=relations&p=person-1", "Danh bạ", "Tổng quan"],
  ])("menu sáng đúng khi mở %s", (path, active, inactive) => {
    const sections = build();
    vi.mocked(useNavSections).mockReturnValue({
      profile: normal,
      sections,
      drawerSections: toDrawerSections(sections, "c1"),
      clanId: "c1",
      clan,
    });
    render(
      <MemoryRouter initialEntries={[`/clans/c1/${path}`]}>
        <AppDrawer open onClose={() => {}} />
      </MemoryRouter>,
    );
    // Nhóm Đại gia phả cũng có mục "Danh bạ": lấy link đầu (của dòng họ, đứng trên).
    // /relations không còn mục riêng: Danh bạ sáng nhờ alsoActive (đổi lớp, không có aria-current của NavLink).
    expect(screen.getAllByRole("link", { name: active })[0]).toHaveClass("text-primary");
    expect(screen.getAllByRole("link", { name: inactive })[0]).not.toHaveClass("text-primary");
    expect(screen.getByRole("link", { name: "Tất cả tính năng" })).not.toHaveClass("border-primary");
  });

  it("gom tính năng thành bốn nhóm theo việc người dùng cần làm", () => {
    const groups = build().filter((s) => s.id.startsWith("clan-") && s.id !== "clan-core");
    expect(groups.map((s) => [s.label, s.items.map((i) => i.label)])).toEqual([
      ["Tin và đóng góp", ["Bảng tin", "Đóng góp"]],
      ["Ảnh và di sản", ["Ảnh & ký ức", "Di sản & mộ phần", "Bản đồ & dòng thời gian"]],
      ["Công đức", ["Quỹ & công đức"]],
      ["Quản lý họ", ["Cấp quyền gia phả", "Liên kết dòng họ", "Chia sẻ & Mã QR", "Cài đặt dòng họ", "Sổ gia phả", "Kết nối AI", "Dữ liệu"]],
    ]);
    const book = groups[3].items.find((i) => i.label === "Sổ gia phả");
    expect(book?.to).toBe("/clans/c1/settings?muc=so-gia-pha");
  });

  it("trang 'Công cụ' trung gian đã bỏ: công cụ trải thẳng vào MỘT nhóm 'Công cụ & Quản trị'", () => {
    const s = build();
    expect(s.flatMap((x) => x.items.map((i) => i.to))).not.toContain(
      "/clans/c1/tools",
    );
    // Không còn nhóm công cụ riêng — gộp một nhóm cho gọn.
    expect(ids(s)).not.toContain("clan-tools-lookup");
    expect(ids(s)).not.toContain("clan-tools-data");
    const work = s.find((x) => x.id === "clan-work")!;
    // Mục QUẢN TRỊ (chỉ admin) đứng trước, rồi tới việc cần làm và các công cụ.
    expect(work.items.map((i) => i.label)).toEqual([
      "Cấp quyền gia phả",
      "Liên kết dòng họ",
      "Chia sẻ & Mã QR",
      "Cài đặt dòng họ",
      "Sổ gia phả",
      "Kết nối AI",
      "Dữ liệu",
    ]);
    for (const it of work.items) expect(it.hint).toBeTruthy(); // mô tả cho trang hub
  });

  it("người chỉ xem thấy mục Dữ liệu với tab Cần bổ sung / Nhật ký nhưng KHÔNG thấy nhập & gộp trùng", () => {
    const viewer = { ...clan, myRole: "viewer" } as unknown as ClanDetail;
    const items = build({ clan: viewer }).find(
      (x) => x.id === "clan-work",
    )!.items;
    expect(items.map((i) => i.label)).toEqual(["Dữ liệu"]);
    expect(items[0].tabs!.map((tab) => tab.id)).toEqual([
      "can-bo-sung",
      "thong-ke",
      "nhat-ky",
    ]);
    // Người ngoài (không phải thành viên) không có công cụ nào.
    const outsider = { ...clan, myRole: null } as unknown as ClanDetail;
    expect(ids(build({ clan: outsider }))).not.toContain("clan-work");
  });

  it("người biên tập (không phải admin) thấy nhập & dọn dữ liệu nhưng không thấy mục quản trị", () => {
    const editor = { ...clan, myRole: "editor" } as unknown as ClanDetail;
    const items = build({ clan: editor }).find(
      (x) => x.id === "clan-work",
    )!.items;
    const du = items.find((i) => i.label === "Dữ liệu")!;
    expect(du.tabs!.map((tab) => tab.id)).toEqual([
      "can-bo-sung",
      "thong-ke",
      "nhap-xuat",
      "nhat-ky",
    ]);
    expect(items.map((i) => i.label)).not.toContain("Cài đặt dòng họ");
  });

  it("Đóng góp là MỘT mục gộp hai tab (câu chuyện và ảnh, đề xuất sửa), không còn hai mục rời", () => {
    const community = build().find((x) => x.id === "clan-community")!;
    const dg = community.items.filter((i) => /Đóng góp/.test(i.label));
    expect(dg).toHaveLength(1);
    expect(dg[0].tabs!.map((tab) => tab.id)).toEqual(["cau-chuyen", "de-xuat"]);
    expect(dg[0].to).toBe("/clans/c1/dong-gop");
  });

  it("badge việc cần làm và liên kết chờ nằm trong nhóm Công cụ & Quản trị", () => {
    const work = build({ todo: 3, inlaw: 2 }).find(
      (s) => s.id === "clan-work",
    )!;
    const byLabel = (l: string) => work.items.find((i) => i.label === l)!;
    expect(byLabel("Dữ liệu").badge).toBeTruthy();
    expect(byLabel("Liên kết dòng họ").badge).toBe(2);
  });

  it("nhóm Chung xếp theo lượt dùng thật (Umami 90 ngày)", () => {
    // Danh sách dòng họ 193 · Thông báo 88 · Trợ giúp 36 · Sổ tay 30. Người thường chưa thấy "Đại gia phả" (đang dựng cây cơ bản).
    const global = build().find((s) => s.id === "global")!;
    expect(global.items.slice(0, 4).map((i) => i.label)).toEqual([
      "Dòng họ của tôi",
      "Thông báo & cập nhật",
      "Trợ giúp",
      "Sổ tay Văn hoá",
    ]);
  });

  it("Đại gia phả: nhóm menu riêng (gập được), ai cũng thấy", () => {
    const dgp = (profile?: MyProfile | null) =>
      build({ profile }).find((s) => s.id === "dai-gia-pha");
    expect(dgp()).toBeDefined();
    const g = dgp(admin)!;
    expect(g.label).toBe("Đại gia phả");
    expect(g.collapsible).not.toBe(false);
    expect(g.items.map((i) => i.label)).toEqual([
      "Cây",
      "Danh bạ",
      "Các nhánh",
      "Bảng hoạt động",
      "Thông báo",
      "Hàng chờ xử lý",
      "Xem lại hướng dẫn",
    ]);
    // Các cách xem dùng ?xem=… và hướng dẫn có route riêng.
    expect(g.items.map((i) => i.to)).toEqual([
      "/dai-gia-pha?xem=cay",
      "/dai-gia-pha?xem=danhba",
      "/dai-gia-pha?xem=nhanh",
      "/dai-gia-pha?xem=hoatdong",
      "/dai-gia-pha?xem=thongbao",
      "/dai-gia-pha?xem=xuly",
      "/dai-gia-pha/bat-dau",
    ]);
    // không còn mục "Đại gia phả" lẻ trong nhóm Chung
    expect(
      build({ profile: admin })
        .find((s) => s.id === "global")!
        .items.map((i) => i.label),
    ).not.toContain("Đại gia phả");
  });

  it("mục con Đại gia phả sáng đúng theo ?xem= (vắng = Cây)", () => {
    const at = (search: string) => (to: string) =>
      isItemActive(to, { pathname: "/dai-gia-pha", search }, true);
    expect(at("")("/dai-gia-pha?xem=cay")).toBe(true);
    expect(at("")("/dai-gia-pha?xem=danhba")).toBe(false);
    expect(at("?xem=danhba")("/dai-gia-pha?xem=danhba")).toBe(true);
    expect(at("?xem=danhba")("/dai-gia-pha?xem=cay")).toBe(false);
    expect(at("?xem=cay&p=abc")("/dai-gia-pha?xem=cay")).toBe(true);
  });

  it("menu trái ẩn Cây, Danh bạ và Lịch với khách khi không chia sẻ", () => {
    const outsider = { ...clan, myRole: null, public_show_tree: false, share_sections: [] } as ClanDetail;
    const drawer = toDrawerSections(build({ clan: outsider }), "c1");
    expect(drawer[0].items.map((i) => i.label)).toEqual(["Tổng quan", "Tất cả tính năng"]);
  });

  it("Góp ý là một mục trong menu, không còn là nút lẫn ở chân drawer", () => {
    const global = build().find((s) => s.id === "global")!;
    const fb = global.items.find((i) => /Góp ý/.test(i.label));
    expect(fb?.label).toMatch(/Góp ý/);
    // Bấm vào mở trang danh sách góp ý (đủ thêm/xem/sửa/xoá), không còn mở hộp thoại.
    expect(fb?.to).toBe("/gop-y");
  });

  it("người chỉ xem không thấy các mục quản trị dòng họ", () => {
    const viewer = { ...clan, myRole: "viewer" } as unknown as ClanDetail;
    const work = build({ clan: viewer }).find((x) => x.id === "clan-work")!;
    const labels = work.items.map((i) => i.label);
    for (const adminOnly of [
      "Cấp quyền gia phả",
      "Liên kết dòng họ",
      "Xuất QR cá nhân",
      "Xuất / nhập dữ liệu",
      "Chia sẻ",
      "Cài đặt dòng họ",
      "Sổ gia phả",
      "Kết nối AI",
    ]) {
      expect(labels).not.toContain(adminOnly);
    }
  });

  it("không ở trong dòng họ nào thì chỉ có nhóm Chung", () => {
    expect(ids(build({ clan: null }))).toEqual(["global", "dai-gia-pha"]);
  });
});

describe("sectionHasPath", () => {
  const section: DrawerSection = {
    id: "s",
    label: "S",
    items: [
      { to: "/clans/c1/fund", label: "Quỹ", icon: null },
      { to: "/clans/c1", label: "Tổng quan", icon: null, end: true },
    ],
  };

  it("mở nhóm chứa trang đang xem, kể cả trang con", () => {
    expect(sectionHasPath(section, "/clans/c1/fund")).toBe(true);
    expect(sectionHasPath(section, "/clans/c1/fund/123")).toBe(true);
  });

  it("mục `end` chỉ khớp đúng đường dẫn đó", () => {
    expect(sectionHasPath(section, "/clans/c1")).toBe(true);
    // "/clans/c1/people" KHÔNG được kéo nhóm này mở ra vì mục Tổng quan.
    const onlyEnd: DrawerSection = { ...section, items: [section.items[1]] };
    expect(sectionHasPath(onlyEnd, "/clans/c1/people")).toBe(false);
  });

  it("bỏ qua query string của mục quản trị", () => {
    const tabs: DrawerSection = {
      id: "t",
      label: "T",
      items: [{ to: "/admin?tab=users", label: "Người dùng", icon: null }],
    };
    expect(sectionHasPath(tabs, "/admin")).toBe(true);
  });
});

describe("sectionBadge", () => {
  it("cộng badge của các mục để hiện ra ngoài khi nhóm đang gập", () => {
    expect(
      sectionBadge({
        id: "x",
        label: "X",
        items: [
          { to: "/a", label: "A", icon: null, badge: 2 },
          { to: "/b", label: "B", icon: null, badge: 3 },
          { to: "/c", label: "C", icon: null },
        ],
      }),
    ).toBe(5);
  });

  it("không có việc gì thì không hiện badge rỗng", () => {
    expect(
      sectionBadge({
        id: "x",
        label: "X",
        items: [{ to: "/a", label: "A", icon: null }],
      }),
    ).toBeUndefined();
  });
});

describe("isItemActive", () => {
  const loc = (pathname: string, search: string) => ({ pathname, search });

  it("chỉ MỘT mục quản trị sáng, dù NavLink bảo mục nào cũng active", () => {
    // Lỗi đã lọt ra production: năm mục cùng trỏ /admin nên NavLink nói
    // "active" cho cả năm, menu đỏ rực. Kết luận của NavLink (tham số
    // cuối) phải bị BỎ QUA với mục có query.
    const here = loc("/admin", "?tab=users");
    expect(isItemActive("/admin?tab=users", here, true)).toBe(true);
    expect(isItemActive("/admin?tab=clans", here, true)).toBe(false);
    expect(isItemActive("/admin?tab=health", here, true)).toBe(false);
  });

  it("mục không có query thì tin NavLink", () => {
    const here = loc("/clans/c1/tree", "");
    expect(isItemActive("/clans/c1/tree", here, true)).toBe(true);
    expect(isItemActive("/clans/c1/people", here, false)).toBe(false);
  });

  it("khu quản trị không có ?tab thì không mục nào sáng nhầm", () => {
    const bare = loc("/admin", "");
    expect(isItemActive("/admin?tab=users", bare, true)).toBe(false);
  });
});

describe("isTabActive", () => {
  const loc = (pathname: string, search: string) => ({ pathname, search });

  it("đúng MỘT tab quản trị sáng, không phải cả bốn", () => {
    expect(isTabActive("/admin?tab=users", loc("/admin", "?tab=users"))).toBe(
      true,
    );
    expect(isTabActive("/admin?tab=clans", loc("/admin", "?tab=users"))).toBe(
      false,
    );
  });

  it("mục không có query thì để NavLink tự lo", () => {
    expect(isTabActive("/clans", loc("/clans", ""))).toBe(false);
  });
});

describe("useCollapsedSections", () => {
  const closed: DrawerSection = {
    id: "clan-money",
    label: "Tài chính",
    defaultOpen: false,
    items: [{ to: "/clans/c1/fund", label: "Quỹ họ", icon: null }],
  };
  const open: DrawerSection = {
    id: "clan-community",
    label: "Cộng đồng",
    defaultOpen: true,
    items: [{ to: "/clans/c1/board", label: "Bảng tin", icon: null }],
  };

  beforeEach(() => localStorage.clear());

  it("nhóm mặc định đóng thì cú bấm ĐẦU TIÊN phải mở nó ra", () => {
    // Ca này từng sai thật: bản đầu lưu 'tập đang gập', nhóm mặc định
    // đóng không nằm trong tập nên bấm lại đưa nó vào tập — người dùng
    // bấm mãi mà nhóm vẫn đóng.
    const { result } = renderHook(() => useCollapsedSections("/clans/c1"));
    expect(result.current.isOpen(closed)).toBe(false);
    act(() => result.current.toggle(closed));
    expect(result.current.isOpen(closed)).toBe(true);
    act(() => result.current.toggle(closed));
    expect(result.current.isOpen(closed)).toBe(false);
  });

  it("nhóm mặc định mở thì bấm một cái là đóng", () => {
    const { result } = renderHook(() => useCollapsedSections("/clans/c1"));
    expect(result.current.isOpen(open)).toBe(true);
    act(() => result.current.toggle(open));
    expect(result.current.isOpen(open)).toBe(false);
  });

  it("nhớ lựa chọn qua lần mở app sau", () => {
    const first = renderHook(() => useCollapsedSections("/clans/c1"));
    act(() => first.result.current.toggle(closed));
    first.unmount();

    const second = renderHook(() => useCollapsedSections("/clans/c1"));
    expect(second.result.current.isOpen(closed)).toBe(true);
  });

  it("đang xem trang trong nhóm thì nhóm tự mở, kể cả khi lần trước đã gập", () => {
    // Gập từ trước (đã lưu), rồi VÀO một trang của nhóm đó → nhóm mở để menu còn sáng chỗ đang xem.
    localStorage.setItem(
      "drawer:sections",
      JSON.stringify({ "clan-money": false }),
    );
    const { result } = renderHook(() => useCollapsedSections("/clans/c1/fund"));
    expect(result.current.isOpen(closed)).toBe(true);
  });

  it("bấm gập nhóm chứa trang đang xem thì gập THẬT (không bị luật tự mở nuốt mất)", () => {
    const core: DrawerSection = {
      id: "clan-core",
      label: "Họ Hồ",
      defaultOpen: true,
      items: [
        { to: "/clans/c1", label: "Tổng quan", icon: null, end: true },
        { to: "/clans/c1/tree", label: "Cây gia phả", icon: null },
      ],
    };
    const { result } = renderHook(() => useCollapsedSections("/clans/c1"));
    expect(result.current.isOpen(core)).toBe(true);
    act(() => result.current.toggle(core));
    expect(result.current.isOpen(core)).toBe(false);
    act(() => result.current.toggle(core));
    expect(result.current.isOpen(core)).toBe(true);
  });

  it("đã gập thủ công mà chuyển sang trang khác trong nhóm thì nhóm tự mở lại", () => {
    const core: DrawerSection = {
      id: "clan-core",
      label: "Họ Hồ",
      defaultOpen: true,
      items: [
        { to: "/clans/c1", label: "Tổng quan", icon: null, end: true },
        { to: "/clans/c1/tree", label: "Cây gia phả", icon: null },
      ],
    };
    const { result, rerender } = renderHook(
      ({ p }) => useCollapsedSections(p),
      {
        initialProps: { p: "/clans/c1" },
      },
    );
    act(() => result.current.toggle(core));
    expect(result.current.isOpen(core)).toBe(false);
    rerender({ p: "/clans/c1/tree" });
    expect(result.current.isOpen(core)).toBe(true);
  });

  it("nhóm không gập được thì luôn mở", () => {
    const { result } = renderHook(() => useCollapsedSections("/x"));
    const core: DrawerSection = {
      id: "clan-core",
      label: "Họ",
      collapsible: false,
      items: [{ to: "/clans/c1", label: "Tổng quan", icon: null }],
    };
    act(() => result.current.toggle(core));
    expect(result.current.isOpen(core)).toBe(true);
  });

  it("localStorage rác không làm sập menu", () => {
    localStorage.setItem("drawer:sections", "{{hỏng");
    const { result } = renderHook(() => useCollapsedSections("/x"));
    expect(result.current.isOpen(open)).toBe(true);
  });
});

describe("pathForLegacyTab", () => {
  /**
   * Link `/admin?tab=users` đã nằm trong bookmark và trong tin nhắn
   * ("xem giúp anh cái này"). Bỏ thẳng là người ta bấm vào gặp trang
   * trống mà không hiểu vì sao.
   */
  it("đổi tab cũ sang đường dẫn mới", () => {
    expect(pathForLegacyTab("users")).toBe("/admin/nguoi-dung");
  });

  it("mọi màn đều có lối về từ tab cũ — không bỏ sót màn nào", () => {
    for (const s of ADMIN_SCREENS) {
      expect(pathForLegacyTab(s.legacyTab)).toBe(adminPath(s.slug));
    }
  });

  it("tab lạ hoặc thiếu tab thì trả null để nơi gọi tự quyết", () => {
    expect(pathForLegacyTab("khong-co")).toBeNull();
    expect(pathForLegacyTab(null)).toBeNull();
  });

  it("slug không trùng nhau", () => {
    const slugs = ADMIN_SCREENS.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

const lastItem = (d: DrawerSection[]) => d[0].items[d[0].items.length - 1]; // mục hub: cuối nhóm lõi

describe("menu trái rút gọn + trang hub", () => {
  it("menu trái: nhóm lõi (+ mục 'Tất cả tính năng') rồi tới nhóm Chung", () => {
    const sections = build({ todo: 3, inlaw: 2 });
    const drawer = toDrawerSections(sections, "c1");
    expect(drawer.map((x) => x.id)).toEqual(["clan-core", "global", "dai-gia-pha"]); // người thường
    expect(drawer[0].id).toBe("clan-core");
    const core = sections.find((x) => x.id === "clan-core")!;
    expect(drawer[0].items).toHaveLength(core.items.length); // bỏ "Quan hệ và dòng dõi", thêm "Tất cả tính năng"
    expect(drawer[0].items[drawer[0].items.length - 1]?.to).toBe(
      menuHubPath("c1"),
    );
  });

  it("mục hub mang badge TỔNG của các nhóm đã gập vào (việc cần làm + liên kết chờ)", () => {
    const hub = lastItem(toDrawerSections(build({ todo: 3, inlaw: 2 }), "c1"));
    expect(hub.badge).toBe("5");
    expect(lastItem(toDrawerSections(build(), "c1")).badge).toBeUndefined();
  });

  it("mọi mục đã gập vào hub vẫn tới được qua hub: mục hub sáng khi đang ở trang con của nó", () => {
    const sections = build();
    const hub = lastItem(toDrawerSections(sections, "c1"));
    expect(hub.alsoActive).toContain("/clans/c1/graves");
    expect(hub.alsoActive).toContain("/clans/c1/settings");
    expect(
      isItemActive(
        hub.to,
        { pathname: "/clans/c1/graves/x", search: "" },
        false,
        hub.alsoActive,
      ),
    ).toBe(true);
    expect(
      isItemActive(
        hub.to,
        { pathname: "/clans/c1/tree", search: "" },
        false,
        hub.alsoActive,
      ),
    ).toBe(false);
  });

  it("thứ tự menu trái: Gia phả → Chung → Quản trị hệ thống; Chung và Quản trị không bị tính vào hub", () => {
    const sections = build({ profile: admin, todo: 3 });
    const drawer = toDrawerSections(sections, "c1");
    // "Đại gia phả" (chỉ admin thấy khi chưa mở cho mọi người) là nhóm của menu trái, đứng sau "Chung", không bị tính vào hub.
    expect(drawer.map((x) => x.id)).toEqual([
      "clan-core",
      "global",
      "dai-gia-pha",
      "platform-admin",
    ]);
    const hub = lastItem(drawer);
    expect(hub.alsoActive?.some((p) => p.startsWith("/admin"))).toBe(false);
    expect(hub.alsoActive).not.toContain("/announcements");
    expect(hub.alsoActive).not.toContain("/docs");
    // người thường không có nhóm quản trị
    expect(
      toDrawerSections(build({ profile: normal }), "c1").map((x) => x.id),
    ).toEqual(["clan-core", "global", "dai-gia-pha"]);
  });

  it("ngoài dòng họ (không có nhóm lõi) thì giữ nguyên danh sách đầy đủ", () => {
    const sections = build({ clan: null });
    expect(toDrawerSections(sections, undefined)).toBe(sections);
  });

  it("không mất mục nào: mục của hub + lõi = toàn bộ mục của buildSections", () => {
    const sections = build({ profile: admin });
    const all = sections.flatMap((x) => x.items.map((i) => i.to)).sort();
    const drawer = toDrawerSections(sections, "c1");
    const inDrawer = drawer
      .flatMap((x) => x.items.map((i) => i.to))
      .filter((p) => p !== menuHubPath("c1"));
    const inHub = sections
      .filter(
        (x) =>
          !["clan-core", "global", "dai-gia-pha", "platform-admin"].includes(
            x.id,
          ),
      )
      .flatMap((x) => x.items.map((i) => i.to));
    // "Quan hệ và dòng dõi" mở qua tab của Danh bạ nên không nằm trong menu.
    expect([...inDrawer, ...inHub, "/clans/c1/relations"].sort()).toEqual(all);
  });
});
