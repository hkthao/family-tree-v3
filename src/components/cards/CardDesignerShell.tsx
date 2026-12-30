import type { MouseEvent } from "react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { IconArrowLeft, IconArrowRight, IconEye, IconX } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";

import { t } from "@lingui/core/macro";

/** Bề rộng thiệp xem trước: cột trái lớn trên máy tính, thanh dính nhỏ trên điện thoại. */
export const DESIGNER_PREVIEW_W = { desktop: 300, mobile: 84 } as const;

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
  title,
  backTo,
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
  title?: string;
  backTo?: string;
}) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const panelRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const last = steps.length - 1;
  const [previewOpen, setPreviewOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const openPreview = (e: MouseEvent<HTMLElement>) => {
    opener.current = e.currentTarget;
    setPreviewOpen(true);
  };
  useEffect(() => {
    // Đóng xem trước thì trả tiêu điểm về nút đã mở.
    if (!previewOpen) opener.current?.focus({ preventScroll: true });
  }, [previewOpen]);

  useEffect(() => {
    // Đổi bước: cuộn tới đầu thẻ điều khiển (chừa chỗ thanh thiệp dính ở điện thoại) để nội dung mới không nằm khuất.
    if (first.current) {
      first.current = false;
      return;
    }
    panelRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  }, [step]);

  return (
    <div className="space-y-3">
    {title && <div className="flex items-center gap-3">
      {backTo && <Button asChild variant="ghost" size="icon-sm" aria-label={t`Quay lại danh sách`}><Link to={backTo}><IconArrowLeft className="h-5 w-5" /></Link></Button>}
      <h1 className="text-2xl font-bold">{title}</h1>
    </div>}
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:gap-5">
      <div
        className={cn(
          desktop
            ? "flex justify-center lg:sticky lg:top-20 lg:items-start lg:self-start"
            : "flex items-center gap-3 bg-transparent py-1",
        )}
      >
        <button type="button" onClick={openPreview} aria-label={t`Xem trước thiệp`} className="relative cursor-zoom-in rounded-lg focus-visible:outline-none">
          {renderPreview(desktop ? DESIGNER_PREVIEW_W.desktop : 96)}
          {!desktop && <span className="absolute bottom-1 right-1 grid size-7 place-items-center rounded-full bg-black/70 text-white"><IconEye className="size-4" /></span>}
        </button>
        {!desktop && mobileNote && (
          <div className="min-w-0 flex-1 space-y-2">{mobileNote}<Button type="button" variant="outline" size="sm" className="whitespace-nowrap" onClick={openPreview}><IconEye className="size-4" />{t`Xem trước`}</Button></div>
        )}
      </div>

      <div
        ref={panelRef}
        className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-3 lg:p-4"
      >
        {/* Chia đều chiều rộng để mọi bước và nhãn cùng hiện trên màn nhỏ. */}
        <ol
          className="grid w-full min-w-0 items-start pb-1"
          style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
          aria-label={t`Các bước`}
        >
          {steps.map((label, i) => (
            <li key={label} className="relative min-w-0">
              {i < steps.length - 1 && <span aria-hidden="true" className={cn("absolute left-[calc(50%+26px)] top-[17px] h-0.5 w-[calc(100%-52px)] rounded-full", i < step ? "bg-primary" : "bg-border")} />}
              <button
                type="button"
                data-step={i}
                aria-label={`${i + 1} ${label}`}
                aria-current={i === step ? "step" : undefined}
                onClick={() => onStep(i)}
                className={cn(
                  "relative z-[1] flex min-h-14 w-full min-w-0 flex-col items-center justify-start gap-1 px-0.5 text-center text-xs leading-tight",
                  i === step ? "font-semibold text-primary" : i < step ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full border-2 bg-background text-base font-semibold", i === step ? "border-primary bg-primary text-primary-foreground" : i < step ? "border-primary bg-primary/15 text-primary" : "border-current")}>
                  {i < step ? "✓" : i + 1}
                </span>
                <span className="line-clamp-2 max-w-full break-words text-[11px] sm:text-xs">{label}</span>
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
              className="whitespace-nowrap"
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
                className="whitespace-nowrap"
                onClick={() => onStep((n) => Math.min(last, n + 1))}
              >
                {t`Tiếp theo`}
                <IconArrowRight className="ml-1 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {previewOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#14100ef2] p-4" role="dialog" aria-modal="true" aria-label={t`Xem trước thiệp`} onKeyDown={(e) => {
        // Hộp chỉ có một nút: Esc đóng, Tab giữ tiêu điểm tại chỗ.
        if (e.key === "Tab") e.preventDefault();
        if (e.key === "Escape") setPreviewOpen(false);
      }}>
        <Button type="button" variant="secondary" className="absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap bg-white/20 text-white hover:bg-white/30" autoFocus onClick={() => setPreviewOpen(false)}><IconX className="size-4" />{t`Đóng xem trước`}</Button>
        <div className="w-[min(328px,100%)]">{renderPreview(328)}</div>
      </div>}
      {offscreen}
    </div>
    </div>
  );
}
