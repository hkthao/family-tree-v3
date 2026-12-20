/**
 * "Bạn biết gì về dòng họ mình?" (bản chơi thử, docs/plan-quiz-dong-ho.md). Câu hỏi sinh ở trình duyệt từ dữ liệu thành viên
 * được xem; điểm lưu trên máy. Bảng xếp hạng và link cho người nhà cần máy chủ, chưa có.
 */
import { t } from "@lingui/core/macro";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { IconShare2, IconSparkles } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { domainLabel } from "@/components/quiz/domainLabel";
import { QuizCelebration, QuizGame } from "@/components/quiz/QuizGame";
import { shareInvite, shareResult } from "@/components/quiz/quizShare";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import type { KinshipRegion } from "@/lib/kinshipRegion";
import { buildQuiz, MIN_QUESTIONS, QUIZ_DOMAINS, type QuizDomain, type QuizQuestion } from "@/lib/quiz/generate";
import { loadResult, saveResult, weekKey, type QuizResult } from "@/lib/quiz/progress";
import { useQuizData } from "@/lib/quiz/useQuizData";

const REGION_KEY = "quiz:region";

interface Run {
  questions: QuizQuestion[];
  practice: boolean;
}

export default function Quiz() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const isMember = effectiveRole(clan) !== null;
  const { data, isLoading, error } = useQuizData(clan.id, userId, clan.disabled_features, isMember);
  const [region, setRegion] = useState<KinshipRegion>(() => (localStorage.getItem(REGION_KEY) as KinshipRegion) || "bac");
  const [run, setRun] = useState<Run | null>(null);
  const [done, setDone] = useState<(QuizResult & { practice: boolean }) | null>(null);
  const saved = loadResult(clan.id, userId);

  const weekly = useMemo(() => (data ? buildQuiz(data, `${clan.id}:${weekKey()}`, region) : []), [data, clan.id, region]);
  const playable = weekly.length >= MIN_QUESTIONS;
  const url = `${window.location.origin}/clans/${clan.id}/do-vui`;

  // Mảng nào ra được câu: mảng chưa có dữ liệu hiện khoá để người trong họ biết mà bổ sung.
  const available = useMemo(() => new Set(data ? QUIZ_DOMAINS.filter((d) => buildQuiz(data, clan.id, region, 1, d).length) : []), [data, clan.id, region]);

  function start(practice: boolean, only?: QuizDomain) {
    if (!data) return;
    setDone(null);
    setRun({ practice, questions: practice ? buildQuiz(data, `${clan.id}:${Math.random()}`, region, undefined, only) : weekly });
  }

  function finish(r: QuizResult) {
    if (!run) return;
    if (!run.practice) saveResult(clan.id, userId, r);
    setDone({ ...r, practice: run.practice });
    setRun(null);
  }

  const shown = saved ? { ...saved, practice: false } : null;

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <PageHeader icon={<IconSparkles />} title={t`Đố vui dòng họ`} description={t`Bạn biết gì về dòng họ mình?`} />

      {!isMember && <p className="text-sm text-muted-foreground">{t`Bạn cần là thành viên dòng họ để chơi.`}</p>}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}
      {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}

      {run && <QuizGame questions={run.questions} practice={run.practice} clanId={clan.id} onFinish={finish} onQuit={() => setRun(null)} />}
      {done && (
        <QuizCelebration result={done} onClose={() => setDone(null)}>
          <Result clanName={clan.name} result={done} url={url} onInvite={() => void shareInvite(clan.name, weekly.find((q) => q.safe), url, weekly.length)} />
          <button type="button" className="qz-go self-center" onClick={() => start(true)}>{t`Chơi luyện`}</button>
        </QuizCelebration>
      )}

      {data && (
          <>
            {shown && <Result clanName={clan.name} result={shown} url={url} onInvite={() => void shareInvite(clan.name, weekly.find((q) => q.safe), url, weekly.length)} />}
            <Card collapsible={false}>
              <CardContent className="space-y-3 pt-5">
                {playable ? (
                  <>
                    <p className="text-sm">{t`${weekly.length} câu, mỗi câu có đếm giờ. Trả lời nhanh được thêm điểm, chỉ lượt đầu trong tuần được tính.`}</p>
                    <div className="grid grid-cols-3 gap-2 text-sm sm:flex sm:items-center">
                      <span className="col-span-3 text-muted-foreground">{t`Xưng hô theo miền`}</span>
                      {([["bac", t`Bắc`], ["trung", t`Trung`], ["nam", t`Nam`]] as const).map(([v, label]) => (
                        <Button key={v} size="sm" variant={region === v ? "default" : "outline"} onClick={() => { setRegion(v); localStorage.setItem(REGION_KEY, v); }}>
                          {label}
                        </Button>
                      ))}
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                      {!saved && <Button onClick={() => start(false)}>{t`Chơi ngay`}</Button>}
                      <Button variant="outline" onClick={() => start(true)}>{t`Chơi luyện (không đếm giờ)`}</Button>
                      <Button variant="outline" onClick={() => void shareInvite(clan.name, weekly.find((q) => q.safe), url, weekly.length)}>
                        <IconShare2 className="mr-1.5 h-4 w-4" />
                        {t`Rủ người nhà`}
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm">{t`Gia phả chưa đủ dữ liệu để ra đề. Hãy bổ sung quan hệ cha mẹ, ngày giỗ, mộ phần.`} <Link className="text-primary underline" to={`/clans/${clan.id}/people`}>{t`Mở danh bạ`}</Link></p>
                )}
                <div className="space-y-1.5 border-t pt-3">
                  <p className="text-sm text-muted-foreground">{t`Luyện theo mảng (${available.size}/${QUIZ_DOMAINS.length} mảng đã có dữ liệu)`}</p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {QUIZ_DOMAINS.map((d) => (
                      <Button key={d} size="sm" variant="outline" className="px-1 text-[13px] sm:text-sm" disabled={!available.has(d)} onClick={() => start(true, d)}>
                        {domainLabel(d)}
                      </Button>
                    ))}
                  </div>
                  {available.size < QUIZ_DOMAINS.length && (
                    <p className="text-xs text-muted-foreground">{t`Mảng bị mờ là chưa đủ dữ liệu. Bổ sung vào gia phả để mở thêm câu hỏi.`}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </>
      )}
    </div>
  );
}

function Result({ clanName, result, url, onInvite }: { clanName: string; result: QuizResult & { practice: boolean }; url: string; onInvite: () => void }) {
  const [player, setPlayer] = useState("");
  const byDomain = new Map<QuizDomain, { ok: number; total: number }>();
  for (const m of result.marks) {
    const d = byDomain.get(m.domain) ?? { ok: 0, total: 0 };
    byDomain.set(m.domain, { ok: d.ok + (m.ok ? 1 : 0), total: d.total + 1 });
  }
  const ratio = result.correct / result.total;
  const title = ratio >= 0.9 ? t`Người giữ gia phả` : ratio >= 0.6 ? t`Rành gia phả` : t`Cháu ngoan đang học`;

  return (
    <Card collapsible={false}>
      <CardContent className="space-y-3 pt-5 text-center text-card-foreground">
        <p className="text-sm text-muted-foreground">{result.practice ? t`Kết quả chơi luyện` : t`Kết quả tuần này`}</p>
        <p className="text-5xl font-bold text-primary">{result.correct}/{result.total}</p>
        <p className="font-semibold">{title} · {t`${result.score} điểm`}</p>
        <p aria-hidden className="text-lg">{result.marks.map((m) => (m.ok ? "✅" : "❌")).join("")}</p>
        <ul className="mx-auto max-w-xs space-y-1 text-sm">
          {[...byDomain].map(([d, v]) => (
            <li key={d} className="flex justify-between">
              <span>{domainLabel(d)}</span>
              <span className="tabular-nums">{v.ok}/{v.total}</span>
            </li>
          ))}
        </ul>
        {!result.practice && (
          <div className="flex flex-col gap-2">
            <Input value={player} maxLength={30} onChange={(e) => setPlayer(e.target.value)} placeholder={t`Tên bạn trên ảnh`} />
            <Button onClick={() => void shareResult(clanName, player, result, url)}>
              <IconShare2 className="mr-1.5 h-4 w-4" />
              {t`Khoe điểm`}
            </Button>
            <Button variant="outline" onClick={onInvite}>{t`Rủ người nhà`}</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
