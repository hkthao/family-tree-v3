/** Bảng xếp hạng Đố vui trong một dòng họ: tuần này và mọi tuần. */
import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { IconAward } from "@/components/icons";
import { CardIcon } from "@/components/CardIcon";
import { Card, CardContent } from "@/components/ui/card";
import { TAB_BAR_IN_FRAME, UnderlineTabs } from "@/components/ui/underline-tabs";
import { listQuizScores, quizScoresKey, rankQuizScores } from "@/lib/queries/quizScores";
import { weekKey } from "@/lib/quiz/progress";
import { quizTitle } from "@/components/quiz/quizTitle";

import "./quiz.css";

const TOP = 10;

export function useQuizScores(clanId: string) {
  return useQuery({ queryKey: quizScoresKey(clanId), queryFn: () => listQuizScores(clanId) });
}

export function QuizBoard({ clanId, userId }: { clanId: string; userId: string }) {
  const { data, isError, refetch } = useQuizScores(clanId);
  const [all, setAll] = useState(false);
  // Máy chủ chưa có bảng xếp hạng thì ẩn hẳn mục này.
  if (data === null || (data === undefined && !isError)) return null;

  const ranks = rankQuizScores(data ?? [], all ? undefined : weekKey());
  const mine = ranks.findIndex((r) => r.userId === userId);
  // Luôn thấy hạng của mình, kể cả khi đứng ngoài nhóm đầu.
  const shown = ranks.map((r, index) => ({ ...r, place: index + 1 })).filter((r) => r.place <= TOP || r.userId === userId);

  return (
    <Card collapsible={false}>
      <CardContent className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <CardIcon><IconAward /></CardIcon>
          {t`Bảng xếp hạng`}
        </h2>
        <UnderlineTabs
          ariaLabel={t`Chọn thời gian`}
          className={TAB_BAR_IN_FRAME}
          value={all ? "all" : "week"}
          onChange={(value) => setAll(value === "all")}
          tabs={[
            { id: "week", label: t`Tuần này` },
            { id: "all", label: t`Mọi tuần` },
          ]}
        />
        {isError ? (
          <p className="text-muted-foreground">
            {t`Không tải được bảng xếp hạng.`}{" "}
            <button type="button" className="text-primary underline" onClick={() => void refetch()}>{t`Thử lại`}</button>
          </p>
        ) : ranks.length === 0 ? (
          <p className="text-muted-foreground">{t`Chưa có ai lưu điểm. Chơi tính điểm rồi bấm “Lưu điểm” để đứng tên đầu tiên.`}</p>
        ) : (
          <ol className="divide-y">
            {shown.map((r) => (
              <li key={r.userId} className={`flex items-center gap-3 py-2 ${r.userId === userId ? "font-semibold text-primary" : ""}`}>
                                {/* Số hạng nằm như huy hiệu ở góc trên phải của biểu tượng danh hiệu. */}
                <span className="relative flex-none">
                  <Medal correct={r.correct} total={r.total} />
                  <span className="qz-place">{r.place}</span>
                </span>
                <span className="min-w-0 flex-1 break-words">
                  {r.name}
                  {r.userId === userId && <span className="font-normal text-muted-foreground"> {t`(bạn)`}</span>}
                  <span className="block text-sm font-normal text-muted-foreground">{quizTitle(r.correct, r.total).title}</span>
                </span>
                <span className="shrink-0 tabular-nums">{t`${r.score} điểm`}</span>
              </li>
            ))}
          </ol>
        )}
        {mine < 0 && ranks.length > 0 && <p className="text-sm text-muted-foreground">{t`Bạn chưa có tên trong bảng này.`}</p>}
      </CardContent>
    </Card>
  );
}

function Medal({ correct, total }: { correct: number; total: number }) {
  const { Icon, tone } = quizTitle(correct, total);
  return (
    <span className="qz-medal" data-tone={tone} aria-hidden="true">
      <Icon />
    </span>
  );
}
