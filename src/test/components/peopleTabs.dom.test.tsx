/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  MemoryRouter,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/Toast";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import Kinship from "@/pages/clan/Kinship";
import People from "@/pages/clan/People";
import Relations from "@/pages/clan/Relations";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/queries/relations", () => ({
  getRelationsData: vi.fn().mockResolvedValue({ persons: [], families: [] }),
}));
vi.mock("@/pages/clan/Kinship", async (original) => ({
  ...(await original<typeof import("@/pages/clan/Kinship")>()),
  KinshipContent: () => <div>Chọn hai người</div>,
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

function renderAt(page: string) {
  const clan = {
    id: "c1",
    name: "Họ Nguyễn",
    myRole: "viewer",
    isPlatformAdmin: false,
  } as ClanDetail;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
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
              <Route path="kinship" element={<Kinship />} />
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
  expect(screen.getByRole("status")).toHaveTextContent(
    "/clans/c1/people?view=relations&p=person-1",
  );
  fireEvent.click(screen.getByRole("tab", { name: "Xưng hô" }));
  expect(screen.getByText("Chọn hai người")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(
    await screen.findByText("Chưa có ai trong dòng họ"),
  ).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(
    "/clans/c1/people?view=relations&p=person-1",
  );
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
