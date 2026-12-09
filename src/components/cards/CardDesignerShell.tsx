import { useEffect, useRef, type ReactNode } from "react";

import { IconArrowLeft, IconArrowRight } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

/** Bề rộng thiệp xem trước: cột trái lớn trên máy tính, thanh dính nhỏ trên điện thoại. */
export const DESIGNER_PREVIEW_W = { desktop: 360, mobile: 84 } as const;

/** Khung vẽ thiệp thu nhỏ: nhận khổ gốc (w×h) và bề rộng hiển thị. */
export function ScaledCard({
  width,
  cardW,
  cardH,
  testId,
  children,
}: {
  width: number;
  cardW: number;
  cardH: number;
  testId?: string;
  children: ReactNode;
}) {
  const scale = width / cardW;
  return (
    <div
      className="shrink-0 overflow-hidden rounded-lg border shadow-lg"
      style={{ width, height: cardH * scale }}
      data-testid={testId}
    >
      <div
        style={{
          width: cardW,
          height: cardH,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Khung CHUNG của mọi trình thiết kế thiệp (thiệp chúc, thiệp khoe…): thiệp xem trước ở cột trái (dính khi cuộn; điện thoại là thanh nhỏ
 * dính trên cùng), thẻ điều khiển ở cột phải gồm hàng chấm bước, nội dung của bước đang chọn và nút Quay lại / Tiếp theo ở đáy thẻ.
 * Bước cuối hiện `lastActions` (Tải ảnh, Sao chép link…) ở hàng riêng, tự xuống dòng. Đổi bước thì cuộn tới đầu thẻ.
 *
 * `renderPreview(width)` vẽ thiệp thu nhỏ theo bề rộng khung cấp; `mobileNote` là dòng chữ cạnh thiệp nhỏ trên điện thoại.
 */
export function CardDesignerShell({
  steps,
  step,
  onStep,
  renderPreview,
  mobileNote,
  lastActions,
  children,
  offscreen,
}: {
  steps: string[];
  step: number;
  onStep: (s: number | ((n: number) => number)) => void;
  renderPreview: (width: number) => ReactNode;
  mobileNote?: ReactNode;
  lastActions?: ReactNode;
  /** Nội dung của bước đang chọn. */
  children: ReactNode;
  /** Node ẩn ngoài màn hình (bản đủ cỡ để xuất ảnh…). */
  offscreen?: ReactNode;
}) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const panelRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLOListElement>(null);
  const first = useRef(true);
  const last = steps.length - 1;

  // Mọi lúc đổi bước (kể cả lần đầu, vd mở ở bước 2 khi sửa thiệp) cuộn chấm bước đang chọn vào giữa hàng chip.
  useEffect(() => {
    const el = chipsRef.current?.querySelector<HTMLElement>(
      `[data-step="${step}"]`,
    );
    const box = chipsRef.current;
    if (el && box)
      box.scrollTo?.({
        left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2,
        behavior: "smooth",
      });
  }, [step]);

  useEffect(() => {
    // Đổi bước: cuộn tới đầu thẻ điều khiển (chừa chỗ thanh thiệp dính ở điện thoại) để nội dung mới không nằm khuất.
    if (first.current) {
      first.current = false;
      return;
    }
    panelRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  }, [step]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-8">
      <div
        className={cn(
          desktop
            ? "flex justify-center lg:sticky lg:top-20 lg:items-start lg:self-start"
            : "sticky top-[64px] z-20 -mx-3 flex items-center gap-3 border-b bg-background/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4",
        )}
      >
        {renderPreview(
          desktop ? DESIGNER_PREVIEW_W.desktop : DESIGNER_PREVIEW_W.mobile,
        )}
        {!desktop && mobileNote && (
          <div className="min-w-0 flex-1 space-y-2">{mobileNote}</div>
        )}
      </div>

      <div
        ref={panelRef}
        className="flex min-w-0 scroll-mt-60 flex-col gap-4 rounded-lg border bg-card p-4 lg:scroll-mt-24"
      >
        {/* Chấm bước: rộng cố định, cuộn ngang được; bước đang chọn tự cuộn vào giữa khung. */}
        <ol
          ref={chipsRef}
          className="-mx-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label={t`Các bước`}
        >
          {steps.map((label, i) => (
            <li key={label} className="shrink-0">
              <button
                type="button"
                data-step={i}
                aria-current={i === step ? "step" : undefined}
                onClick={() => onStep(i)}
                className={cn(
                  "inline-flex min-h-9 w-36 items-center gap-1.5 rounded-full border px-3 text-sm",
                  i === step
                    ? "border-primary bg-primary text-primary-foreground"
                    : i < step
                      ? "border-primary/50 text-foreground"
                      : "text-muted-foreground hover:border-primary",
                )}
              >
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-background/20 text-xs font-semibold">
                  {i + 1}
                </span>
                <span className="min-w-0 truncate">{label}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="space-y-4">{children}</div>

        <div className="mt-auto space-y-2 border-t pt-3">
          {step === last && lastActions}
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={step === 0}
              onClick={() => onStep((n) => Math.max(0, n - 1))}
            >
              <IconArrowLeft className="mr-1 h-4 w-4" />
              {t`Quay lại`}
            </Button>
            {step < last && (
              <Button
                type="button"
                size="sm"
                onClick={() => onStep((n) => Math.min(last, n + 1))}
              >
                {t`Tiếp theo`}
                <IconArrowRight className="ml-1 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {offscreen}
    </div>
  );
}
