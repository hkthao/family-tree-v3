import { describe, expect, it } from "vitest";

import { rankQuizScores, type QuizScore } from "@/lib/queries/quizScores";

const row = (user_id: string, week: string, score: number, day: number): QuizScore => ({
  user_id, week, score, player_name: `${user_id}-${week}`, correct: 1, total: 10,
  created_at: `2026-12-${String(day).padStart(2, "0")}T00:00:00Z`,
});

describe("rankQuizScores", () => {
  const rows = [row("a", "2026-W50", 100, 10), row("b", "2026-W51", 300, 15), row("a", "2026-W51", 300, 16)];

  it("tuần: bằng điểm thì ai đạt trước đứng trên", () => {
    expect(rankQuizScores(rows, "2026-W51").map((r) => r.userId)).toEqual(["b", "a"]);
  });

  it("mọi tuần: cộng điểm và lấy tên gần nhất", () => {
    expect(rankQuizScores(rows)[0]).toEqual({ userId: "a", name: "a-2026-W51", score: 400, weeks: 2, correct: 2, total: 20 });
  });
});
