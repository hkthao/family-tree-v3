import { t } from "@lingui/core/macro";
import { Crown, Medal, Sprout, type LucideIcon } from "lucide-react";

export type QuizTone = "gold" | "silver" | "green";

/** Danh hiệu theo tỉ lệ câu đúng, mỗi danh hiệu một biểu tượng và màu riêng. */
export function quizTitle(correct: number, total: number): { title: string; Icon: LucideIcon; tone: QuizTone } {
  const ratio = total > 0 ? correct / total : 0;
  if (ratio >= 0.9) return { title: t`Người giữ gia phả`, Icon: Crown, tone: "gold" };
  if (ratio >= 0.6) return { title: t`Rành gia phả`, Icon: Medal, tone: "silver" };
  return { title: t`Cháu ngoan đang học`, Icon: Sprout, tone: "green" };
}
