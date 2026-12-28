/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from "vitest";

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes, useLocation } from "react-router-dom";

import ClanHub, { LegacyHubRedirect } from "@/pages/clan/ClanHub";
import { clanAccess, clanHubs, findHubByLegacyPath, visibleHubTabs } from "@/lib/clanHubs";
import type { ClanDetail } from "@/lib/queries/clan-detail";

// Trang thật nặng (truy vấn, nhiều thẻ); ở đây chỉ cần biết vỏ nhúng đúng trang và đổi tab đúng.
vi.mock("@/pages/clan/Events", () => ({ default: () => <div>TRANG-SU-KIEN</div> }));
vi.mock("@/pages/clan/GoodDays", () => ({ default: () => <div>TRANG-AM-DUONG</div> }));

vi.mock("@/pages/clan/RestingPlaces", () => ({ default: () => <div>DANH-SACH-MO</div> }));
vi.mock("@/pages/clan/Cemeteries", () => ({ default: () => <div>DANH-SACH-CO-SO</div> }));

const base = {
  id: "c1",
  name: "Họ Nguyễn",
  myRole: "admin",
  isPlatformAdmin: false,
  disabled_features: [] as string[],
  public_show_tree: true,
  share_sections: ["events", "graves", "heritage"],
  kind: "family",
};
const mk = (over: Record<string, unknown> = {}) => ({ ...base, ...over }) as unknown as ClanDetail;

function Probe() {
  const l = useLocation();
  return <div data-testid="loc">{l.pathname + l.search + l.hash}</div>;
}

function renderAt(url: string, clan: ClanDetail = mk()) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/clans/:clanId" element={<Outlet context={{ clan }} />}>
          <Route index element={<Probe />} />
          <Route path="events" element={<><ClanHub hub="lich" /><Probe /></>} />
          <Route path="xem-ngay" element={<LegacyHubRedirect legacyPath="xem-ngay" />} />
          <Route path="heritage" element={<><ClanHub hub="di-san" /><Probe /></>} />
          <Route path="graves/cemeteries" element={<LegacyHubRedirect legacyPath="graves/cemeteries" />} />
          <Route path="todo" element={<LegacyHubRedirect legacyPath="todo" />} />
          <Route path="du-lieu" element={<Probe />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("clanHubs: khai báo", () => {
  it("không trùng id tab trong một mục, không trùng địa chỉ con cũ giữa các mục", () => {
    const hubs = clanHubs();
    const legacy = hubs.flatMap((h) => h.tabs.map((x) => x.legacyPath));
    expect(new Set(legacy).size).toBe(legacy.length);
    for (const h of hubs) {
      const ids = h.tabs.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("địa chỉ của mục = địa chỉ cũ của tab đầu (link và ô Thao tác nhanh đã ghim không hỏng), trừ mục Dữ liệu và Thiệp (mới)", () => {
    for (const h of clanHubs()) {
      if (h.key === "du-lieu" || h.key === "thiep" || h.key === "lich") continue;
      expect(h.tabs[0].legacyPath).toBe(h.path);
    }
  });

  it("mọi địa chỉ con cũ đã gộp tìm ra đúng mục và tab", () => {
    expect(findHubByLegacyPath("xem-ngay")).toMatchObject({ hub: { key: "lich" }, tab: { id: "am-duong" } });
    expect(findHubByLegacyPath("graves")).toMatchObject({ hub: { key: "di-san" }, tab: { id: "mo-phan" } });
    expect(findHubByLegacyPath("honor")).toMatchObject({ hub: { key: "quy" }, tab: { id: "bang-vang" } });
    expect(findHubByLegacyPath("dip-le-da-gui")).toMatchObject({ hub: { key: "thiep" }, tab: { id: "danh-sach" } });
    expect(findHubByLegacyPath("todo")).toMatchObject({ hub: { key: "du-lieu" }, tab: { id: "can-bo-sung" } });
    expect(findHubByLegacyPath("branches")).toMatchObject({ hub: { key: "cai-dat" }, tab: { id: "chi" } });
    expect(findHubByLegacyPath("so-gia-pha")).toMatchObject({ hub: { key: "cai-dat" }, tab: { id: "so-gia-pha" } });
    expect(findHubByLegacyPath("khong-co")).toBeNull();
  });
});

describe("clanHubs: quyền xem theo tab", () => {
  const tabsOf = (key: string, clan: ClanDetail) =>
    visibleHubTabs(clanHubs().find((h) => h.key === key)!, clanAccess(clan)).map((x) => x.id);

  it("tính năng bị tắt thì ẩn tab; tắt hết thì mục không còn tab nào", () => {
    expect(tabsOf("ky-uc", mk())).toEqual(["phong-ky-uc", "anh-ghep"]);
    expect(tabsOf("ky-uc", mk({ disabled_features: ["mosaic"] }))).toEqual(["phong-ky-uc"]);
    expect(tabsOf("ky-uc", mk({ disabled_features: ["mosaic", "memory_room"] }))).toEqual([]);
  });

  it("người ngoài họ chỉ thấy phần dòng họ chia sẻ công khai", () => {
    const outsider = mk({ myRole: null, share_sections: ["events"] });
    expect(tabsOf("lich", outsider)).toEqual(["su-kien"]);
    expect(tabsOf("di-san", outsider)).toEqual([]);
    expect(tabsOf("du-lieu", outsider)).toEqual([]);
  });

  it("dòng họ lịch sử không có tab Câu chuyện và ảnh", () => {
    expect(tabsOf("dong-gop", mk({ kind: "historical" }))).toEqual(["de-xuat"]);
  });

  it("chỉ editor, admin và quản trị hệ thống thấy hàng chờ Đề xuất sửa", () => {
    expect(tabsOf("dong-gop", mk({ myRole: "viewer" }))).toEqual(["cau-chuyen"]);
    expect(tabsOf("dong-gop", mk({ myRole: "editor" }))).toEqual(["cau-chuyen", "de-xuat"]);
    expect(tabsOf("dong-gop", mk({ myRole: null, isPlatformAdmin: true }))).toEqual(["cau-chuyen", "de-xuat"]);
    expect(tabsOf("dong-gop", mk({ myRole: null }))).toEqual([]);
    expect(findHubByLegacyPath("contributions")).toMatchObject({ tab: { id: "de-xuat" } });
  });

  it("cài đặt chỉ admin", () => {
    expect(tabsOf("cai-dat", mk())).toEqual(["chung", "so-gia-pha", "chi"]);
    expect(tabsOf("cai-dat", mk({ myRole: "editor" }))).toEqual([]);
  });
});

describe("LegacyHubRedirect", () => {
  it("địa chỉ cũ chuyển sang mục mới, giữ tham số và #hash", () => {
    renderAt("/clans/c1/xem-ngay?thang=2#top");
    expect(screen.getByTestId("loc").textContent).toBe("/clans/c1/events?thang=2&muc=am-duong#top");
  });

  it("link cơ sở cũ mở đúng tab, giữ bộ lọc và cho quay lại danh sách mộ", async () => {
    renderAt("/clans/c1/graves/cemeteries?q=Phúc");
    expect(await screen.findByText("DANH-SACH-CO-SO")).toBeTruthy();
    expect(screen.getByTestId("loc").textContent).toBe("/clans/c1/heritage?q=Ph%C3%BAc&muc=co-so-an-tang");
    expect(screen.getByRole("tab", { name: "Cơ sở an táng" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "Mộ phần" }));
    expect(await screen.findByText("DANH-SACH-MO")).toBeTruthy();
  });

  it("tab thuộc mục có địa chỉ riêng (Dữ liệu) chuyển sang địa chỉ mới", () => {
    renderAt("/clans/c1/todo?loai=missing_parents");
    expect(screen.getByTestId("loc").textContent).toBe("/clans/c1/du-lieu?loai=missing_parents&muc=can-bo-sung");
  });
});

describe("ClanHub", () => {
  it("mặc định mở tab đầu, đổi tab bằng hàng tab và ghi vào ?muc=", async () => {
    renderAt("/clans/c1/events");
    expect(await screen.findByText("TRANG-AM-DUONG")).toBeTruthy();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((x) => x.textContent)).toEqual(["Lịch", "Sự kiện & tiện ích"]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");

    fireEvent.click(tabs[1]);
    expect(await screen.findByText("TRANG-SU-KIEN")).toBeTruthy();
    expect(screen.getByTestId("loc").textContent).toBe("/clans/c1/events?muc=su-kien");
  });

  it("?muc= trỏ tab không xem được thì rơi về tab đầu", async () => {
    renderAt("/clans/c1/events?muc=khong-co");
    expect(await screen.findByText("TRANG-AM-DUONG")).toBeTruthy();
  });

  it("không còn tab nào xem được thì về Tổng quan", () => {
    const hidden = mk({ myRole: null, share_sections: [] });
    renderAt("/clans/c1/events", hidden);
    expect(screen.getByTestId("loc").textContent).toBe("/clans/c1");
  });
});

describe("tìm kiếm toàn cục với mục gộp", () => {
  it("mỗi tab là một kết quả dẫn thẳng tới tab; tên cũ vẫn tìm ra đúng chỗ mới", async () => {
    const { buildSections } = await import("@/lib/navModel");
    const { filterEntries, menuSearchEntries } = await import("@/lib/globalSearchStatic");
    const entries = menuSearchEntries(buildSections("c1", mk(), null, 0, 0, 0));
    const top = (q: string) => filterEntries(entries, q, 3).map((e) => `${e.title} → ${e.to}`);

    expect(top("quan he")[0]).toBe("Quan hệ và dòng dõi → /clans/c1/relations");
    expect(top("tra cuu xung ho")[0]).toBe("Danh bạ › Xưng hô → /clans/c1/people?view=kinship");
    expect(top("thiep khoe")).toContain("Thiệp → /clans/c1/thiep");
    expect(top("nhat ky")[0]).toBe("Dữ liệu › Nhật ký → /clans/c1/du-lieu?muc=nhat-ky");
    expect(top("viec can lam")[0]).toBe("Dữ liệu › Cần bổ sung → /clans/c1/du-lieu?muc=can-bo-sung");
    expect(top("su kien")).toContain("Lịch › Sự kiện & tiện ích → /clans/c1/events?muc=su-kien");
    expect(top("xem ngay")[0]).toBe("Lịch › Lịch → /clans/c1/events?muc=am-duong");
    expect(top("tro cot")[0]).toBe("Di sản & mộ phần › Mộ phần → /clans/c1/heritage?muc=mo-phan");
    expect(top("bang vang")[0]).toBe("Quỹ & công đức › Bảng vàng → /clans/c1/fund?muc=bang-vang");
    expect(top("qr ca nhan")[0]).toBe("Chia sẻ & Mã QR › QR cá nhân → /clans/c1/chia-se?muc=qr-ca-nhan");
    expect(top("trung tam chia se")[0]).toBe("Chia sẻ & Mã QR › Liên kết & QR → /clans/c1/chia-se?muc=lien-ket");
    expect(top("dong thoi gian")[0]).toBe("Bản đồ & dòng thời gian › Dòng thời gian → /clans/c1/map?muc=dong-thoi-gian");
    // Không còn kết quả nào trỏ tới địa chỉ cũ đã chuyển hướng.
    for (const e of entries) {
      expect(e.to).not.toMatch(/\/(xem-ngay|todo|import|merge|audit|graves|honor|mosaics|contributions|so-gia-pha|branches|qr-export|timeline)(\?|$)/);
    }
  });
});
