/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";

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

// jsdom không có canvas và matchMedia: thay bằng bản rỗng (phần vẽ được kiểm tra ở fanCanvas.test.ts).
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  window.matchMedia = ((q: string) => ({
    matches: true,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

const view = (dir: "ancestors" | "descendants" = "ancestors") => (
  <FanChartView data={data} focal="c" onPick={() => {}} dir={dir} gens={5} />
);

describe("FanChartView (canvas)", () => {
  it("vẽ vào một canvas có nhãn trợ năng, kèm nút phóng to / thu nhỏ / vừa khung", () => {
    const { container } = render(view());
    const canvas = container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("role")).toBe("img");
    expect(screen.getByLabelText("Phóng to")).toBeTruthy();
    expect(screen.getByLabelText("Thu nhỏ")).toBeTruthy();
    expect(screen.getByLabelText("Vừa khung")).toBeTruthy();
  });

  it("không có dòng thông tin thừa về người gốc", () => {
    const { container } = render(view());
    expect(container.textContent).not.toContain("1950");
    expect(container.textContent).not.toContain("Nguyễn Văn Con");
  });

  it("Cách xem kiểu cây 2D: khung nổi, ẩn / hiện được, nội dung theo hướng", () => {
    const { rerender } = render(view("ancestors"));
    // Mặc định thu gọn thành nút "Cách xem".
    fireEvent.click(screen.getByLabelText("Hiện hướng dẫn"));
    expect(screen.getByText("Cách xem")).toBeTruthy();
    expect(screen.getByText(/bên cha \(nội\)/)).toBeTruthy();
    expect(screen.getByText("Lăn chuột")).toBeTruthy();
    rerender(view("descendants"));
    expect(screen.getByText(/theo từng bà vợ/)).toBeTruthy();
    expect(screen.getByText(/không có vợ\/chồng/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Ẩn hướng dẫn"));
    expect(screen.queryByText("Lăn chuột")).toBeNull();
    // Ẩn rồi còn nút "Cách xem" để mở lại (cùng cách với cây 2D).
    fireEvent.click(screen.getByLabelText("Hiện hướng dẫn"));
    expect(screen.getByText("Lăn chuột")).toBeTruthy();
  });

  it("chưa chọn người làm tâm thì nhắc chọn", () => {
    render(
      <FanChartView
        data={data}
        focal={null}
        onPick={() => {}}
        dir="ancestors"
        gens={5}
      />,
    );
    expect(screen.getByText(/Chọn một người làm tâm/)).toBeTruthy();
  });
});
