/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "vitest";

import { fireEvent, render, screen } from "@testing-library/react";

import { ClanQualityTip } from "@/components/ClanQualityTip";

describe("ClanQualityTip", () => {
  beforeEach(() => localStorage.clear());

  it("một hàng; bấm vào thì mở ra, bấm lại thì đóng", () => {
    render(<ClanQualityTip />);
    const row = screen.getByRole("button", { name: /Tăng chất lượng gia phả/ });
    expect(screen.queryByText(/Danh sách xếp theo điểm/)).toBeNull();
    fireEvent.click(row);
    expect(screen.getByText(/Danh sách xếp theo điểm/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Tăng chất lượng gia phả/ }));
    expect(screen.queryByText(/Danh sách xếp theo điểm/)).toBeNull();
  });

  it("Tắt gợi ý (trong phần mở ra) tắt hẳn và nhớ lựa chọn", () => {
    const { unmount } = render(<ClanQualityTip />);
    fireEvent.click(screen.getByRole("button", { name: /Tăng chất lượng gia phả/ }));
    fireEvent.click(screen.getByRole("button", { name: /Tắt gợi ý/ }));
    expect(screen.queryByText(/Tăng chất lượng gia phả/)).toBeNull();
    unmount();
    render(<ClanQualityTip />);
    expect(screen.queryByText(/Tăng chất lượng gia phả/)).toBeNull();
  });

  it("đưa focus sang hàng hướng dẫn khi đóng thẻ gợi ý", () => {
    render(
      <ClanQualityTip
        onDismiss={() => screen.getByRole("button", { name: "Xem hướng dẫn" }).focus()}
        renderRows={(tip) => <nav>{tip}<button>Xem hướng dẫn</button></nav>}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Tăng chất lượng gia phả/ }));
    expect(screen.getByRole("region", { name: "Tăng chất lượng gia phả" })).toBeInTheDocument();
    const dismiss = screen.getByRole("button", { name: "Tắt gợi ý" });
    dismiss.focus();
    fireEvent.click(dismiss);
    expect(screen.getByRole("button", { name: "Xem hướng dẫn" })).toHaveFocus();
  });
});
