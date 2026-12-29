import { lazy, Suspense, useId, type ComponentProps, type ReactNode } from "react";

import { IconScroll } from "@/components/icons";

import "./field.css";

const MarkdownEditor = lazy(() => import("./MarkdownEditor"));

/**
 * Ô soạn Markdown kiểu Apple, dùng cho MỌI form (bản vẽ OSoanThao): tiêu đề nằm ngoài thẻ; trong thẻ là hàng công cụ,
 * rồi biểu tượng cạnh ô gõ; không có khung viền lồng nhau. Trình soạn nạp lười ngay tại đây.
 */
export function MarkdownField({ label, hint, note, count, max, textareaId, describedBy, ...editor }: {
  /** Có thì hiện tiêu đề trên thẻ và gắn làm tên của ô gõ. */
  label?: ReactNode;
  /** Gợi ý ngay dưới tiêu đề. */
  hint?: ReactNode;
  /** Ghi chú dưới thẻ. */
  note?: ReactNode;
  /** Có cả `count` và `max` thì hiện số chữ dưới thẻ. */
  count?: number;
  max?: number;
} & ComponentProps<typeof MarkdownEditor>) {
  const autoId = useId();
  const id = textareaId ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  // Điện thoại không đủ chỗ cho hai cột soạn + xem trước: chỉ mở ô soạn (vẫn có nút xem trước).
  const narrow = typeof window !== "undefined" && window.matchMedia?.("(max-width: 767px)").matches;
  return (
    <div className="md-field">
      {label && <label htmlFor={id} className="md-field-label">{label}</label>}
      {hint && <div id={hintId} className="md-field-note">{hint}</div>}
      <div className="md-field-card">
        <Suspense fallback={<p className="px-3.5 py-3 text-muted-foreground">…</p>}>
          <MarkdownEditor {...editor} preview={narrow ? "edit" : editor.preview} textareaId={id} describedBy={describedBy ?? hintId} />
        </Suspense>
        <span aria-hidden="true" className="md-field-icon"><IconScroll /></span>
      </div>
      {max !== undefined && count !== undefined && <p className="md-field-count">{count}/{max}</p>}
      {note && <div className="md-field-note">{note}</div>}
    </div>
  );
}
