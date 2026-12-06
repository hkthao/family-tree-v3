import * as React from "react";

import { Input, type InputProps } from "@/components/ui/input";

export interface NumericInputProps extends Omit<
  InputProps,
  "type" | "value" | "onChange" | "min" | "max" | "inputMode" | "maxLength"
> {
  value: string;
  onChange: (value: string) => void;
  /** Giá trị nhỏ nhất hợp lệ (số nguyên). Rời ô mà nhỏ hơn thì xoá ô (vd. gõ "0"). */
  min: number;
  /** Giá trị lớn nhất hợp lệ (số nguyên). Gõ vượt quá thì bỏ ký tự vừa gõ. */
  max: number;
}

/**
 * Ô nhập SỐ NGUYÊN có giới hạn (ngày, tháng, năm…). Dùng thay `<Input inputMode="numeric">` tự gõ:
 * - chỉ nhận chữ số; dán chữ lẫn số thì chỉ giữ số;
 * - gõ vượt `max` (tháng 45, ngày 99…) thì không nhận ký tự đó;
 * - rời ô mà nhỏ hơn `min` (0, 00…) thì xoá, để không lưu giá trị vô nghĩa.
 *
 * Cố ý dùng `type="text"` + `inputMode="numeric"` (bàn phím số trên điện thoại) thay cho `type="number"`:
 * ô số của trình duyệt cho gõ cả "e", "+", "-" và hiện mũi tên tăng giảm — gây rối cho người lớn tuổi.
 * `aria-valuemin/max` không hợp lệ cho ô văn bản nên giới hạn được nói ra bằng `title` và `data-*`.
 */
export const NumericInput = React.forwardRef<
  HTMLInputElement,
  NumericInputProps
>(({ value, onChange, min, max, onBlur, title, ...props }, ref) => {
  const maxLen = String(Math.max(Math.abs(min), Math.abs(max))).length;
  return (
    <Input
      ref={ref}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      maxLength={maxLen}
      data-min={min}
      data-max={max}
      title={title ?? `${min}–${max}`}
      value={value}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, maxLen);
        if (digits !== "" && Number(digits) > max) return; // vượt max: giữ giá trị cũ
        onChange(digits);
      }}
      onBlur={(e) => {
        if (value !== "" && Number(value) < min) onChange("");
        onBlur?.(e);
      }}
      {...props}
    />
  );
});
NumericInput.displayName = "NumericInput";

/** Chuẩn hoá giá trị số nguyên theo [min, max]: ngoài khoảng thì trả null. Dùng khi đọc ô NumericInput ra số. */
export function parseBounded(
  value: string,
  min: number,
  max: number,
): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}
