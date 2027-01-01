import type { ReactNode } from "react";

import { IconCheck } from "@/components/icons";
import { cn } from "@/lib/utils";

import "./stepper.css";

export interface StepItem {
  title: string;
  /** Tóm tắt lựa chọn, hiện khi bước đã xong. */
  summary?: ReactNode;
  content?: ReactNode;
  /** Có thì bước đã xong bấm quay lại được. */
  onSelect?: () => void;
}

/**
 * Các bước nối nhau bằng một đường. `vertical` (mặc định): nội dung mở ngay dưới tên bước — hợp ngăn kéo,
 * điện thoại. `horizontal`: tên bước xếp một hàng, nội dung bước hiện tại nằm bên dưới.
 */
export function Stepper({ steps, current, orientation = "vertical", className }: {
  steps: StepItem[];
  /** Bước đang làm, đếm từ 1. Bước trước nó là đã xong, sau nó là chưa tới. */
  current: number;
  orientation?: "vertical" | "horizontal";
  className?: string;
}) {
  const horizontal = orientation === "horizontal";
  return (
    <div className={cn("stepper", `stepper--${orientation}`, className)}>
      <ol className="stepper-list">
        {steps.map((step, i) => {
          const state = i + 1 < current ? "done" : i + 1 === current ? "active" : "todo";
          const back = state === "done" ? step.onSelect : undefined;
          const dot = <span aria-hidden="true" className="step-dot">{state === "done" ? <IconCheck /> : i + 1}</span>;
          return (
            <li key={step.title} className="step" data-state={state} aria-current={state === "active" ? "step" : undefined}>
              {horizontal && back ? (
                <button type="button" className="step-jump" onClick={back}>{dot}<span className="step-title">{step.title}</span></button>
              ) : horizontal ? (
                <span className="step-jump">{dot}<span className="step-title">{step.title}</span></span>
              ) : (
                <>
                  {dot}
                  {back ? (
                    <button type="button" className="step-head step-head--back on-bg" onClick={back}>
                      <span className="min-w-0 flex-1"><span className="step-title block">{step.title}</span>{step.summary && <span className="step-summary block">{step.summary}</span>}</span>
                    </button>
                  ) : (
                    <div className="step-head on-bg">
                      <div className="min-w-0 flex-1">
                        <h3 className="step-title">{step.title}</h3>
                        {state === "done" && step.summary && <p className="step-summary">{step.summary}</p>}
                      </div>
                    </div>
                  )}
                  <Panel open={state === "active"}>{step.content}</Panel>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {horizontal && steps.map((step, i) => <Panel key={step.title} open={i + 1 === current}>{step.content}</Panel>)}
    </div>
  );
}

/** Luôn dựng sẵn rồi trượt mở/thu cho khỏi giật; lúc thu thì `inert` để không bấm / tab vào được. */
function Panel({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="step-collapse" data-open={open} {...(open ? {} : ({ inert: "" } as Record<string, string>))}>
      <div className="step-clip"><div className="step-body">{children}</div></div>
    </div>
  );
}
