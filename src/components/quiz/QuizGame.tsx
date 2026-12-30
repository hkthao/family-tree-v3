/** Màn chơi toàn màn hình: đếm ngược, đồng hồ vòng, 4 ô đáp án, chuỗi đúng, hiệu ứng và màn kết quả. */
import { t } from "@lingui/core/macro";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";

import { IconArrowRight, IconCheck, IconFlame, IconStar, IconX } from "@/components/icons";
import { KinshipPathCard } from "@/components/KinshipPathCard";
import { Confetti } from "@/components/quiz/Confetti";
import { domainLabel } from "@/components/quiz/domainLabel";
import { isMuted, play, setMuted } from "@/components/quiz/sfx";
import type { QuizQuestion } from "@/lib/quiz/generate";
import { scoreFor, weekKey, type QuizResult } from "@/lib/quiz/progress";
import { lockBodyScroll } from "@/lib/scrollLock";
import { readQuizTheme } from "@/components/quiz/quizTheme";

import "./quiz.css";

const LETTERS = ["A", "B", "C", "D"];

export function QuizOverlay({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const trigger = document.activeElement;
    const unlock = lockBodyScroll();
    dialog.current?.focus();
    return () => {
      unlock();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  function keepFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
      "a[href], button:not(:disabled), input:not(:disabled), summary",
    )).filter((item) => !item.closest("details:not([open])") || item.matches("summary"));
    const active = document.activeElement as HTMLElement;
    const index = items.indexOf(active);
    if (index === -1 && active !== event.currentTarget) return;
    const target = event.shiftKey
      ? index <= 0 ? items[items.length - 1] : undefined
      : index === -1 || index === items.length - 1 ? items[0] : undefined;
    if (target) {
      event.preventDefault();
      target.focus();
    }
  }

  return createPortal(
    <div ref={dialog} tabIndex={-1} className="qz" data-theme={readQuizTheme()} role="dialog" aria-modal="true"
      aria-label={t`Đố vui dòng họ`} onKeyDown={keepFocus}>
      <div className="qz-wrap">{children}</div>
    </div>,
    document.body,
  );
}

export function QuizGame({
  questions,
  practice,
  clanId,
  onFinish,
  onQuit,
}: {
  questions: QuizQuestion[];
  practice: boolean;
  clanId: string;
  onFinish: (r: QuizResult) => void;
  onQuit: () => void;
}) {
  const [count, setCount] = useState(3);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null); // -1 = hết giờ
  const [remaining, setRemaining] = useState(questions[0].seconds);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [gain, setGain] = useState(0);
  const [muted, setMute] = useState(isMuted);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const marks = useRef<QuizResult["marks"]>([]);
  const deadline = useRef(0);
  const [week] = useState(weekKey); // lượt thuộc tuần lúc bắt đầu, kể cả khi chơi qua giao tuần
  const q = questions[index];
  const answered = picked !== null;
  const right = picked === q.answer;
  const low = !practice && !answered && remaining <= 5;

  useEffect(() => {
    if (count === 0) return;
    play("go");
    const id = window.setTimeout(() => setCount(count - 1), 700);
    return () => window.clearTimeout(id);
  }, [count]);

  function answer(choice: number, left: number) {
    const ok = choice === q.answer;
    marks.current[index] = { domain: q.domain, ok };
    const points = practice ? (ok ? 100 : 0) : scoreFor(ok, left, q.seconds);
    setPicked(choice);
    setGain(points);
    setScore((s) => s + points);
    setStreak((s) => (ok ? s + 1 : 0));
    play(ok ? "right" : "wrong");
    navigator.vibrate?.(ok ? 30 : [60, 40, 60]);
  }

  useEffect(() => {
    if (practice || answered || count > 0) return;
    const end = Date.now() + q.seconds * 1000;
    deadline.current = end;
    let lastTick = 6;
    const id = window.setInterval(() => {
      const left = (end - Date.now()) / 1000;
      setRemaining(Math.max(0, left));
      if (left <= 0) answer(-1, 0);
      else if (Math.ceil(left) < lastTick) {
        lastTick = Math.ceil(left);
        play("tick");
      }
    }, 200);
    return () => window.clearInterval(id);
    // Đồng hồ chỉ chạy lại khi sang câu khác, vừa trả lời hoặc hết đếm ngược.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, answered, count]);

  useEffect(() => {
    if (count === 0) questionHeading.current?.focus();
  }, [count, index]);

  function next() {
    if (index + 1 === questions.length) {
      const list = marks.current;
      onFinish({ week, score, correct: list.filter((m) => m.ok).length, total: list.length, marks: list });
      return;
    }
    setRemaining(questions[index + 1].seconds);
    setPicked(null);
    setIndex(index + 1);
  }

  return (
    <QuizOverlay onClose={onQuit}>
      <div className="qz-hud">
        <button type="button" className="qz-chip qz-icon-button" onClick={onQuit} aria-label={t`Thoát`}><IconX aria-hidden="true" /></button>
        <div className="qz-round">
          <strong>{count > 0 ? t`Chuẩn bị` : t`Câu ${index + 1}/${questions.length}`}</strong>
          <span>{domainLabel(q.domain)}</span>
        </div>
        <div className="flex gap-2">
          <button type="button" className="qz-chip qz-icon-button" aria-label={muted ? t`Bật âm thanh` : t`Tắt âm thanh`} onClick={() => { setMuted(!muted); setMute(!muted); }}>
            {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
          </button>
          <span className="qz-chip tabular-nums"><IconStar aria-hidden="true" />{t`${score} điểm`}</span>
        </div>
      </div>

      {count > 0 ? (
        <div className="qz-count" aria-live="assertive"><span key={count}>{count}</span></div>
      ) : (
        <>
          <div className="flex gap-1" aria-hidden="true">
            {questions.map((x, i) => (
              <span key={x.id} className="qz-dot" data-s={i < index || (i === index && answered) ? (marks.current[i]?.ok ? "ok" : "no") : i === index ? "now" : ""} />
            ))}
          </div>
          {streak >= 2 && (
            <p className="text-center"><span className="qz-chip"><IconFlame aria-hidden="true" />{t`Đúng liên tiếp ${streak}`}</span></p>
          )}

          <div>
            {!practice && (
              <div className="qz-ring" data-low={low} style={{ background: `conic-gradient(${low ? "hsl(var(--destructive))" : "hsl(var(--accent))"} ${(360 * remaining) / q.seconds}deg, hsl(var(--muted)) 0)` }}>
                <span role="timer">{Math.ceil(remaining)}</span>
              </div>
            )}
            <h2 ref={questionHeading} tabIndex={-1} key={q.id} className="qz-card">{q.prompt}</h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" key={`o-${q.id}`}>
            {q.options.map((o, i) => (
              <button
                key={o}
                type="button"
                className="qz-opt"
                data-s={!answered ? undefined : i === q.answer ? "right" : i === picked ? "wrong" : "dim"}
                disabled={answered}
                onClick={() => {
                  if (practice) return answer(i, 0);
                  // Đồng hồ trên màn chỉ cập nhật 200 ms một lần: đối chiếu lại hạn ngay lúc bấm.
                  const left = (deadline.current - Date.now()) / 1000;
                  answer(left > 0 ? i : -1, Math.max(0, left));
                }}
              >
                <b aria-hidden>{answered && i === q.answer ? <IconCheck /> : answered && i === picked ? <IconX /> : LETTERS[i]}</b>
                <span>{o}</span>
              </button>
            ))}
          </div>

          {answered && (
            <div className="space-y-3 pb-2" aria-live="polite">
              <p className="text-center text-lg font-extrabold">{right ? t`Chính xác!` : picked === -1 ? t`Hết giờ rồi!` : t`Tiếc quá!`} {gain > 0 && <span className="qz-gain">+{t`${gain} điểm`}</span>}</p>
              {q.note && <p className="rounded-md bg-muted p-3">{q.note}</p>}
              <div className="flex flex-wrap items-center justify-center gap-3">
                {q.personId && (
                  <Link className="qz-chip" to={`/clans/${clanId}/people/${q.personId}`} target="_blank">{t`Xem trong gia phả`}</Link>
                )}
                <button type="button" className="qz-go" onClick={next} autoFocus>{index + 1 === questions.length ? t`Xem kết quả` : t`Câu tiếp`} <IconArrowRight aria-hidden="true" /></button>
              </div>
              {q.path && <div className="text-foreground"><KinshipPathCard steps={q.path} /></div>}
            </div>
          )}
          {answered && right && <Confetti key={q.id} count={36} />}
        </>
      )}
    </QuizOverlay>
  );
}

export function QuizCelebration({ result, onClose, children }: { result: QuizResult; onClose: () => void; children: ReactNode }) {
  const ratio = result.correct / result.total;
  const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.3 ? 1 : 0;
  useEffect(() => {
    play("win");
  }, []);

  return (
    <QuizOverlay onClose={onClose}>
      {stars >= 2 && <Confetti count={90} />}
      <button type="button" className="qz-chip qz-icon-button self-start" onClick={onClose} aria-label={t`Đóng`}>
        <IconX aria-hidden="true" />
      </button>
      <div className="qz-stars" aria-hidden="true">
        {[0, 1, 2].map((i) => <IconStar key={i} data-earned={i < stars} />)}
      </div>
      {children}
    </QuizOverlay>
  );
}
