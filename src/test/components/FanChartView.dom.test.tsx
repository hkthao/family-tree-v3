/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FanChartView } from "@/components/tree/FanChartView";
import type { TreeData } from "@/lib/queries/tree";

const P = (id: string, name: string, fam: string | null = null) => ({
  id,
  full_name: name,
  gender: "M" as const,
  is_living: false,
  is_root: false,
  birth_date: "1950-01-01",
  death_date: null,
  generation: null,
  birth_family_id: fam,
  branch_id: null,
  photo_path: null,
});
const data: TreeData = {
  persons: [
    P("a", "Nguyễn Văn Ông"),
    P("b", "Nguyễn Văn Bố", "f1"),
    P("c", "Nguyễn Văn Con", "f2"),
  ],
  families: [
    {
      id: "f1",
      husband_id: "a",
      wife_id: null,
      spouse_order: null,
      created_at: null,
    },
    {
      id: "f2",
      husband_id: "b",
      wife_id: null,
      spouse_order: null,
      created_at: null,
    },
  ],
};

describe("FanChartView", () => {
  it("vẽ tổ tiên và bấm một ô thì đặt người đó làm gốc", () => {
    const onPick = vi.fn();
    const { container } = render(
      <FanChartView data={data} focal="c" onPick={onPick} />,
    );
    expect(
      container.querySelectorAll(
        "svg[role=img] > path, svg[role=img] > g > path",
      ).length,
    ).toBe(2 ** 5 - 1); // 5 đời mặc định
    fireEvent.click(screen.getAllByText(/Nguyễn Văn Bố|Bố/)[0]);
    expect(onPick).toHaveBeenCalledWith("b");
  });

  it("dùng màu thẻ người xem đã cấu hình và chọn chữ đọc được", () => {
    const { container } = render(
      <FanChartView
        data={data}
        focal="c"
        onPick={() => {}}
        cardColors={{ son: "#102030" }}
      />,
    );
    const filled = [...container.querySelectorAll("svg[role=img] > g > path")];
    expect(filled.some((p) => p.getAttribute("fill") === "#102030")).toBe(true);
    // Nền tối → chữ sáng.
    const dark = filled.find((p) => p.getAttribute("fill") === "#102030")!;
    const text = dark.parentElement!.querySelector("text")!;
    expect(text.getAttribute("fill")).toBe("#FBF7F0");
  });

  it("hiện hướng dẫn lần đầu, ẩn được và nhớ lựa chọn", () => {
    localStorage.clear();
    const { unmount } = render(
      <FanChartView data={data} focal="c" onPick={() => {}} />,
    );
    expect(screen.getByText("Cách xem biểu đồ quạt")).toBeTruthy();
    expect(screen.getByText(/bên cha \(nội\)/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Ẩn hướng dẫn"));
    expect(screen.queryByText("Cách xem biểu đồ quạt")).toBeNull();
    unmount();
    // Mở lại: vẫn ẩn; bấm nút "Cách xem" thì hiện lại.
    render(<FanChartView data={data} focal="c" onPick={() => {}} />);
    expect(screen.queryByText("Cách xem biểu đồ quạt")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Cách xem/ }));
    expect(screen.getByText("Cách xem biểu đồ quạt")).toBeTruthy();
  });

  it("nhánh đông người tự chọn mức phóng to lớn hơn 100%", () => {
    const persons = [P("root", "Gốc")];
    const families = [
      {
        id: "f",
        husband_id: "root",
        wife_id: null,
        spouse_order: null,
        created_at: null,
      },
    ];
    for (let i = 0; i < 300; i++) persons.push(P(`k${i}`, `Con ${i}`, "f"));
    localStorage.setItem(
      "tree-fan-prefs",
      JSON.stringify({ dir: "descendants", gens: 5 }),
    );
    render(
      <FanChartView
        data={{ persons, families }}
        focal="root"
        onPick={() => {}}
      />,
    );
    const zoom = screen.getByLabelText(
      "Phóng to biểu đồ quạt",
    ) as HTMLSelectElement;
    expect(Number(zoom.value)).toBeGreaterThan(1);
    expect(screen.getByText(/tự phóng to/)).toBeTruthy();
    localStorage.clear();
  });
});
