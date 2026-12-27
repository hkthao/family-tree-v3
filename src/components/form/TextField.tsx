import { useRef, type InputHTMLAttributes, type MutableRefObject, type ReactNode } from "react";
import { t } from "@lingui/core/macro";

import { IconX } from "@/components/icons";

import { FieldRow } from "./FieldRow";

export type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  icon?: ReactNode;
  note?: ReactNode;
  error?: ReactNode;
  /** Ghi "(bắt buộc)" sau nhãn khi ô có `required`. */
  markRequired?: boolean;
  markRequiredWithStar?: boolean;
  /** Khi nơi gọi cần tự đặt con trỏ vào ô. */
  inputRef?: MutableRefObject<HTMLInputElement | null>;
};

/** Ô một dòng trong FormSection; có nội dung thì hiện nút xoá. */
export function TextField({ label, icon, note, error, markRequired, markRequiredWithStar, inputRef, ...props }: TextFieldProps) {
  const input = useRef<HTMLInputElement | null>(null);
  // Gán qua setter gốc rồi phát sự kiện input để onChange của React vẫn chạy.
  const clear = () => {
    const el = input.current;
    if (!el) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, "");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
  };
  const describedBy = [props["aria-describedby"], error && `${props.id}-error`, note && `${props.id}-note`].filter(Boolean).join(" ");
  const clearable = !props.disabled && !props.readOnly && props.value !== undefined && props.value !== "";
  return (
    <FieldRow id={props.id} icon={icon} note={note} error={error} disabled={props.disabled}
      label={markRequired && props.required ? t`${label} (bắt buộc)` : <>
        {label}{markRequiredWithStar && props.required && <span aria-hidden="true" className="ml-1.5 text-primary">*</span>}
      </>}>
      <input
        ref={(el) => {
          input.current = el;
          if (inputRef) inputRef.current = el;
        }}
        {...props} aria-describedby={describedBy || undefined}
        aria-invalid={error ? true : props["aria-invalid"]} />
      {clearable && (
        <button type="button" className="field-row-clear" aria-label={t`Xoá ${label}`}
          onPointerDown={(e) => e.preventDefault()} onClick={clear}>
          <IconX />
        </button>
      )}
    </FieldRow>
  );
}
