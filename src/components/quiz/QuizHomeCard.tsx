/** Thẻ "Đố vui dòng họ" luôn hiện ở trang chủ dòng họ (bản chơi thử). */
import { t } from "@lingui/core/macro";
import { useMemo } from "react";
import { Link } from "react-router-dom";

import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { IconSparkles } from "@/components/icons";
import { shareInvite } from "@/components/quiz/quizShare";
import { buildQuiz, MIN_QUESTIONS } from "@/lib/quiz/generate";
import { loadResult, weekKey } from "@/lib/quiz/progress";
import { useQuizData } from "@/lib/quiz/useQuizData";

/** Liên kết chữ ở chân thẻ, giống các thẻ khác; cao đủ để bấm trên điện thoại. */

export function QuizHomeCard({ clanId, clanName, userId, disabled, sideColumn }: { clanId: string; clanName: string; userId: string; disabled?: string[] | null; sideColumn?: boolean }) {
  const { data } = useQuizData(clanId, userId, disabled);
  const questions = useMemo(() => (data ? buildQuiz(data, `${clanId}:${weekKey()}`, "bac") : []), [data, clanId]);
  if (!data) return null;
  const result = loadResult(clanId, userId);
  const playable = questions.length >= MIN_QUESTIONS;
  const teaser = questions.find((q) => q.safe);
  const to = `/clans/${clanId}/do-vui`;

  const title = t`Đố vui dòng họ`;
  const played = !!result && playable;

  // Cùng khung thẻ với các khối khác; nút nằm ở chân thẻ nên tự lấy cỡ chuẩn của app (h-10).
  return (
    <SectionCard
      id="home-quiz"
      icon={<IconSparkles />}
      title={title}
      description={
        !playable
          ? t`Xem cần bổ sung gì để có câu đố về dòng họ.`
          : played
            ? t`Xem kết quả đố vui của bạn tuần này.`
            : t`Thử trả lời vài câu hỏi về dòng họ mình.`
      }
      sideColumnSubtitle={sideColumn ? t`Thử vài câu hỏi về họ mình` : undefined}
      rowSubtitle
      toggleStyle="chevron"
      footer={
        <>
          {playable && !played && (
            <button type="button" className={`${CARD_TEXT_ACTION} -ml-2 mr-auto`} onClick={() => void shareInvite(clanName, teaser, `${window.location.origin}${to}`, questions.length)}>
              {t`Rủ người nhà`}
            </button>
          )}
          <Link to={playable ? to : `/clans/${clanId}/people`} className={`${CARD_TEXT_ACTION} -mr-2`}>
            {!playable ? t`Bổ sung thông tin →` : played ? t`Xem kết quả →` : t`Chơi ngay →`}
          </Link>
        </>
      }
    >
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-base font-medium">
          {!playable
            ? t`Bổ sung quan hệ, ngày giỗ, mộ phần để mở đố vui cho cả họ.`
            : played
              ? t`Đố vui tuần này: đúng ${result.correct}/${result.total}, ${result.score} điểm`
              : t`Bạn biết gì về dòng họ của mình? Chơi vài câu cho vui nhé!`}
        </p>
        <img src="/mascot/dragon.svg" alt="" className="h-auto w-16 shrink-0" />
      </div>
    </SectionCard>
  );
}
