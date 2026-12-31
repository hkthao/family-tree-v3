/** @vitest-environment jsdom */
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";
import { DESKTOP_QUERY } from "@/hooks/useMediaQuery";
import { track } from "@/lib/analytics";
import { clanHubs } from "@/lib/clanHubs";
import { getPageGuide, pageGuideIntro, type GuideOptions, type GuidePage } from "@/lib/pageGuide";

import { announcementGuideTabs } from "@/lib/pageGuide/general";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => vi.unstubAllGlobals());

const peopleTabs = [
  { id: "people", label: "Danh sách" },
  { id: "relations", label: "Quan hệ" },
  { id: "ladder", label: "Bậc thang" },
  { id: "kinship", label: "Xưng hô" },
];

function guide({
  page = "people",
  tab = "people",
  tabs = peopleTabs,
  options,
}: {
  page?: GuidePage;
  tab?: string;
  tabs?: readonly { id: string; label: string }[];
  options?: GuideOptions;
} = {}) {
  return (
    <MemoryRouter>
      <ConfirmDialogProvider>
        <PageHeader
          icon={null}
          title="Tiêu đề trang"
          description=""
          helpLink={<PageGuide page={page} tab={tab} tabs={tabs} options={options} />}
        />
      </ConfirmDialogProvider>
    </MemoryRouter>
  );
}

function openGuide() {
  const trigger = screen.getByRole("button", { name: "Xem hướng dẫn" });
  trigger.focus();
  fireEvent.click(trigger);
  return {
    trigger,
    dialog: within(screen.getByRole("dialog", { name: "Hướng dẫn" })),
  };
}

it("mở sẵn mục đang xem và cho đọc mục khác ngay trong bảng", async () => {
  const { rerender } = render(guide());
  const { trigger, dialog } = openGuide();
  expect(dialog.getByRole("heading", { name: "Trang này dùng để làm gì?" })).toBeInTheDocument();
  expect(dialog.getByRole("heading", { name: "Các mục trong trang" })).toBeInTheDocument();
  for (const { label } of peopleTabs) {
    expect(dialog.getByRole("button", { name: label })).toBeInTheDocument();
  }
  const list = dialog.getByRole("region", { name: "Danh sách" });
  expect(list.querySelector("ol")).toBeInTheDocument();
  expect(within(list).getByText(/Gõ tên vào ô tìm/)).toBeInTheDocument();
  expect(dialog.queryByText(/nút nổi/)).toBeNull();
  expect(track).toHaveBeenCalledWith(
    "page_guide_opened",
    { page: "people", tab: "people" },
    { omitPageContext: true },
  );

  fireEvent.click(dialog.getByRole("button", { name: "Xưng hô" }));
  expect(dialog.getByText(/Đổi chỗ/)).toBeInTheDocument();
  expect(dialog.getByRole("link", { name: "Tra cứu xưng hô" })).toBeInTheDocument();
  expect(dialog.getByRole("button", { name: /Xem video hướng dẫn/ })).toBeInTheDocument();
  expect(dialog.queryByText(/Gõ tên vào ô tìm/)).toBeNull();
  expect(trigger).toHaveAttribute("aria-expanded", "true");

  rerender(guide({ tab: "relations" }));
  expect(dialog.getByRole("region", { name: "Quan hệ" })).toBeInTheDocument();
  expect(dialog.queryByText(/Đổi chỗ/)).toBeNull();

  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  const reopened = within(screen.getByRole("dialog", { name: "Hướng dẫn" }));
  expect(reopened.getByRole("button", { name: "Quan hệ" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

it("chỉ liệt kê mục được truyền vào và cập nhật các việc theo quyền", () => {
  const tabs = peopleTabs.slice(0, 1);
  const { rerender } = render(guide({ tabs }));
  const { dialog } = openGuide();
  expect(dialog.queryByRole("button", { name: "Xưng hô" })).toBeNull();
  expect(dialog.queryByText(/nút nổi/)).toBeNull();

  rerender(guide({ tabs, options: { canEdit: true } }));
  expect(dialog.getByText(/nút nổi/)).toBeInTheDocument();

  rerender(guide({ tabs, options: { canEdit: true, hasSelection: true } }));
  expect(dialog.queryByText(/nút nổi/)).toBeNull();
  expect(dialog.getByText(/Đổi chi \/ quản lý chi/)).toBeInTheDocument();
});

it("giữ riêng quyền nhập, xuất và khả năng khôi phục", () => {
  const tabs = [
    { id: "nhap-xuat", label: "Nhập / xuất" },
    { id: "nhat-ky", label: "Nhật ký" },
  ];
  const props = { page: "du-lieu", tab: "nhap-xuat", tabs } as const;
  const { rerender } = render(guide({ ...props, options: { canExport: true } }));
  const { dialog } = openGuide();
  expect(dialog.getByText(/Xuất CSV/)).toBeInTheDocument();
  expect(dialog.queryByText(/Tải file mẫu/)).toBeNull();
  expect(dialog.queryByRole("button", { name: /Xem video hướng dẫn/ })).toBeNull();

  rerender(guide({ ...props, options: { canEdit: true } }));
  expect(dialog.queryByText(/Xuất CSV/)).toBeNull();
  expect(dialog.getByText(/Tải file mẫu/)).toBeInTheDocument();
  fireEvent.click(dialog.getByRole("button", { name: "Nhật ký" }));
  expect(dialog.queryByText("Khôi phục một thay đổi")).toBeNull();

  rerender(guide({ ...props, tab: "nhat-ky", options: { canEdit: true, canRestore: true } }));
  expect(dialog.getByText("Khôi phục một thay đổi")).toBeInTheDocument();
});

it("mở hướng dẫn theo cách xem trên trang Quan hệ và dòng dõi", () => {
  const tabs = [
    { id: "table", label: "Quan hệ" },
    { id: "ladder", label: "Bậc thang" },
  ];
  const { rerender } = render(guide({ page: "relations", tab: "table", tabs }));
  const { dialog } = openGuide();
  expect(within(dialog.getByRole("region", { name: "Quan hệ" })).getByText(/Tải PDF/))
    .toBeInTheDocument();

  rerender(guide({ page: "relations", tab: "ladder", tabs }));
  expect(within(dialog.getByRole("region", { name: "Bậc thang" })).getByText(/Đi lên theo/))
    .toBeInTheDocument();
});

it("chỉ hiện thao tác Lịch theo quyền và hướng dẫn đủ cách xem lịch âm dương", () => {
  const tabs = [
    { id: "su-kien", label: "Sự kiện" },
    { id: "am-duong", label: "Lịch âm dương" },
  ];
  const props = { page: "lich", tab: "su-kien", tabs } as const;
  const { rerender } = render(guide({ ...props, tabs: tabs.slice(0, 1) }));
  const { dialog } = openGuide();
  expect(dialog.queryByRole("button", { name: "Lịch âm dương" })).toBeNull();
  expect(dialog.queryByText(/Thêm sự kiện/)).toBeNull();
  expect(dialog.queryByText(/Tải file .ics/)).toBeNull();

  rerender(guide({ ...props, options: { isMember: true } }));
  expect(dialog.getByText(/Tải file .ics/)).toBeInTheDocument();
  expect(dialog.queryByText(/Thêm sự kiện/)).toBeNull();

  rerender(guide({ ...props, options: { isMember: true, canEdit: true } }));
  expect(dialog.getByText("“Thêm sự kiện”").closest("li")).toHaveTextContent(
    "Bấm nút nổi “Thêm sự kiện” ở góc dưới bên phải màn hình",
  );

  fireEvent.click(dialog.getByRole("button", { name: "Lịch âm dương" }));
  expect(dialog.getByText(/hai đầu hàng chọn tháng và năm/)).toBeInTheDocument();
  expect(dialog.getByText(/Bấm vào ô ngày cần xem/)).toBeInTheDocument();
  expect(dialog.queryByRole("button", { name: /Xem video hướng dẫn/ })).toBeNull();
});

it("hiện ngay các bước cho Thiệp mà không cần danh sách mục", () => {
  render(guide({
    page: "thiep",
    tab: "danh-sach",
    tabs: [{ id: "danh-sach", label: "Danh sách thiệp" }],
  }));
  const { dialog } = openGuide();
  expect(dialog.queryByRole("heading", { name: "Các mục trong trang" })).toBeNull();
  expect(dialog.queryByRole("button", { name: "Danh sách thiệp" })).toBeNull();
  expect(dialog.getByRole("heading", { name: "Tạo thiệp mới" })).toBeInTheDocument();
  expect(dialog.getByText(/Sao chép link/)).toBeInTheDocument();
});

it("có hướng dẫn cho mọi mục đã khai báo trong các trang gộp", () => {
  for (const hub of clanHubs()) {
    expect(pageGuideIntro(hub.key)).toBeTruthy();
    for (const { id } of hub.tabs) {
      const content = getPageGuide(hub.key, id, {
        canEdit: true,
        isAdmin: true,
        isMember: true,
        canExport: true,
      });
      expect(content?.summary).toBeTruthy();
      expect(content?.tasks.length).toBeGreaterThan(0);
    }
  }
});

it("chỉ hướng dẫn đăng bài và duyệt bài khi có đúng quyền", () => {
  const props = { page: "board", tab: "main", tabs: [{ id: "main", label: "Bảng tin" }] } as const;
  const { rerender } = render(guide(props));
  const { dialog } = openGuide();
  expect(dialog.getByText(/Gõ vài chữ/)).toBeInTheDocument();
  expect(dialog.queryByText(/Đăng bài mới/)).toBeNull();
  expect(dialog.queryByText(/Bấm một bài có nhãn/)).toBeNull();

  rerender(guide({ ...props, options: { isMember: true, canModerate: true } }));
  expect(dialog.getByText(/Đăng bài mới/)).toBeInTheDocument();
  expect(dialog.getByText(/Bấm một bài có nhãn/)).toBeInTheDocument();
});

it("chỉ hiện các cách xem Đại gia phả được cung cấp và ẩn việc thêm với khách", () => {
  const props = {
    page: "community",
    tab: "cay",
    tabs: [{ id: "cay", label: "Cây" }, { id: "danhba", label: "Danh bạ" }],
  } as const;
  const { rerender } = render(guide(props));
  const { dialog } = openGuide();
  expect(dialog.getByRole("button", { name: "Danh bạ" })).toBeInTheDocument();
  expect(dialog.queryByRole("button", { name: "Hàng chờ xử lý" })).toBeNull();
  expect(dialog.queryByText(/Bắt đầu nhánh mới/)).toBeNull();
  rerender(guide({ ...props, options: { canEdit: true } }));
  expect(dialog.getByText(/Bắt đầu nhánh mới/)).toBeInTheDocument();
});

it("mở hướng dẫn khớp danh mục địa giới đang xem", () => {
  render(guide({
    page: "admin-danh-muc-dia-gioi",
    tab: "wards",
    tabs: [{ id: "provinces", label: "Tỉnh / Thành" }, { id: "wards", label: "Xã / Phường" }],
  }));
  const { dialog } = openGuide();
  expect(dialog.getByRole("region", { name: "Xã / Phường" })).toHaveTextContent("Tìm xã hoặc phường");
  expect(dialog.queryByRole("region", { name: "Tỉnh / Thành" })).toBeNull();
});

it("mở hướng dẫn đố vui với thứ tự và nhãn của các bước chọn chơi", () => {
  render(guide({ page: "do-vui", tab: "main", tabs: [{ id: "main", label: "" }], options: { isMember: true } }));
  const { dialog } = openGuide();
  const steps = dialog.getAllByRole("list")[0];
  const text = steps.textContent ?? "";
  expect(text).toMatch(/Xưng hô theo miền.*Mảng câu hỏi.*Cách chơi.*Chơi ngay.*Chia sẻ/s);
  expect(dialog.getByText("“Điểm theo mảng”")).toBeInTheDocument();
  expect(dialog.getByText("“Khoe điểm”")).toBeInTheDocument();
  expect(track).toHaveBeenCalledWith(
    "page_guide_opened",
    { page: "do-vui", tab: "main" },
    { omitPageContext: true },
  );
});

it("hiện hướng dẫn đố vui ở cột rộng và báo điều kiện chơi cho khách", () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === DESKTOP_QUERY || query === "(min-width: 1200px)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(guide({ page: "do-vui", tab: "main", tabs: [{ id: "main", label: "" }] }));
  const sidebar = screen.getByRole("complementary", { name: "Hướng dẫn" });
  expect(sidebar).toHaveAttribute("data-home-side", "open");
  expect(sidebar).toHaveTextContent("Bạn cần là thành viên dòng họ để chơi.");
  expect(sidebar).not.toHaveTextContent("Khoe điểm");
  expect(screen.queryByRole("button", { name: "Xem hướng dẫn" })).toBeNull();
});

it("nhớ cột đã thu gọn và giữ cột khi URL mở bảng sửa", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === DESKTOP_QUERY || query === "(min-width: 1200px)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  function fixture() {
    return (
      <MemoryRouter>
        <ConfirmDialogProvider>
          <PageHeader
            icon={null}
            title="Bảng tin"
            description="Tin của dòng họ."
            helpLink={<PageGuide page="board" />}
          />
          <Link to="?panel=board-new">Mở bảng soạn</Link>
        </ConfirmDialogProvider>
      </MemoryRouter>
    );
  }

  const first = render(fixture());
  expect(screen.getByRole("complementary", { name: "Hướng dẫn" }))
    .toHaveAttribute("data-home-side", "open");
  fireEvent.click(screen.getByRole("button", { name: "Thu gọn cột hướng dẫn" }));
  first.unmount();

  render(fixture());
  const collapsed = screen.getByRole("button", { name: "Mở cột hướng dẫn" });
  expect(collapsed).toHaveAttribute("data-home-side", "closed");
  fireEvent.click(collapsed);
  fireEvent.click(screen.getByRole("link", { name: "Mở bảng soạn" }));
  await waitFor(() => expect(screen.getByRole("complementary", { name: "Hướng dẫn" })).toBeInTheDocument());
  expect(screen.queryByRole("button", { name: "Xem hướng dẫn" })).toBeNull();
});

it.each([
  ["thong-bao-cap-nhat", "announcements"],
  ["thong-bao-cap-nhat", "changelog"],
  ["thong-bao-chi-tiet", "main"],
  ["tro-giup", "docs"],
  ["tro-giup", "videos"],
  ["tro-giup-bai-viet", "main"],
  ["so-tay", "main"],
  ["so-tay-bai-viet", "main"],
  ["podcast", "main"],
  ["gop-y", "main"],
  ["chinh-sach-dieu-khoan", "privacy"],
  ["chinh-sach-dieu-khoan", "terms"],
] as const)("có hướng dẫn Chung cho %s / %s", (page, tab) => {
  expect(pageGuideIntro(page)).toBeTruthy();
  const content = getPageGuide(page, tab, {});
  expect(content?.summary).toBeTruthy();
  expect(content?.tasks.length).toBeGreaterThan(0);
  expect(content?.tasks.every(({ steps }) => steps.length > 0)).toBe(true);
});

it("khách xem Có gì mới chỉ thấy cách tra và đọc cập nhật", () => {
  const tabs = announcementGuideTabs();
  const props = { page: "thong-bao-cap-nhat", tab: "changelog" } as const;
  const { rerender } = render(guide({ ...props, tabs: tabs.slice(1) }));
  const { dialog } = openGuide();
  expect(dialog.getByText(/Bấm dòng có tên bản cập nhật/)).toBeInTheDocument();
  expect(dialog.queryByRole("button", { name: "Thông báo" })).toBeNull();
  expect(dialog.queryByText(/Chỉ chưa đọc/)).toBeNull();

  rerender(guide({ ...props, tabs, options: { isMember: true } }));
  fireEvent.click(dialog.getByRole("button", { name: "Thông báo" }));
  expect(dialog.getByText(/Chỉ chưa đọc/)).toBeInTheDocument();
  expect(dialog.getByText(/Đánh dấu tất cả đã đọc/)).toBeInTheDocument();
});

it("cho khách đọc và chia sẻ bài Sổ tay, chỉ hướng dẫn lưu khi đã đăng nhập", () => {
  const props = {
    page: "so-tay-bai-viet",
    tab: "main",
    tabs: [{ id: "main", label: "" }],
  } as const;
  const { rerender } = render(guide(props));
  const { dialog } = openGuide();
  expect(dialog.getAllByText("“Chia sẻ”")[0]).toBeInTheDocument();
  expect(dialog.queryByText("Lưu bài đang đọc")).toBeNull();

  rerender(guide({ ...props, options: { isMember: true } }));
  expect(dialog.getByText("Lưu bài đang đọc")).toBeInTheDocument();
});

it("hướng dẫn tìm người phụ trách ngay trong danh sách dòng họ", () => {
  render(guide({
    page: "admin-dong-ho",
    tab: "main",
    tabs: [{ id: "main", label: "" }],
  }));
  const { dialog } = openGuide();
  expect(dialog.getByText(/hình người dưới tên dòng họ/)).toBeInTheDocument();
});

it("tô đậm nhãn và trình bày các lựa chọn dưới bước gửi góp ý", () => {
  render(guide({
    page: "gop-y",
    tab: "main",
    tabs: [{ id: "main", label: "" }],
  }));
  const { dialog } = openGuide();
  const label = dialog.getByText("“Loại phản hồi”", { selector: "strong" });
  expect(label).toHaveClass("bg-muted", "font-bold");
  expect(label.closest("ol")).toBeInTheDocument();
  const choices = label.closest("li")?.querySelector("ul");
  expect(choices?.children).toHaveLength(4);
  expect(choices).toHaveTextContent("“Câu hỏi”");
  expect(choices).toHaveTextContent("“Khác”");
  expect(dialog.getByText(/người phụ trách chưa xem/).closest("li"))
    .toHaveTextContent("“Chờ xem”");
  expect(dialog.getByText(/Góp ý đã xoá không lấy lại được/)).toBeInTheDocument();
});

it("hướng dẫn quản trị hình nền Bậc thang theo luồng xem và sửa", () => {
  const guide = getPageGuide("admin-diem-bac-thang", "main", {});
  expect(guide?.tasks.map((entry) => entry.title)).toEqual([
    "Tìm và mở hình nền",
    "Thêm hình nền",
    "Chấm và sửa vị trí từng bậc",
    "Ẩn hoặc xoá hình nền",
  ]);
  expect(guide?.tasks[2].steps.join(" ")).toContain("“Dán toạ độ”");
});
