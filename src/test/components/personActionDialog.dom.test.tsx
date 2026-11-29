/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PersonActionDialog } from "@/components/tree/PersonActionDialog";

describe("PersonActionDialog", () => {
  const mk = (onSelect = vi.fn(), onClose = vi.fn(), open = true) =>
    render(
      <PersonActionDialog
        open={open}
        name="Trần Hưng Đạo"
        onClose={onClose}
        actions={[
          { key: "a", icon: <i />, title: "Xem chi tiết", desc: "Mở hồ sơ đầy đủ", onSelect },
          { key: "b", icon: <i />, title: "Xem nhanh", desc: "Đưa vào giữa cây", onSelect: vi.fn() },
        ]}
      />,
    );

  it("hiện tên người, từng lựa chọn kèm mô tả", () => {
    mk();
    expect(screen.getByText("Trần Hưng Đạo")).toBeTruthy();
    expect(screen.getByText("Mở hồ sơ đầy đủ")).toBeTruthy();
    expect(screen.getByText("Đưa vào giữa cây")).toBeTruthy();
  });
  it("chọn một việc thì đóng hộp thoại và gọi đúng hành động", () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    mk(onSelect, onClose);
    fireEvent.click(screen.getByText("Xem chi tiết"));
    expect(onClose).toHaveBeenCalled();
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
  it("đóng bằng Esc; không render khi open=false", () => {
    const onClose = vi.fn();
    const { unmount } = mk(vi.fn(), onClose);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    unmount();
    const r = mk(vi.fn(), vi.fn(), false);
    expect(r.container.textContent).toBe("");
  });
});
