import { describe, expect, it } from "vitest";
import {
  digestHtml,
  digestSubject,
  type ReminderLine,
} from "../../../supabase/functions/_shared/reminderDigest";

const line = (title: string, leadDays: number, date = "2027-01-02"): ReminderLine => ({
  title,
  kindLabel: "Ngày giỗ",
  date,
  leadDays,
  clanName: "Họ Mẫu",
});

describe("digestSubject", () => {
  it("một việc thì nêu thẳng việc đó", () => {
    expect(digestSubject([line("Giỗ A", 1)])).toBe("[Dòng Họ Việt] Ngày mai: Giỗ A");
  });

  it("nhiều việc thì đếm, việc gần nhất lên trước, phần dư ghi +n", () => {
    expect(digestSubject([line("Giỗ C", 7), line("Giỗ A", 0), line("Giỗ B", 1)])).toBe(
      "[Dòng Họ Việt] 3 việc cần nhớ: Giỗ A, Giỗ B +1",
    );
  });
});

describe("digestHtml", () => {
  it("một thư chứa đủ các việc, ngày kiểu dd/mm/yyyy", () => {
    const html = digestHtml([line("Giỗ A", 0), line("Giỗ B", 3)]);
    expect(html).toContain("Giỗ A");
    expect(html).toContain("Giỗ B");
    expect(html).toContain("02/01/2027");
    expect(html).toContain("Hôm nay");
    expect(html).toContain("Còn 3 ngày");
  });

  it("chặn HTML trong tên người nhập", () => {
    expect(digestHtml([line("<img src=x>", 0)])).not.toContain("<img src=x>");
  });
});
