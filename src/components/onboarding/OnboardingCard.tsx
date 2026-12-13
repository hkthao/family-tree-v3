import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import {
  IconArrowLeft,
  IconArrowRight,
  IconSparkles,
  IconX,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { track } from "@/lib/analytics";
import type {
  Destination,
  OnboardingFlow as Flow,
} from "@/lib/onboarding/types";
import { cn } from "@/lib/utils";

const STEP_LIMIT = 4;

type Entry<Answer> = { id: string; position: number; answer?: Answer };

export function OnboardingCard<Answer, Context>(props: {
  flow: Flow<Answer, Context>;
  context: Context;
  onFinish: (stepId: string, destination?: Destination) => void;
  onSkip: (stepId: string) => void;
  onExit: () => void;
}) {
  return props.flow.steps.length ? (
    <OnboardingSession
      key={`${props.flow.id}:${props.flow.version}`}
      {...props}
    />
  ) : null;
}

function OnboardingSession<Answer, Context>({
  flow,
  context,
  onFinish,
  onSkip,
  onExit,
}: Parameters<typeof OnboardingCard<Answer, Context>>[0]) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const requestedStep = params.get("b");
  const [entries, setEntries] = useState<Record<number, Entry<Answer>>>({
    0: { id: flow.steps[0].id, position: 1 },
  });
  const nextEntry = useRef(1);
  const historyEntry = location.state?.onboardingEntry;
  const validEntry =
    requestedStep &&
    typeof historyEntry === "number" &&
    historyEntry > 0 &&
    entries[historyEntry]?.id === requestedStep;
  const entryId = validEntry ? historyEntry : 0;
  const current = entries[entryId];
  const step = flow.steps.find((item) => item.id === current.id)!;
  const total = flow.maxSteps ?? Math.min(STEP_LIMIT, flow.steps.length);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{
    locationKey: string;
    message: string;
  }>();
  const pending = useRef(false);
  const activeLocation = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opened = useRef(false);
  const lastTrackedStep = useRef("");
  const titleId = useId();

  useEffect(() => {
    activeLocation.current = location.key;
    return () => {
      activeLocation.current = null;
    };
  }, [location.key]);

  useEffect(() => {
    // Chỉ những bước đã đi qua trong phiên này mới có dữ liệu để hiển thị.
    if (requestedStep !== null && !validEntry) {
      const corrected = new URLSearchParams(params);
      corrected.delete("b");
      setParams(corrected, { replace: true });
    }
  }, [params, requestedStep, setParams, validEntry]);

  useEffect(() => {
    if (!opened.current) {
      track(`onboarding_${flow.id}_open`, { step: flow.steps[0].id });
      opened.current = true;
    }
  }, [flow]);

  useEffect(() => {
    const position = `${current.position}:${step.id}`;
    if (lastTrackedStep.current !== position) {
      track(`onboarding_${flow.id}_step`, { step: step.id });
      lastTrackedStep.current = position;
    }
    heading.current?.focus({ preventScroll: true });
  }, [flow.id, current.position, step.id]);

  const ready =
    step.canContinue?.(current.answer, context) ??
    (step.kind === "info" || current.answer !== undefined);
  const nextLabel =
    typeof step.nextLabel === "function"
      ? step.nextLabel(context)
      : step.nextLabel;
  // Chưa đủ để đi tiếp: nút nói rõ còn thiếu gì thay vì chỉ mờ đi (dễ tưởng hỏng).
  const waitingLabel =
    busy || ready
      ? undefined
      : typeof step.waitingLabel === "function"
        ? step.waitingLabel(context)
        : step.waitingLabel;

  async function next() {
    if (pending.current || !ready) return;
    setError(undefined);
    try {
      const result = step.next(current.answer, context);
      if (typeof result === "string") {
        if (
          current.position >= total ||
          !flow.steps.some((item) => item.id === result)
        ) {
          setError({
            locationKey: location.key,
            message: t`Chưa mở được bước tiếp theo.`,
          });
          return;
        }
        const id = nextEntry.current++;
        setEntries((previous) => ({
          ...previous,
          [id]: { id: result, position: current.position + 1 },
        }));
        const nextParams = new URLSearchParams(params);
        nextParams.set("b", result);
        setParams(nextParams, { state: { onboardingEntry: id } });
        return;
      }
      pending.current = true;
      setBusy(true);
      const destination =
        typeof result.done === "function" ? await result.done() : result.done;
      if (activeLocation.current === location.key) {
        onFinish(step.id, destination || undefined);
      }
    } catch (err) {
      if (activeLocation.current === location.key) {
        setError({
          locationKey: location.key,
          message:
            err instanceof Error
              ? err.message
              : t`Chưa thực hiện được. Bạn thử lại nhé.`,
        });
      }
    } finally {
      pending.current = false;
      if (activeLocation.current !== null) setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      className="relative w-full max-w-xl rounded-3xl border border-border bg-card text-card-foreground shadow-xl"
    >
      <Button
        type="button"
        variant="ghost"
        disabled={busy}
        onClick={onExit}
        className="absolute right-2 top-2 h-11 gap-1 px-2 text-muted-foreground sm:right-3 sm:top-3"
      >
        <IconX className="size-4" aria-hidden="true" />
        <Trans>Thoát</Trans>
      </Button>
      <div className="px-5 pb-4 pt-6 sm:px-8 sm:pt-8">
        <div className="mb-5 flex flex-col items-center gap-4 text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <IconSparkles className="size-7" aria-hidden="true" />
          </span>
          <div
            className="flex w-full max-w-[16rem] items-center gap-1.5"
            role="group"
            aria-label={t`Bước ${current.position} trên ${total}`}
          >
            {Array.from({ length: total }, (_, index) => (
              <span
                key={index}
                aria-hidden="true"
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  index < current.position ? "bg-primary" : "bg-muted",
                )}
              />
            ))}
          </div>
          <div className="space-y-1.5">
            <h2
              id={titleId}
              ref={heading}
              tabIndex={-1}
              className="text-2xl font-semibold leading-snug outline-none"
            >
              {step.title}
            </h2>
            {step.body && (
              <p className="text-base text-muted-foreground">{step.body}</p>
            )}
          </div>
        </div>
        <div key={step.id} aria-busy={busy}>
          {step.render?.(
            {
              answer: current.answer,
              onAnswer: (answer) =>
                setEntries((previous) => ({
                  ...previous,
                  [entryId]: { ...current, answer },
                })),
              disabled: busy,
            },
            context,
          )}
        </div>
        {error?.locationKey === location.key && (
          <div role="alert" className="mt-3">
            <Callout tone="danger" className="text-base">
              {error.message}
            </Callout>
          </div>
        )}
      </div>

      {/* Dính đáy màn hình (trên thanh tab) để nút đi tiếp luôn thấy được khi thẻ cao hơn điện thoại. */}
      <div className="sticky bottom-[calc(var(--tabbar-h,0px)_+_env(safe-area-inset-bottom))] z-10 flex items-center gap-2 rounded-b-3xl border-t bg-card px-4 py-3 sm:px-8 sm:py-4">
        <Button
          type="button"
          variant="ghost"
          className="mr-auto h-12 shrink-0 px-2 text-muted-foreground sm:h-11 sm:px-3"
          disabled={busy}
          onClick={() => onSkip(step.id)}
        >
          <Trans>Để sau</Trans>
        </Button>
        {current.position > 1 && (
          <Button
            type="button"
            variant="outline"
            className="h-12 shrink-0 px-3 sm:h-11 sm:px-4"
            disabled={busy}
            onClick={() => {
              setError(undefined);
              navigate(-1);
            }}
          >
            <IconArrowLeft className="size-4" aria-hidden="true" />
            {/* Điện thoại: chỉ mũi tên, nhường chỗ cho chữ trên nút chính. */}
            <span className="sr-only sm:not-sr-only"><Trans>Quay lại</Trans></span>
          </Button>
        )}
        <Button
          type="button"
          className={cn(
            "h-auto min-h-12 min-w-0 whitespace-normal px-4 text-base sm:min-h-11 sm:px-5",
            waitingLabel &&
              "border border-dashed border-input bg-transparent text-muted-foreground disabled:opacity-100",
          )}
          disabled={busy || !ready}
          onClick={() => void next()}
        >
          {busy ? t`Đang xử lý…` : (waitingLabel ?? nextLabel ?? t`Tiếp`)}
          {!waitingLabel && (
            <IconArrowRight className="size-4 shrink-0" aria-hidden="true" />
          )}
        </Button>
      </div>
    </section>
  );
}
