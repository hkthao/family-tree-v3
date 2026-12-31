import { lazy, Suspense, useId, type ComponentProps, type ReactNode } from "react";

import { IconScroll } from "@/components/icons";
import { useReadOnlyView } from "@/components/ui/readonly-fieldset";

import "./field.css";

const MarkdownEditor = lazy(() => import("./MarkdownEditor"));
const MarkdownView = lazy(() => import("./MarkdownView"));

/**
 * Ô soạn Markdown dùng cho MỌI form, kiểu danh sách nhóm của Apple: một hàng trong nhóm form (icon, nhãn, thanh công cụ
 * phẳng, ô gõ thẳng cột chữ), không khung viền riêng. Đứng riêng ngoài nhóm thì tự có nền thẻ. Trình soạn nạp lười ngay tại đây.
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
} & Omit<ComponentProps<typeof MarkdownEditor>, "preview">) {
  const autoId = useId();
  const id = textareaId ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  // Ngăn kéo "xem": hiện bài đã trình bày để đọc, không dựng trình soạn.
  if (useReadOnlyView()) {
    return (
      <div className="md-field">
        <div className="md-field-card">
          <span aria-hidden="true" className="md-field-icon"><IconScroll /></span>
          {label && <p className="md-field-label">{label}</p>}
          <div className="md-field-read">
            <Suspense fallback={<p>…</p>}>
              <MarkdownView source={editor.value} />
            </Suspense>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="md-field">
      <div className="md-field-card">
        <span aria-hidden="true" className="md-field-icon"><IconScroll /></span>
        {label && <label htmlFor={id} className="md-field-label">{label}</label>}
        {hint && <div id={hintId} className="md-field-hint">{hint}</div>}
        <Suspense fallback={<p className="md-field-hint">…</p>}>
          <MarkdownEditor {...editor} preview="edit" textareaId={id} describedBy={describedBy ?? hintId} />
        </Suspense>
      </div>
      {max !== undefined && count !== undefined && <p className="md-field-count">{count}/{max}</p>}
      {note && <div className="md-field-note">{note}</div>}
    </div>
  );
}
