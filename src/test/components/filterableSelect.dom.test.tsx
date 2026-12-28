/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { FilterableSelect } from "@/components/FilterableSelect";

const OPTIONS = [
  { value: "01", label: "Hà Nội" },
  { value: "02", label: "Hồ Chí Minh" },
  { value: "03", label: "Đà Nẵng" },
  { value: "04", label: "Huế" },
  { value: "05", label: "Cần Thơ" },
];

function Harness({ options = OPTIONS, onQueryChange }: { options?: typeof OPTIONS; onQueryChange?: (query: string) => void }) {
  const [v, setV] = useState("");
  return (
    <>
      <FilterableSelect
        id="p"
        value={v}
        onChange={setV}
        options={options}
        onQueryChange={onQueryChange}
        emptyLabel="Chưa chọn"
        filterLabel="Lọc tỉnh"
      />
      <output data-testid="val">{v}</output>
    </>
  );
}

describe("FilterableSelect", () => {
  it("mở danh sách, gõ không dấu để lọc, Enter chọn kết quả đầu", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("combobox"));
    const input = screen.getByRole("textbox", { name: "Lọc tỉnh" });
    fireEvent.change(input, { target: { value: "da nang" } });
    expect(screen.getAllByRole("option")).toHaveLength(1);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByTestId("val").textContent).toBe("03");
    expect(screen.getByRole("combobox").textContent).toBe("Đà Nẵng");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("mở ra là con trỏ nằm sẵn trong ô tìm", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("combobox"));
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Lọc tỉnh" }));
  });

  it("danh sách ngắn nhận focus và chọn bằng bàn phím", () => {
    render(<Harness options={OPTIONS.slice(0, 3)} />);
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.queryByRole("textbox", { name: "Lọc tỉnh" })).toBeNull();
    const list = screen.getByRole("listbox");
    expect(list).toHaveFocus();
    fireEvent.keyDown(list, { key: "ArrowDown" });
    fireEvent.keyDown(list, { key: "Enter" });
    expect(screen.getByTestId("val")).toHaveTextContent("01");
    expect(screen.getByRole("combobox")).toHaveFocus();
  });

  it("luôn hiện ô tìm khi lọc phía máy chủ", () => {
    const queries: string[] = [];
    render(<Harness options={[]} onQueryChange={(query) => queries.push(query)} />);
    fireEvent.click(screen.getByRole("combobox"));
    const search = screen.getByRole("textbox", { name: "Lọc tỉnh" });
    expect(search).toHaveFocus();
    fireEvent.change(search, { target: { value: "Huế" } });
    expect(queries).toEqual(["", "Huế"]);
  });

  it("bấm một mục để chọn; Esc đóng không đổi giá trị", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByText("Hồ Chí Minh"));
    expect(screen.getByTestId("val").textContent).toBe("02");
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Lọc tỉnh" }), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.getByTestId("val").textContent).toBe("02");
  });

  it("nút xoá chỉ xuất hiện sau khi chọn và trả về lựa chọn rỗng", () => {
    render(<Harness />);
    expect(screen.queryByRole("button", { name: "Xoá lựa chọn" })).toBeNull();
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByText("Hà Nội"));
    const clear = screen.getByRole("button", { name: "Xoá lựa chọn" });
    expect(clear).toHaveClass("size-11");
    fireEvent.click(clear);
    expect(screen.getByTestId("val")).toHaveTextContent("");
    expect(screen.queryByRole("button", { name: "Xoá lựa chọn" })).toBeNull();
  });

  it("không hiện nút xoá cho select bắt buộc", () => {
    render(<FilterableSelect required value="01" onChange={() => {}} options={OPTIONS} emptyLabel="Chưa chọn" filterLabel="Lọc tỉnh" />);
    expect(screen.queryByRole("button", { name: "Xoá lựa chọn" })).toBeNull();
  });
});
