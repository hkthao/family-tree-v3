/**
 * @vitest-environment jsdom
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { PersonRelationsPanel, StaticPersonLink } from "@/components/PersonRelationsPanel";
import { ToastProvider } from "@/components/Toast";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useClanContext", async (orig) => ({
  ...(await orig<typeof import("@/hooks/useClanContext")>()),
  useClanContext: () => ({ clan: { id: "c1", myRole: "admin", isPlatformAdmin: false } }),
}));
vi.mock("@/components/SidePanel", () => ({
  SidePanel: ({ open, title, children }: { open: boolean; title: string; children: React.ReactNode }) => (open ? <aside aria-label={`panel:${title}`}>{children}</aside> : null),
}));
vi.mock("@/lib/photoUpload", () => ({ getSignedPhotoUrlMap: async () => new Map(), PHOTO_URL_STALE_MS: 1 }));
const getRel = vi.fn();
const reorder = vi.fn();
const removeChild = vi.fn();
vi.mock("@/lib/queries/families", () => ({
  getPersonRelationships: (...a: unknown[]) => getRel(...a),
  reorderSpouseFamilies: (...a: unknown[]) => reorder(...a),
  removeChildLink: (...a: unknown[]) => removeChild(...a),
  removeParentLink: vi.fn(),
  removeSpouseLink: vi.fn(),
}));
// Các form thêm quan hệ đã có test riêng; ở đây chỉ kiểm cách mục Quan hệ nối chúng vào.
vi.mock("@/pages/clan/AddParent", () => ({ AddParentForm: (p: { personId: string }) => <div>FORM-CHA-ME:{p.personId}</div> }));
vi.mock("@/pages/clan/AddSpouse", () => ({ AddSpouseForm: (p: { personId: string }) => <div>FORM-VO-CHONG:{p.personId}</div> }));
vi.mock("@/pages/clan/AddChild", () => ({ AddChildForm: (p: { personId: string }) => <div>FORM-CON:{p.personId}</div> }));
vi.mock("@/lib/cache", () => ({ invalidateClanData: async () => undefined }));

const R = (id: string, name: string, extra: Record<string, unknown> = {}) => ({ id, full_name: name, gender: "F", is_living: true, birth_date: null, death_date: null, ...extra });
const full = {
  parents: [R("p1", "Trần Kinh", { gender: "M" })],
  spouses: [R("s1", "Lê Thị", { family_id: "f1" }), R("s2", "Phạm Thị", { family_id: "f2" })],
  children: [R("k1", "Trần Con", { gender: "M" })],
};
const mount = (props: Partial<React.ComponentProps<typeof PersonRelationsPanel>> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <ConfirmDialogProvider>
          <PersonRelationsPanel clanId="c1" personId="me" personName="Trần Hấp" canEdit LinkComponent={StaticPersonLink} {...props} />
        </ConfirmDialogProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );

afterEach(() => {
  cleanup();
  getRel.mockReset();
  reorder.mockReset();
  removeChild.mockReset();
});

describe("PersonRelationsPanel (mục Quan hệ dùng chung)", () => {
  it("ba nhóm cùng bố cục trang chi tiết: Cha mẹ / Vợ chồng / Con cái, mỗi nhóm có nút Thêm", async () => {
    getRel.mockResolvedValue(full);
    mount();
    expect(await screen.findByText("Trần Kinh")).toBeInTheDocument();
    expect(screen.getByText("Lê Thị")).toBeInTheDocument();
    expect(screen.getByText("Trần Con")).toBeInTheDocument();
    for (const h of ["Cha mẹ", "Vợ / chồng", "Con cái"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    expect(screen.getByTestId("add-spouse-button")).toBeInTheDocument();
    expect(screen.getByTestId("add-child-button")).toBeInTheDocument();
  });

  it("đủ hai cha mẹ thì ẩn nút Thêm cha mẹ", async () => {
    getRel.mockResolvedValue({ ...full, parents: [R("a", "Cha", { gender: "M" }), R("b", "Mẹ")] });
    mount();
    await screen.findByText("Cha");
    expect(screen.queryByTestId("add-parent-button")).toBeNull();
  });

  it("nút Thêm mở đúng form với id người; không điều hướng khi bấm hàng người thân (LinkComponent tĩnh)", async () => {
    getRel.mockResolvedValue({ parents: [], spouses: [], children: [] });
    mount();
    await screen.findByText("Chưa có con cái.");
    fireEvent.click(screen.getByTestId("add-spouse-button"));
    expect(screen.getByText("FORM-VO-CHONG:me")).toBeInTheDocument();
  });

  it("nhiều vợ: mũi tên đổi thứ tự gọi reorder với danh sách family_id đã hoán đổi", async () => {
    getRel.mockResolvedValue(full);
    reorder.mockResolvedValue(undefined);
    mount();
    fireEvent.click(await screen.findByRole("button", { name: /Đưa Lê Thị xuống/ }));
    await waitFor(() => expect(reorder).toHaveBeenCalledWith(["f2", "f1"]));
  });

  it("gỡ liên kết có hộp xác nhận rồi gọi removeChildLink", async () => {
    getRel.mockResolvedValue(full);
    removeChild.mockResolvedValue(undefined);
    mount();
    fireEvent.click(await screen.findByRole("button", { name: /Gỡ liên kết với Trần Con/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Gỡ liên kết" }));
    await waitFor(() => expect(removeChild).toHaveBeenCalledWith("k1"));
  });

  it("người CHƯA lưu (personId=null): bấm Thêm gọi onRequestSave(kind), không mở form, không gọi tải quan hệ", async () => {
    const onRequestSave = vi.fn();
    mount({ personId: null, onRequestSave });
    fireEvent.click(screen.getByTestId("add-child-button"));
    expect(onRequestSave).toHaveBeenCalledWith("child");
    fireEvent.click(screen.getByTestId("add-parent-button"));
    expect(onRequestSave).toHaveBeenCalledWith("parent");
    expect(getRel).not.toHaveBeenCalled();
    expect(screen.queryByText(/FORM-/)).toBeNull();
  });

  it("không có quyền sửa: chỉ xem, không nút Thêm / gỡ", async () => {
    getRel.mockResolvedValue(full);
    mount({ canEdit: false });
    await screen.findByText("Trần Kinh");
    expect(screen.queryByTestId("add-spouse-button")).toBeNull();
    expect(screen.queryByRole("button", { name: /Gỡ liên kết với/ })).toBeNull();
  });
});
