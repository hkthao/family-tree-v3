import { describe, expect, it } from "vitest";

import { auditChangeSummary } from "@/lib/auditDiff";

const text = (rows: { label: string; text: string }[]) => rows.map((r) => `${r.label}: ${r.text}`);

describe("auditChangeSummary", () => {
  it("chỉ liệt kê chỗ đã đổi, không in mã", () => {
    const rows = auditChangeSummary("update",
      { id: "a", gender: "M", full_name: "A", birth_date: "1900-03-05", branch_id: null, updated_at: "1" },
      { id: "a", gender: "M", full_name: "B", birth_date: "1900-03-06", branch_id: "3f1c", updated_at: "2" });
    expect(text(rows)).toEqual(["Họ và tên: A → B", "Ngày sinh: 5/3/1900 → 6/3/1900", "Chi: Đã thay đổi"]);
  });

  it("xoá mềm thì liệt kê nội dung đã xoá", () => {
    const rows = auditChangeSummary("delete",
      { full_name: "A", gender: "F", is_root: false, is_living: false, deleted_at: null },
      { full_name: "A", gender: "F", is_root: false, is_living: false, deleted_at: "2026-01-01" });
    expect(text(rows)).toEqual(["Họ và tên: A", "Giới tính: Nữ", "Còn sống: Không"]);
  });

  it("gộp âm lịch và báo khi chỉ đổi cột kỹ thuật", () => {
    expect(text(auditChangeSummary("update", { death_lunar_day: 1, death_lunar_month: 2 }, { death_lunar_day: 3, death_lunar_month: 2 })))
      .toEqual(["Ngày mất âm lịch: 1/2 → 3/2"]);
    expect(auditChangeSummary("update", { updated_at: "1" }, { updated_at: "2" })[0].key).toBe("technical");
  });
});
