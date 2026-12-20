/** Điểm và kết quả lưu trên máy (bản chơi thử, chưa có bảng xếp hạng chung). */
import type { QuizDomain } from "@/lib/quiz/generate";

export interface QuizResult {
  week: string;
  score: number;
  correct: number;
  total: number;
  marks: { domain: QuizDomain; ok: boolean }[];
}

/** Tuần ISO theo giờ trên máy, ví dụ "2026-W51". */
export function weekKey(now = new Date()): string {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const week = Math.ceil(((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** Đúng 100 điểm, cộng tới 50 theo thời gian còn lại. */
export function scoreFor(ok: boolean, remaining: number, seconds: number): number {
  return ok ? 100 + Math.round((50 * Math.max(0, remaining)) / seconds) : 0;
}

const key = (clanId: string, userId: string) => `quiz:${clanId}:${userId}`;

export function loadResult(clanId: string, userId: string): QuizResult | null {
  try {
    const r = JSON.parse(localStorage.getItem(key(clanId, userId)) ?? "null") as QuizResult | null;
    return r && r.week === weekKey() ? r : null;
  } catch {
    return null;
  }
}

/** Chỉ lượt đầu trong tuần được tính. */
export function saveResult(clanId: string, userId: string, result: QuizResult): void {
  if (loadResult(clanId, userId)) return;
  try {
    localStorage.setItem(key(clanId, userId), JSON.stringify(result));
  } catch {
    // trình duyệt chặn lưu trữ
  }
}
