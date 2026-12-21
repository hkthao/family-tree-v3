import { supabase } from "@/lib/supabase";

export interface QuizScore {
  user_id: string;
  week: string;
  player_name: string;
  score: number;
  correct: number;
  total: number;
  created_at: string;
}

export interface QuizRank {
  userId: string;
  name: string;
  score: number;
  /** Số tuần đã chơi. */
  weeks: number;
  /** Tổng câu đúng và tổng câu, để xét danh hiệu. */
  correct: number;
  total: number;
}

export const quizScoresKey = (clanId: string) => ["quiz-scores", clanId] as const;

/** Máy chủ chưa có bảng xếp hạng (chưa chạy migration) → null, trang vẫn chơi được. */
export async function listQuizScores(clanId: string): Promise<QuizScore[] | null> {
  const { data, error } = await supabase
    .from("quiz_scores")
    .select("user_id, week, player_name, score, correct, total, created_at")
    .eq("clan_id", clanId)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return null;
    throw new Error(error.message);
  }
  return data ?? [];
}

/** Lượt đầu trong tuần mới được tính; lưu lần hai coi như đã có. */
export async function saveQuizScore(
  clanId: string,
  entry: { week: string; player_name: string; score: number; correct: number; total: number },
): Promise<void> {
  const { error } = await supabase
    .from("quiz_scores")
    .insert({ clan_id: clanId, ...entry, player_name: entry.player_name.trim().slice(0, 60) });
  if (error && error.code !== "23505") throw new Error(error.message);
}

/** Xếp theo tổng điểm; bằng điểm thì ai đạt trước đứng trên. `week` bỏ trống = mọi tuần. */
export function rankQuizScores(rows: QuizScore[], week?: string): QuizRank[] {
  const byUser = new Map<string, QuizRank & { at: string; named: string }>();
  for (const row of rows) {
    if (week && row.week !== week) continue;
    const seen = byUser.get(row.user_id);
    if (!seen) {
      byUser.set(row.user_id, {
        userId: row.user_id,
        name: row.player_name,
        score: row.score,
        weeks: 1,
        correct: row.correct,
        total: row.total,
        at: row.created_at,
        named: row.created_at,
      });
      continue;
    }
    seen.score += row.score;
    seen.weeks += 1;
    seen.correct += row.correct;
    seen.total += row.total;
    if (row.created_at > seen.at) seen.at = row.created_at;
    // Tên lấy theo lần lưu gần nhất.
    if (row.created_at > seen.named) {
      seen.name = row.player_name;
      seen.named = row.created_at;
    }
  }
  return [...byUser.values()]
    .sort((a, b) => b.score - a.score || a.at.localeCompare(b.at))
    .map(({ at: _at, named: _named, ...rank }) => rank);
}
