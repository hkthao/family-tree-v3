/** @vitest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FilterableSelect } from "@/components/FilterableSelect";
import { FilterDrawer } from "@/components/FilterDrawer";
import { RichSelect } from "@/components/ui/rich-select";

const options = ["Tên", "Mới nhất", "Cũ nhất", "Quy mô", "Đầy đủ nhất"].map((label) => ({
  label,
  value: label,
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("RichSelect", () => {
  it.each(["ArrowDown", "ArrowUp"])("mở bằng %s tại mục đang chọn", (key) => {
    const onChange = vi.fn();
    render(<RichSelect ariaLabel="Sắp xếp" value="Cũ nhất" options={options} onChange={onChange} />);
    const trigger = screen.getByRole("button", { name: "Sắp xếp" });
    fireEvent.keyDown(trigger, { key });
    const search = screen.getByRole("combobox");
    expect(search).toHaveFocus();
    expect(search).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { selected: true }).id);
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("Cũ nhất");
    expect(trigger).toHaveFocus();
  });

  it("giữ focus trong bảng lọc và Escape chỉ đóng danh sách đang mở", () => {
    const onClose = vi.fn();
    render(
      <FilterDrawer open onClose={onClose} noFooter>
        <RichSelect variant="row" label="Sắp xếp" ariaLabel="Sắp xếp" value="Tên"
          options={options} onChange={vi.fn()} />
      </FilterDrawer>,
    );
    const trigger = screen.getByRole("button", { name: "Sắp xếp" });
    fireEvent.click(trigger);
    const search = screen.getByRole("combobox");
    const dialog = screen.getByRole("dialog");
    expect(dialog).toContainElement(search);
    expect(search).toHaveFocus();

    const closeButton = screen.getByRole("button", { name: "Đóng" });
    for (const item of [search, closeButton, trigger]) {
      vi.spyOn(item, "getClientRects").mockReturnValue([new DOMRect(0, 0, 100, 30)] as unknown as DOMRectList);
    }
    fireEvent.keyDown(search, { key: "Tab" });
    expect(closeButton).toHaveFocus();
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(trigger).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("bỏ ô lọc dưới 5 mục và vẫn chọn được bằng bàn phím", () => {
    const onChange = vi.fn();
    render(<RichSelect ariaLabel="Sắp xếp" value="Tên" options={options.slice(0, 4)} searchable onChange={onChange} />);
    const trigger = screen.getByRole("button", { name: "Sắp xếp" });
    fireEvent.click(trigger);
    expect(screen.queryByRole("combobox")).toBeNull();
    const list = screen.getByRole("listbox");
    expect(list).toHaveFocus();
    fireEvent.keyDown(list, { key: "ArrowDown" });
    fireEvent.keyDown(list, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("Mới nhất");
    expect(trigger).toHaveFocus();
    fireEvent.click(trigger);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("lật danh sách lên và giới hạn kích thước theo vùng nhìn trên điện thoại", () => {
    vi.stubGlobal("visualViewport", Object.assign(new EventTarget(), {
      width: 320, height: 380, offsetTop: 20, offsetLeft: 0,
    }));
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return this.parentElement?.hasAttribute("data-rich-select-popup")
        ? new DOMRect(0, 0, 150, 350)
        : new DOMRect(290, 306, 150, 40);
    });
    render(<RichSelect ariaLabel="Sắp xếp" value="Tên" options={options} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Sắp xếp" }));
    const popup = screen.getByRole("listbox").closest<HTMLElement>("[data-rich-select-popup]");
    expect(popup?.style.left).toBe("162px");
    expect(popup?.style.top).toBe("28px");
    expect(popup?.style.width).toBe("150px");
    expect(popup?.style.maxHeight).toBe("274px");
  });
});

it("giữ ô tìm của Chi họ trong ngăn kéo và chừa chỗ khi bàn phím mở", () => {
  vi.stubGlobal("visualViewport", Object.assign(new EventTarget(), {
    width: 320, height: 150, offsetTop: 20, offsetLeft: 0,
  }));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(16, 66, 280, 48));
  const onClose = vi.fn();
  render(
    <FilterDrawer open title="Chi họ" onClose={onClose} noFooter>
      <FilterableSelect
        aria-label="Chi áp cho lựa chọn"
        emptyLabel="Không có chi"
        filterLabel="Tìm chi"
        value=""
        options={options}
        onChange={vi.fn()}
      />
    </FilterDrawer>,
  );
  const trigger = screen.getByRole("combobox", { name: "Chi áp cho lựa chọn" });
  fireEvent.click(trigger);
  const search = screen.getByRole("textbox", { name: "Tìm chi" });
  const popup = screen.getByRole("listbox").parentElement;
  expect(screen.getByRole("dialog")).toContainElement(popup);
  expect(search).toHaveFocus();
  expect(popup).toHaveStyle({ maxHeight: "116px", top: "46px" });
  fireEvent.keyDown(search, { key: "Escape" });
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
});
