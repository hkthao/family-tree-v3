// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ErrorPage } from "@/components/ErrorPage";

describe("ErrorPage without app providers", () => {
  it("links to app and marketing destinations from the 404 page", () => {
    render(<ErrorPage variant="notFound" />);

    expect(screen.getByRole("heading", { name: "Không tìm thấy trang này" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về trang chủ" })).toHaveAttribute("href", "/clans");
    expect(screen.getByRole("link", { name: "Đọc bài viết" }))
      .toHaveAttribute("href", "https://donghoviet.thaohk.com/blog.html");
    const links = within(screen.getByRole("navigation", { name: "Liên kết nhanh" }));
    expect(links.getByRole("link", { name: "Xem gia phả mẫu" })).toHaveAttribute("href", "/xem/demo");
  });

  it("explains that a blocked clan may be missing and links to the clan list", () => {
    render(<ErrorPage variant="forbidden" missingClan />);

    expect(screen.getByText("Không tìm thấy dòng họ này hoặc bạn không có quyền xem.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Danh sách dòng họ" })).toHaveAttribute("href", "/clans");
  });

  it.each([
    ["server", "Có lỗi xảy ra", "Tải lại trang"],
    ["maintenance", "Trang tạm nghỉ để nâng cấp", "Thử lại"],
    ["offline", "Bạn đang không có mạng", "Thử lại"],
  ] as const)("provides a recovery action for %s", (variant, heading, action) => {
    render(<ErrorPage variant={variant} />);

    expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: action })).toHaveAttribute("type", "button");
  });
});
