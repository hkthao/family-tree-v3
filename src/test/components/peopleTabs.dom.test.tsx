/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  MemoryRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { ToastProvider } from "@/components/Toast";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import Kinship from "@/pages/clan/Kinship";
import People from "@/pages/clan/People";
import Relations from "@/pages/clan/Relations";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/queries/relations", () => ({
  getRelationsData: vi.fn().mockResolvedValue({ persons: [], families: [] }),
}));
vi.mock("@/pages/clan/Kinship", () => ({
  default: () => <Navigate to="/clans/c1/people?view=kinship" replace />,
  KinshipContent: () => <div>Chọn hai người</div>,
}));

vi.mock("@/lib/queries/persons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/queries/persons")>()),
  listPersons: vi.fn().mockResolvedValue({
    rows: [{ id: "p1", full_name: "Nguyễn Văn Thử", gender: "M", generation: 1 }],
    total: 1,
  }),
}));

function Probe() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output>
        {pathname}
        {search}
      </output>
      <button onClick={() => navigate(-1)}>Back</button>
    </>
  );
}

function renderAt(page: string, role: "viewer" | "editor" = "viewer") {
  const clan = {
    id: "c1",
    name: "Họ Nguyễn",
    myRole: role,
    isPlatformAdmin: false,
  } as ClanDetail;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
      <ConfirmDialogProvider>
        <MemoryRouter initialEntries={[`/clans/c1/${page}`]}>
          <Routes>
            <Route
              path="/clans/:clanId"
              element={<Outlet context={{ clan }} />}
            >
              <Route
                path="relations"
                element={
                  <>
                    <Relations />
                    <Probe />
                  </>
                }
              />
              <Route path="kinship" element={<><Kinship /><Probe /></>} />
              <Route
                path="people"
                element={
                  <>
                    <People />
                    <Probe />
                  </>
                }
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </ConfirmDialogProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

it("mở trang Quan hệ và dòng dõi riêng, chia hai tab và giữ ?p", async () => {
  renderAt("relations?p=person-1");
  expect(
    screen.getByRole("heading", { name: "Quan hệ và dòng dõi" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("navigation", { name: "Breadcrumb" }),
  ).toBeInTheDocument();
  for (const link of screen.getAllByRole("link", { name: "Họ Nguyễn" })) {
    expect(link).toHaveAttribute("href", "/clans/c1");
  }
  expect(screen.getByText(/Chọn một người để xem tổ tiên/)).toBeInTheDocument();
  expect(
    await screen.findByText("Chưa có ai trong dòng họ"),
  ).toBeInTheDocument();
  expect(screen.getAllByRole("tab").map((el) => el.textContent)).toEqual([
    "Quan hệ",
    "Bậc thang",
  ]);
  expect(screen.getByRole("tab", { name: "Quan hệ" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    /^\/clans\/c1\/relations\?p=person-1$/,
  );
});

it("giữ người được chọn từ Danh bạ khi quay lại tab Quan hệ", async () => {
  renderAt("people?view=relations&p=person-1");
  expect(screen.getAllByRole("tab").map((el) => el.textContent)).toEqual([
    "Danh sách",
    "Quan hệ",
    "Bậc thang",
    "Xưng hô",
  ]);
  expect(screen.getByRole("tab", { name: "Quan hệ" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.queryByRole("heading", { name: "Danh bạ" })).not.toBeInTheDocument();
  expect(document.querySelector("output")).toHaveTextContent(
    "/clans/c1/people?view=relations&p=person-1",
  );
  fireEvent.click(screen.getByRole("tab", { name: "Xưng hô" }));
  expect(screen.getByText("Chọn hai người")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(
    await screen.findByText("Chưa có ai trong dòng họ"),
  ).toBeInTheDocument();
  expect(document.querySelector("output")).toHaveTextContent(
    "/clans/c1/people?view=relations&p=person-1",
  );
});

it("đặt hàng tab ngay dưới thanh trên ở cả bốn tab Danh bạ", () => {
  for (const path of ["people", "people?view=relations", "people?view=ladder", "people?view=kinship"]) {
    const { unmount } = renderAt(path);
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(screen.queryByRole("heading", { name: "Danh bạ" })).not.toBeInTheDocument();
    unmount();
  }
});

it.each(["kinship", "people?view=kinship"])(
  "mở đúng tab Xưng hô từ %s",
  (path) => {
    renderAt(path);
    expect(screen.getByRole("tab", { name: "Xưng hô" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  },
);

it("giữ tìm kiếm và các tuỳ chọn danh sách trong ngăn kéo", async () => {
  renderAt("people");
  expect(screen.getByRole("tab", { name: "Danh sách" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const search = screen.getByRole("searchbox", { name: "Tìm theo tên" });
  fireEvent.change(search, { target: { value: "Nguyễn" } });
  expect(search).toHaveValue("Nguyễn");
  fireEvent.click(screen.getByRole("button", { name: "Bộ lọc & tuỳ chọn" }));
  expect(screen.getByRole("dialog", { name: "Bộ lọc & tuỳ chọn" })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Sắp xếp" })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Cách xem" })).toBeInTheDocument();
  expect(screen.getByRole("searchbox", { name: "Tìm theo tên" })).toHaveValue("Nguyễn");
  expect(screen.queryByRole("button", { name: "Chọn" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Đổi chi" })).not.toBeInTheDocument();
});

it("luôn hiện checkbox cho biên tập viên và chỉ hiện thanh thao tác sau khi chọn", async () => {
  renderAt("people", "editor");
  expect((await screen.findAllByRole("checkbox")).length).toBeGreaterThan(0);
  expect(screen.queryByText(/Đã chọn/)).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  expect(screen.getByText(/Đã chọn 1 \/ 1/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Bỏ chọn" })).toBeInTheDocument();
});
