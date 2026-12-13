/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { EmptyTreeActions } from "@/components/EmptyTreeActions";
import { PanelHost } from "@/components/panel/PanelHost";
import type { ClanDetail } from "@/lib/queries/clan-detail";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/pages/clan/NewPerson", () => ({
  NewPersonForm: ({ firstRoot, onDone }: {
    firstRoot: boolean;
    onDone: (id: string) => void;
  }) => (
    <button onClick={() => onDone("root-1")}>
      {firstRoot ? "Lưu Thuỷ tổ" : "Lưu người"}
    </button>
  ),
}));
vi.mock("@/components/QuickAddSheet", () => ({
  QuickAddSheet: ({ embedded, personId, onClose }: {
    embedded: boolean;
    personId: string;
    onClose: () => void;
  }) => (
    <button onClick={onClose}>
      {embedded ? `Thêm người thân của ${personId}` : "Ngăn kéo riêng"}
    </button>
  ),
}));

function LocationProbe() {
  const { search } = useLocation();
  return <output>{search}</output>;
}

function renderAt(path: string, myRole: ClanDetail["myRole"]) {
  const clan = { id: "c1", myRole, isPlatformAdmin: false } as ClanDetail;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ConfirmDialogProvider>
        <MemoryRouter initialEntries={[path]}>
          {myRole === "editor" && <EmptyTreeActions clanId={clan.id} />}
          <PanelHost clan={clan} />
          <LocationProbe />
        </MemoryRouter>
      </ConfirmDialogProvider>
    </QueryClientProvider>,
  );
}

it("lưu Thuỷ tổ rồi mở form người thân trong chính ngăn đang mở", async () => {
  renderAt("/clans/c1/tree", "editor");
  expect(screen.getByRole("link", { name: "Nhập / xuất" })).toHaveAttribute(
    "href", "/clans/c1/du-lieu?muc=nhap-xuat",
  );
  fireEvent.click(screen.getByRole("link", { name: "Thêm Thuỷ tổ" }));
  const panel = screen.getByRole("dialog");
  fireEvent.click(await screen.findByRole("button", { name: "Lưu Thuỷ tổ" }));
  expect(screen.getByRole("dialog")).toBe(panel);
  expect(screen.getByRole("status")).toHaveTextContent("panel=tree-start");
  fireEvent.click(screen.getByRole("button", { name: "Thêm người thân của root-1" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("khách chỉ xem không mở được form từ URL trực tiếp", () => {
  renderAt("/clans/c1/tree?panel=tree-start", "viewer");
  expect(screen.queryByRole("dialog")).toBeNull();
});
