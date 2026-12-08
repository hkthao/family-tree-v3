import { activeRange } from "./schedule";
import type { ScheduleRange, Theme } from "./types";

export interface ApplyNowPlan {
  priority: number;
  schedule: ScheduleRange[];
  /** Những gì sẽ đổi, để hỏi xác nhận (rỗng ngoài việc đăng = không đổi gì thêm). */
  raisedPriority: boolean;
  addedRange: ScheduleRange | null;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const pt = (d: Date) => ({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() });

/**
 * "Áp dụng ngay": làm cho chủ đề này là chủ đề đang chạy hôm nay mà admin không phải tự sửa lịch / ưu tiên.
 *  - chưa trong lịch hôm nay → thêm khoảng dương lịch từ hôm nay trong `days` ngày (mặc định 7);
 *  - có chủ đề khác đang trong lịch với ưu tiên ≥ → nâng ưu tiên lên trên chúng (tối đa 100).
 * Việc đăng (status = published) do nơi gọi làm cùng lúc.
 */
export function planApplyNow(
  self: Theme,
  others: Theme[],
  today: Date,
  days = 7,
): ApplyNowPlan {
  let schedule = self.schedule;
  let addedRange: ScheduleRange | null = null;
  if (!activeRange(schedule, today)) {
    addedRange = {
      calendar: "solar",
      from: pt(today),
      to: pt(addDays(today, days - 1)),
      repeat: "once",
    };
    schedule = [...schedule, addedRange];
  }
  const rivals = others.filter(
    (o) => o.id !== self.id && o.status === "published" && activeRange(o.schedule, today),
  );
  const top = rivals.reduce((m, o) => Math.max(m, o.priority), -1);
  const priority = top >= self.priority ? Math.min(100, top + 1) : self.priority;
  return { priority, schedule, raisedPriority: priority !== self.priority, addedRange };
}

export interface ApplyDefaultChange {
  themeId: string;
  /** Lịch mới (đã cắt các khoảng đang chạy hôm nay). */
  schedule: ScheduleRange[];
  /** Có khoảng lặp hằng năm / không có năm không cắt được → gỡ về Nháp thay vì cắt. */
  unpublish: boolean;
}

const hasYears = (r: ScheduleRange) => r.from.y != null && r.to.y != null && r.repeat !== "yearly";

/**
 * "Áp dụng Mặc định": không chủ đề nào chạy hôm nay. Mỗi chủ đề đã đăng đang trong lịch:
 *  - khoảng có năm đầy đủ → kết thúc từ HÔM QUA (bắt đầu hôm nay thì bỏ khoảng đó);
 *  - khoảng lặp hằng năm / thiếu năm (cũ) → không cắt được, chuyển chủ đề về Nháp.
 */
export function planApplyDefault(themes: Theme[], today: Date): ApplyDefaultChange[] {
  const yesterday = pt(addDays(today, -1));
  const key = (p: { y?: number; m: number; d: number }) => (p.y ?? 0) * 10000 + p.m * 100 + p.d;
  const out: ApplyDefaultChange[] = [];
  for (const th of themes) {
    if (th.status !== "published") continue;
    const active = activeRange(th.schedule, today);
    if (!active) continue;
    const running = th.schedule.filter((r) => activeRange([r], today));
    if (running.some((r) => !hasYears(r))) {
      out.push({ themeId: th.id, schedule: th.schedule, unpublish: true });
      continue;
    }
    const schedule = th.schedule
      .map((r) => (running.includes(r) ? { ...r, to: yesterday } : r))
      .filter((r) => key(r.to) >= key(r.from));
    out.push({ themeId: th.id, schedule, unpublish: false });
  }
  return out;
}
