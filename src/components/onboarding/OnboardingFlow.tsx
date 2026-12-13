import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { IconArrowLeft, IconArrowRight, IconX } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { track } from "@/lib/analytics";
import type { OnboardingFlow as Flow } from "@/lib/onboarding/types";
import type { useOnboarding } from "@/lib/onboarding/useOnboarding";
import { cn } from "@/lib/utils";

const STEP_LIMIT = 4;

export function OnboardingFlow<Answer, Context>({
  flow,
  context,
  controller,
}: {
  flow: Flow<Answer, Context>;
  context: Context;
  controller: ReturnType<typeof useOnboarding>;
}) {
  return controller.open && flow.steps.length > 0 ? (
    <OnboardingSession
      key={`${flow.id}:${flow.version}`}
      flow={flow}
      context={context}
      controller={controller}
    />
  ) : null;
}

function OnboardingSession<Answer, Context>({
  flow,
  context,
  controller,
}: {
  flow: Flow<Answer, Context>;
  context: Context;
  controller: ReturnType<typeof useOnboarding>;
}) {
  const navigate = useNavigate();
  const [path, setPath] = useState<{ id: string; answer?: Answer }[]>([
    { id: flow.steps[0].id },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const mounted = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const opened = useRef(false);
  const lastTrackedStep = useRef("");
  const current = path[path.length - 1];
  const step = flow.steps.find((item) => item.id === current.id)!;
  const total = flow.maxSteps ?? Math.min(STEP_LIMIT, flow.steps.length);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!opened.current) {
      track(`onboarding_${flow.id}_open`, { step: flow.steps[0].id });
      opened.current = true;
    }
  }, [flow]);

  useEffect(() => {
    const position = `${path.length}:${step.id}`;
    if (lastTrackedStep.current !== position) {
      track(`onboarding_${flow.id}_step`, { step: step.id });
      lastTrackedStep.current = position;
    }
    heading.current?.focus();
  }, [flow.id, path.length, step.id]);

  const ready =
    step.canContinue?.(current.answer, context) ??
    (step.kind === "info" || current.answer !== undefined);

  const nextLabel =
    typeof step.nextLabel === "function"
      ? step.nextLabel(context)
      : step.nextLabel;

  async function next() {
    if (pending.current || !ready) return;
    setError("");
    try {
      const result = step.next(current.answer, context);
      if (typeof result === "string") {
        if (
          path.length >= total ||
          !flow.steps.some((item) => item.id === result)
        ) {
          setError("Chưa mở được bước tiếp theo.");
          return;
        }
        setPath((previous) => [...previous, { id: result }]);
        return;
      }
      pending.current = true;
      setBusy(true);
      if (typeof result.done === "function") await result.done();
      if (!mounted.current) return;
      controller.finish(step.id);
      if (typeof result.done !== "function") navigate(result.done.to);
    } catch (err) {
      if (mounted.current) {
        setError(
          err instanceof Error
            ? err.message
            : "Chưa thực hiện được. Bạn thử lại nhé.",
        );
      }
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <SidePanel
      open
      guard={false}
      trapFocus
      title="Hướng dẫn"
      onClose={() => {
        if (!pending.current) controller.close();
      }}
      bare
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
        <div
          className="mb-3 flex items-center gap-2"
          aria-label={`Bước ${path.length}`}
          role="group"
        >
          {Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={cn(
                "size-2.5 rounded-full",
                index < path.length ? "bg-primary" : "bg-muted-foreground/30",
              )}
            />
          ))}
        </div>
        <h3
          ref={heading}
          tabIndex={-1}
          className="mb-3 text-xl font-semibold outline-none"
        >
          {step.title}
        </h3>
        {step.body && (
          <p className="mb-3 text-base text-muted-foreground">{step.body}</p>
        )}
        <div key={step.id} aria-busy={busy}>
          {step.render?.(
            {
              answer: current.answer,
              onAnswer: (answer) =>
                setPath((previous) => [
                  ...previous.slice(0, -1),
                  { ...current, answer },
                ]),
              disabled: busy,
            },
            context,
          )}
        </div>
        {error && (
          <div role="alert" className="mt-3">
            <Callout tone="danger" className="text-base">
              {error}
            </Callout>
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t px-4 py-3 sm:px-5">
        {path.length > 1 && (
          <Button
            type="button"
            variant="outline"
            size="default"
            className="px-3"
            disabled={busy}
            onClick={() => {
              setError("");
              setPath((previous) => previous.slice(0, -1));
            }}
          >
            <IconArrowLeft className="size-4" aria-hidden="true" /> Quay lại
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="default"
          className="px-3"
          disabled={busy}
          onClick={() => controller.skip(step.id)}
        >
          <IconX className="size-4" aria-hidden="true" /> Bỏ qua
        </Button>
        <Button
          type="button"
          size="default"
          className="max-w-full whitespace-normal px-3"
          disabled={busy || !ready}
          onClick={() => void next()}
        >
          {busy ? "Đang xử lý…" : (nextLabel ?? "Tiếp")}
          <IconArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Button>
      </div>
    </SidePanel>
  );
}
