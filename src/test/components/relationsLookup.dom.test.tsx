/** @vitest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { RelationsLookup } from "@/pages/clan/RelationsLookup";
import type { RelationsReport, RelPerson } from "@/lib/relations";

const focal = { id: "p1", full_name: "Nguyễn Văn Mẫu", gender: "M", generation: 2, birth_date: "1962-01-01", is_living: true } as RelPerson;
const father = { id: "p2", full_name: "Nguyễn Văn Thử", gender: "M", generation: 1, birth_date: "1935-01-01", death_date: "2008-01-01" } as RelPerson;
const report = {
  line: [father], mother: null, generation: 2, spouses: [], siblings: [],
  fatherSiblings: [], motherSiblings: [], rows: [], summary: "0 người",
} as unknown as RelationsReport;

describe("RelationsLookup", () => {
  it("shows the person card and empty relationship groups, and lets a row change focus", () => {
    const onSelect = vi.fn();
    render(<MemoryRouter><RelationsLookup clanId="c1" focal={focal} report={report} Person={() => null} onSelect={onSelect} off={0} /></MemoryRouter>);

    expect(screen.getByTestId("relation-person-card")).toHaveTextContent("Nguyễn Văn Mẫu");
    expect(screen.getByText("Tổ tiên (dòng cha) (1 người)")).toBeInTheDocument();
    expect(screen.getByText("Vợ / chồng (0 người)")).toBeInTheDocument();
    expect(screen.getByText("Chưa ghi nhận vợ/chồng.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Nguyễn Văn Thử/ }));
    expect(onSelect).toHaveBeenCalledWith("p2");
  });

  it("collapses and reopens a relationship group", () => {
    render(<MemoryRouter><RelationsLookup clanId="c1" focal={focal} report={report} Person={() => null} onSelect={vi.fn()} off={0} /></MemoryRouter>);
    const group = screen.getByRole("button", { name: /Vợ \/ chồng/ });
    fireEvent.click(group);
    expect(group).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Chưa ghi nhận vợ/chồng.")).not.toBeInTheDocument();
    fireEvent.click(group);
    expect(group).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Chưa ghi nhận vợ/chồng.")).toBeInTheDocument();
  });
});
