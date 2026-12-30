import { t } from "@lingui/core/macro";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import {
  IconBook, IconCheck, IconChevronDown, IconClock, IconList, IconMapPin,
  IconPlay, IconShare2, IconSparkles, IconUser, IconUsers, IconX,
} from "@/components/icons";
import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";
import { QuizBoard, useQuizScores } from "@/components/quiz/QuizBoard";
import { QUIZ_THEMES, readQuizTheme, saveQuizTheme } from "@/components/quiz/quizTheme";
import { quizTitle } from "@/components/quiz/quizTitle";
import { domainLabel } from "@/components/quiz/domainLabel";
import { QuizCelebration, QuizGame } from "@/components/quiz/QuizGame";
import { shareInvite, shareResult } from "@/components/quiz/quizShare";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import type { KinshipRegion } from "@/lib/kinshipRegion";
import { quizScoresKey, saveQuizScore } from "@/lib/queries/quizScores";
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
  const [region, setRegion] = useState<KinshipRegion>(() => {
    const stored = localStorage.getItem(REGION_KEY);
    return stored === "trung" || stored === "nam" ? stored : "bac";
  });
  const [domain, setDomain] = useState<QuizDomain>();
  const [theme, setTheme] = useState(readQuizTheme);
  const [mode, setMode] = useState<"weekly" | "practice">("weekly");
  const [run, setRun] = useState<Run | null>(null);
  const [done, setDone] = useState<(QuizResult & { practice: boolean }) | null>(null);
  const saved = loadResult(clan.id, userId);

  const weekly = useMemo(() => (data ? buildQuiz(data, `${clan.id}:${weekKey()}`, region) : []), [data, clan.id, region]);
  const playable = weekly.length >= MIN_QUESTIONS;
  const url = `${window.location.origin}/clans/${clan.id}/do-vui`;

  // Mảng nào ra được câu: mảng chưa có dữ liệu hiện khoá để người trong họ biết mà bổ sung.
  const available = useMemo(() => new Set(data ? QUIZ_DOMAINS.filter((d) => buildQuiz(data, clan.id, region, 1, d).length) : []), [data, clan.id, region]);

  const selectedDomain = domain && available.has(domain) ? domain : undefined;
  const canPlayWeekly = playable && !saved && !selectedDomain;
  const practice = mode === "practice" || !canPlayWeekly;
  const canStart = playable || Boolean(selectedDomain);

  function start() {
    if (!data || !canStart) return;
    const questions = practice
      ? buildQuiz(data, `${clan.id}:${Math.random()}`, region, undefined, selectedDomain)
      : weekly;
    if (questions.length) setRun({ practice, questions });
  }

  function invite() {
    void shareInvite(clan.name, weekly.find((q) => q.safe), url, weekly.length);
  }

  function finish(r: QuizResult) {
    if (!run) return;
    if (!run.practice) saveResult(clan.id, userId, r);
    setDone({ ...r, practice: run.practice });
    setRun(null);
  }

  return (
    <div className="qz-page space-y-4">
      <PageHeader
        icon={<IconSparkles />}
        title={t`Đố vui dòng họ`}
        description={t`Bạn biết gì về dòng họ mình?`}
        helpLink={<PageGuide page="do-vui" options={{ isMember }} />}
      />

      {!isMember && <p className="text-muted-foreground">{t`Bạn cần là thành viên dòng họ để chơi.`}</p>}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}
      {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}

      {isMember && data && (
        <div className={saved ? "qz-lobby qz-lobby-saved" : "qz-lobby"}>
          <Card collapsible={false} className="qz-setup">
            <CardContent className="space-y-5">
              <fieldset className="min-w-0">
                <legend className="qz-step"><span aria-hidden="true">1</span>{t`Xưng hô theo miền`}</legend>
                <div className="grid grid-cols-3 gap-2">
                  {([["bac", t`Bắc`], ["trung", t`Trung`], ["nam", t`Nam`]] as const).map(([value, label]) => (
                    <Choice key={value} name="quiz-region" checked={region === value} onSelect={() => {
                      setRegion(value);
                      localStorage.setItem(REGION_KEY, value);
                    }}>
                      <IconMapPin />{label}
                    </Choice>
                  ))}
                </div>
              </fieldset>

              <fieldset className="min-w-0">
                <legend className="qz-step"><span aria-hidden="true">2</span>{t`Mảng câu hỏi`}</legend>
                <div className="qz-domains">
                  <Choice name="quiz-domain" checked={!selectedDomain && playable} disabled={!playable} onSelect={() => setDomain(undefined)}>
                    <IconList />{t`Tất cả mảng`}
                  </Choice>
                  {QUIZ_DOMAINS.map((value) => (
                    <Choice key={value} name="quiz-domain" checked={selectedDomain === value} disabled={!available.has(value)} onSelect={() => setDomain(value)}>
                      <IconBook />{domainLabel(value)}
                    </Choice>
                  ))}
                </div>
                {!playable ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {available.size
                      ? t`Gia phả chưa đủ dữ liệu cho lượt chơi tuần. Bạn có thể luyện ở các mảng đang mở.`
                      : t`Gia phả chưa đủ dữ liệu để ra đề. Hãy bổ sung quan hệ cha mẹ, ngày giỗ, mộ phần.`}{" "}
                    <Link className="text-primary underline" to={`/clans/${clan.id}/people`}>{t`Mở danh bạ`}</Link>
                  </p>
                ) : available.size < QUIZ_DOMAINS.length && (
                  <p className="mt-2 text-sm text-muted-foreground">{t`Mảng bị mờ là chưa đủ dữ liệu.`}</p>
                )}
              </fieldset>

              <fieldset className="min-w-0">
                <legend className="qz-step"><span aria-hidden="true">3</span>{t`Cách chơi`}</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Choice name="quiz-mode" checked={!practice} disabled={!canPlayWeekly} onSelect={() => setMode("weekly")}>
                    <IconClock />{t`Chơi tính điểm`}
                  </Choice>
                  <Choice name="quiz-mode" checked={canStart && practice} disabled={!canStart} onSelect={() => setMode("practice")}>
                    <IconPlay />{t`Chơi luyện`}
                  </Choice>
                </div>
                {canStart && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {saved
                      ? t`Bạn đã có điểm tuần này. Bạn vẫn có thể chơi luyện, không đếm giờ.`
                      : selectedDomain
                        ? t`Chơi theo một mảng là chơi luyện, không đếm giờ.`
                        : practice
                          ? t`Chơi luyện không đếm giờ và không lưu điểm tuần.`
                          : t`${weekly.length} câu có đếm giờ. Trả lời nhanh được thêm điểm. Chỉ lượt đầu trong tuần được tính.`}
                  </p>
                )}
              </fieldset>

              <fieldset className="min-w-0">
                <legend className="qz-step"><span aria-hidden="true">4</span>{t`Nền khi chơi`}</legend>
                <div className="grid grid-cols-3 gap-2">
                  {QUIZ_THEMES.map((value) => (
                    <Choice key={value} name="quiz-theme" checked={theme === value} onSelect={() => {
                      setTheme(value);
                      saveQuizTheme(value);
                    }}>
                      <span className="qz-swatch" data-theme={value} aria-hidden="true" />
                      {{ dem: t`Xanh đêm`, tim: t`Tím than`, ngoc: t`Xanh ngọc` }[value]}
                    </Choice>
                  ))}
                </div>
              </fieldset>
            </CardContent>
            <CardFooter className="flex-wrap justify-end gap-2">
              {playable && (
                <Button variant="outline" onClick={invite}>
                  <IconShare2 className="h-4 w-4" />{t`Chia sẻ`}
                </Button>
              )}
              <Button disabled={!canStart} onClick={start}>
                <IconPlay className="h-4 w-4" />{t`Chơi ngay`}
              </Button>
            </CardFooter>
          </Card>
          {saved && <Result clanId={clan.id} userId={userId} clanName={clan.name} result={{ ...saved, practice: false }} url={url} onInvite={invite} />}
        </div>
      )}

      {isMember && data && (
        // Bề rộng bằng khung chọn ở trên.
        <div className={saved ? undefined : "max-w-[46rem]"}>
          <QuizBoard clanId={clan.id} userId={userId} />
        </div>
      )}

      {run && <QuizGame questions={run.questions} practice={run.practice} clanId={clan.id} onFinish={finish} onQuit={() => setRun(null)} />}
      {done && (
        <QuizCelebration result={done} onClose={() => setDone(null)}>
          <Result clanId={clan.id} userId={userId} clanName={clan.name} result={done} url={url} onInvite={invite} expanded />
          <button type="button" className="qz-go self-center" onClick={() => setDone(null)}>{t`Quay lại`}</button>
        </QuizCelebration>
      )}
    </div>
  );
}

function Choice({ name, checked, disabled, onSelect, children }: {
  name: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <label className="qz-choice">
      <input className="sr-only" type="radio" name={name} checked={checked} disabled={disabled} onChange={onSelect} />
      <span>{children}</span>
    </label>
  );
}

function Result({ clanId, userId, clanName, result, url, onInvite, expanded = false }: {
  clanId: string;
  userId: string;
  clanName: string;
  result: QuizResult & { practice: boolean };
  url: string;
  onInvite: () => void;
  expanded?: boolean;
}) {
  const [player, setPlayer] = useState("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const qc = useQueryClient();
  const scores = useQuizScores(clanId);
  const onBoard = scores.data?.find((r) => r.user_id === userId && r.week === result.week);

  async function save() {
    if (!player.trim() || saving) return;
    setSaving(true);
    try {
      await saveQuizScore(clanId, {
        week: result.week,
        player_name: player,
        score: result.score,
        correct: result.correct,
        total: result.total,
      });
      await qc.invalidateQueries({ queryKey: quizScoresKey(clanId) });
      toast.success(t`Đã lưu điểm lên bảng xếp hạng.`);
    } catch (err) {
      toast.error(t`Không lưu được điểm`, { description: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }
  const byDomain = new Map<QuizDomain, { ok: number; total: number }>();
  for (const m of result.marks) {
    const d = byDomain.get(m.domain) ?? { ok: 0, total: 0 };
    byDomain.set(m.domain, { ok: d.ok + (m.ok ? 1 : 0), total: d.total + 1 });
  }
  const { title, Icon: TitleIcon, tone } = quizTitle(result.correct, result.total);
  const wrong = result.total - result.correct;

  return (
    <Card collapsible={false} className="qz-result">
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="qz-medal" data-tone={tone} aria-hidden="true"><TitleIcon /></div>
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">{result.practice ? t`Kết quả chơi luyện` : t`Kết quả tuần này`}</h2>
            <p className="text-sm text-muted-foreground">{title}</p>
          </div>
          <p className="text-right text-xl font-bold tabular-nums text-primary">{t`${result.score} điểm`}</p>
        </div>
        <p className="text-sm font-medium tabular-nums">{t`Đúng ${result.correct}/${result.total} câu · Sai ${wrong} câu`}</p>
        <ol className="flex flex-wrap gap-1.5" aria-label={t`Kết quả từng câu`}>
          {result.marks.map((mark, index) => (
            <li key={index} className="qz-mark" data-ok={mark.ok}>
              <span className="sr-only">{mark.ok ? t`Câu ${index + 1}: Đúng` : t`Câu ${index + 1}: Sai`}</span>
              {mark.ok ? <IconCheck aria-hidden="true" /> : <IconX aria-hidden="true" />}
            </li>
          ))}
        </ol>
        <details open={expanded || undefined}>
          <summary className="qz-details"><IconChevronDown aria-hidden="true" />{t`Điểm theo mảng`}</summary>
          <ul className="qz-breakdown">
            {[...byDomain].map(([value, { ok, total }]) => (
              <li key={value}>
                <div className="flex justify-between gap-2 text-sm">
                  <span>{domainLabel(value)}</span>
                  <span className="shrink-0 tabular-nums">{ok}/{total}</span>
                </div>
                <progress aria-label={domainLabel(value)} value={ok} max={total} />
              </li>
            ))}
          </ul>
        </details>
        {!result.practice && (
          <>
            <Input icon={<IconUser />} value={player} maxLength={30} onChange={(e) => setPlayer(e.target.value)}
              aria-label={t`Tên của bạn`} placeholder={t`Tên của bạn (hiện trên bảng và ảnh)`} />
            {onBoard ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <IconCheck className="h-4 w-4" aria-hidden="true" />
                {t`Điểm tuần này đã lên bảng với tên “${onBoard.player_name}”.`}
              </p>
            ) : scores.data && (
              <Button type="button" className="w-full" disabled={!player.trim() || saving} onClick={() => void save()}>
                {saving ? t`Đang lưu…` : t`Lưu điểm`}
              </Button>
            )}
          </>
        )}
      </CardContent>
      {!result.practice && (
        <CardFooter className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button variant="outline" onClick={onInvite}><IconUsers className="h-4 w-4" />{t`Rủ người nhà`}</Button>
          <Button onClick={() => void shareResult(clanName, player || onBoard?.player_name || "", result, url)}>
            <IconShare2 className="h-4 w-4" />{t`Khoe điểm`}
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
