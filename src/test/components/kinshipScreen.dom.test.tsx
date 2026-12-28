// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { KinshipContent } from "@/pages/clan/Kinship";

const persons = [
  {
    id: "a",
    full_name: "Trần Cha",
    birth_year: 1960,
    gender: "M",
    generation: 3,
  },
  { id: "b", full_name: "Trần Con", birth_year: null, gender: "F" },
];
vi.mock("@/hooks/useClanContext", () => ({
  useClanContext: () => ({ clan: { id: "c1" } }),
  effectiveRole: () => "viewer",
}));
vi.mock("@/lib/queries/kinship", () => ({
  getKinshipIndex: async () => ({
    ordered: persons,
    byId: new Map(persons.map((p) => [p.id, p])),
  }),
}));
vi.mock("@/lib/kinship", async (orig) => ({
  ...(await orig<typeof import("@/lib/kinship")>()),
  computeKinship: () => ({
    kind: "direct_descendant",
    aCallsB: "con gái",
    bCallsA: "cha",
    reason: "cha con",
  }),
}));

function Probe() {
  return <output>{useLocation().search}</output>;
}
const renderAt = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[url]}>
        <KinshipContent clanId="c1" userId="u1" />
        <Probe />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("màn Xưng hô", () => {
  it("chưa chọn đủ: hai ô chọn có đánh số, không đổ cả danh sách ra trang", async () => {
    renderAt("/");
    expect(
      await screen.findByRole("combobox", {
        name: "Chọn người thứ nhất",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Chọn người thứ hai" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(
      screen.getByText("Chọn đủ hai người để xem kết quả."),
    ).toBeInTheDocument();
  });

  it("đủ hai người: ô chọn gọn tên, hai thẻ gọi nhau, đổi chỗ", async () => {
    renderAt("/?a=a&b=b");
    expect(
      await screen.findByRole("region", { name: "Kết quả" }),
    ).toHaveTextContent("con gái");
    const first = screen.getByRole("combobox", { name: "Chọn người thứ nhất" });
    expect(first).toHaveTextContent("Trần Cha");
    expect(first).not.toHaveTextContent("Đời 3");
    fireEvent.click(first);
    expect(await screen.findByRole("option", { name: /Trần Cha.*sinh 1960 · Đời 3/ })).toBeInTheDocument();
    // In sẵn cả ba miền, không phải bấm chọn; từ giống nhau thì chỉ ghi một lần.
    for (const term of ["bố", "ba"])
      expect(screen.getAllByText(term).length).toBeGreaterThan(0);
    for (const region of ["Miền Bắc", "Miền Trung", "Miền Nam"])
      expect(screen.getAllByText(region).length).toBeGreaterThan(0);
    expect(screen.getByText("Ba miền gọi giống nhau.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Miền Nam" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Đổi chỗ" }));
    expect(screen.getByRole("status")).toHaveTextContent("?a=b&b=a");
  });
});
