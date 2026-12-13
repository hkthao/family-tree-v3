/// <reference types="@testing-library/jest-dom" />
/**
 * @vitest-environment jsdom
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import {
  HistoricalClansSection,
  type HistoricalSort,
} from "@/components/HistoricalClansSection";
import type { HistoricalCategory } from "@/lib/queries/historical";

vi.mock("@/lib/queries/historical", () => ({
  HISTORICAL_CATEGORY_LABEL: {
    royal: "Hoàng tộc",
    official: "Quan lại – khoa bảng",
  },
  listHistoricalClans: async () => [
    {
      id: "a",
      name: "Nhà Lý (1009–1225)",
      description: null,
      person_count: 1,
      historical_category: "royal",
      updated_at: "2026-01-01",
    },
    {
      id: "b",
      name: "Họ Phan Huy",
      description: null,
      person_count: 2,
      historical_category: "official",
      updated_at: "2026-12-13",
    },
  ],
}));

const mount = (
  sort: HistoricalSort,
  category: HistoricalCategory | null = null,
) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <HistoricalClansSection
          view="list"
          search=""
          sort={sort}
          category={category}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
const names = async () =>
  (await screen.findAllByRole("heading", { level: 3 })).map(
    (h) => h.textContent,
  );

describe("Gia phả lịch sử", () => {
  it("sắp theo ngày cập nhật gần đây", async () => {
    mount("updated_desc");
    expect(await names()).toEqual(["Họ Phan Huy", "Nhà Lý (1009–1225)"]);
  });

  it("mỗi mục hiện ngày cập nhật", async () => {
    mount("era_asc");
    await names();
    expect(screen.getAllByText(/Cập nhật/)).toHaveLength(2);
  });

  it("lọc theo nhóm, không còn dãy chip trên danh sách", async () => {
    mount("era_asc", "official");
    expect(await names()).toEqual(["Họ Phan Huy"]);
    expect(
      screen.queryByRole("group", { name: "Lọc theo nhóm" }),
    ).not.toBeInTheDocument();
  });
});
