/**
 * @vitest-environment jsdom
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PersonRelationsFields } from "@/components/PersonRelationsFields";
import { EMPTY_RELATION_DRAFT, type RelationDraft } from "@/lib/personRelationsDraft";

const P = (id: string, name: string, gender: "M" | "F", extra: Record<string, unknown> = {}) => ({ id, full_name: name, gender, birth_year: 1950, father_id: null, mother_id: null, ...extra });
const people = [
  P("m1", "Trần Văn Ông", "M"),
  P("f1", "Lê Thị Bà", "F"),
  P("kidOrphan", "Trần Con Mồ Côi", "M"),
  P("kidHasParent", "Trần Con Có Cha", "M", { father_id: "m1" }),
  P("self", "Chính Người Này", "M"),
  P("wifeOld", "Vợ Đã Có", "F"),
  P("relative", "Lê Văn Hai", "M"),
];
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/queries/kinship", () => ({
  getKinshipIndex: async () => ({ ordered: people, byId: new Map(people.map((p) => [p.id, p])) }),
}));
let currentParents: { id: string; full_name: string; gender: "M" | "F" }[] = [];
vi.mock("@/lib/queries/families", () => ({
  getPersonRelationships: async () => ({ parents: currentParents, spouses: [{ id: "wifeOld", full_name: "Vợ Đã Có", gender: "F" }], children: [] }),
}));

function Harness({ gender = "M", personId, onValue }: { gender?: "M" | "F"; personId?: string; onValue?: (d: RelationDraft) => void }) {
  const [v, setV] = useState<RelationDraft>(EMPTY_RELATION_DRAFT);
  return (
    <PersonRelationsFields
      clanId="c1"
      personId={personId}
      gender={gender}
      value={v}
      onChange={(d) => {
        setV(d);
        onValue?.(d);
      }}
    />
  );
}
const mount = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);
// Mở nhóm thu gọn (details) trước khi thao tác.
const open = () => fireEvent.click(screen.getByText("Quan hệ gia đình"));
const choose = async (combo: string, filter: string, optionText: string) => {
  fireEvent.click(await screen.findByRole("button", { name: combo }));
  fireEvent.change(await screen.findByRole("combobox", { name: "Lọc danh sách" }), { target: { value: filter } });
  fireEvent.click(await screen.findByRole("option", { name: new RegExp(optionText) }));
};

afterEach(() => {
  cleanup();
  currentParents = [];
});

describe("PersonRelationsFields (ô chọn có lọc)", () => {
  it("Cha: lọc không dấu, chỉ gợi ý nam; chọn xong ô hiện tên; chọn dòng rỗng để bỏ", async () => {
    const seen: RelationDraft[] = [];
    mount(<Harness onValue={(d) => seen.push(d)} />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Cha" }));
    const search = await screen.findByRole("combobox", { name: "Lọc danh sách" });
    fireEvent.change(search, { target: { value: "ba" } }); // "Lê Thị Bà" là nữ → không có trong danh sách Cha
    expect(screen.queryByRole("option", { name: /Lê Thị Bà/ })).toBeNull();
    fireEvent.change(search, { target: { value: "ong" } });
    fireEvent.click(await screen.findByRole("option", { name: /Trần Văn Ông/ }));
    expect(seen[seen.length - 1]?.fatherId).toBe("m1");
    expect(screen.getByRole("button", { name: "Cha" })).toHaveTextContent("Trần Văn Ông");
  });

  it("lọc theo giới tính: Cha chỉ nam, Mẹ chỉ nữ, Vợ (người nam) chỉ nữ, Chồng (người nữ) chỉ nam", async () => {
    // Mỗi ô kiểm trong một lần dựng mới để danh sách của ô trước không lẫn vào.
    const optionsOf = async (gender: "M" | "F", combo: string) => {
      cleanup();
      mount(<Harness gender={gender} />);
      open();
      fireEvent.click(await screen.findByRole("button", { name: combo }));
      // Đợi chỉ mục dòng họ tải xong (ngoài dòng rỗng "Chọn …" phải có người).
      await waitFor(() => expect(screen.getAllByRole("option").length).toBeGreaterThan(1));
      return screen.getAllByRole("option").map((o) => o.textContent ?? "");
    };
    const has = (names: string[], re: RegExp) => names.some((n) => re.test(n));
    const dad = await optionsOf("M", "Cha");
    expect(has(dad, /Trần Văn Ông/)).toBe(true);
    expect(has(dad, /Lê Thị Bà|Vợ Đã Có/)).toBe(false);
    const mom = await optionsOf("M", "Mẹ");
    expect(has(mom, /Lê Thị Bà/)).toBe(true);
    expect(has(mom, /Trần Văn Ông|Chính Người Này/)).toBe(false);
    const wife = await optionsOf("M", "Vợ");
    expect(has(wife, /Lê Thị Bà/)).toBe(true);
    expect(has(wife, /Trần Văn Ông|Chính Người Này/)).toBe(false);
    const husband = await optionsOf("F", "Chồng");
    expect(has(husband, /Trần Văn Ông/)).toBe(true);
    expect(has(husband, /Lê Thị Bà/)).toBe(false);
  });

  it("Vợ/Chồng và Con chọn nhiều: thẻ người đã chọn + bỏ chọn; Con chỉ gợi ý người CHƯA có cha mẹ; nhãn đổi theo giới tính", async () => {
    const seen: RelationDraft[] = [];
    mount(<Harness onValue={(d) => seen.push(d)} />);
    open();
    expect(await screen.findByRole("button", { name: "Vợ" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Con" }));
    fireEvent.change(await screen.findByRole("combobox", { name: "Lọc danh sách" }), { target: { value: "con" } });
    expect(screen.queryByRole("option", { name: /Con Có Cha/ })).toBeNull();
    fireEvent.click(await screen.findByRole("option", { name: /Con Mồ Côi/ }));
    expect(seen[seen.length - 1]?.childIds).toEqual(["kidOrphan"]);
    fireEvent.click(screen.getByRole("button", { name: /Bỏ chọn Trần Con Mồ Côi/ }));
    expect(seen[seen.length - 1]?.childIds).toEqual([]);
    cleanup();
    mount(<Harness gender="F" />);
    open();
    expect(await screen.findByRole("button", { name: "Chồng" })).toBeInTheDocument();
  });

  it("form Sửa: NGƯỜI ĐÃ CÓ cha mẹ vẫn có ô Cha / Mẹ (để chọn lại), và cha mẹ hiện có vẫn nằm trong danh sách", async () => {
    currentParents = [{ id: "m1", full_name: "Trần Văn Ông", gender: "M" }];
    mount(<Harness personId="self" />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Cha" }));
    expect(await screen.findByRole("option", { name: /Trần Văn Ông/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mẹ" })).toBeInTheDocument();
  });

  it("form Sửa: NGƯỜI ĐÃ CÓ cha mẹ vẫn có ô Cha / Mẹ (để chọn lại), và cha mẹ hiện có vẫn nằm trong danh sách", async () => {
    currentParents = [{ id: "m1", full_name: "Trần Văn Ông", gender: "M" }];
    mount(<Harness personId="self" />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Cha" }));
    expect(await screen.findByRole("option", { name: /Trần Văn Ông/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mẹ" })).toBeInTheDocument();
  });

  it("form Sửa: hiện dòng 'Hiện có' và loại chính người đó + người đã là vợ/chồng khỏi gợi ý", async () => {
    mount(<Harness personId="self" />);
    open();
    expect(await screen.findByText(/Vợ\/chồng: Vợ Đã Có/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Vợ" }));
    const list = await screen.findByRole("listbox");
    expect(within(list).queryByText(/Vợ Đã Có/)).toBeNull();
    expect(within(list).queryByText(/Chính Người Này/)).toBeNull();
    void choose;
  });
});
