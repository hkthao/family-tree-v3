import * as React from "react";

import { FieldIcon } from "@/components/ui/field-decoration";
import { fieldInteraction, fieldPlaceholder, fieldSurface, splitFieldClasses } from "@/components/ui/field-layout";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /**
   * Icon hiện trong ô, sát mép trái.
   *
   * Có prop này để việc theo quy ước (docs/design-language.md) chỉ tốn
   * một dòng, thay vì phải tự dựng wrapper `relative` + `absolute` ở
   * từng chỗ — 134 ô nhập trong repo mà mỗi chỗ tự dựng thì kiểu gì
   * cũng lệch nhau.
   *
   * Không cần đặt kích thước: component tự ép về 20 px.
   */
  icon?: React.ReactNode;
  /**
   * Nút hành động nằm TRONG ô, sát mép phải.
   *
   * Chỉ dùng khi ô có **đúng một** hành động và không nằm trong card —
   * xem docs/design-language.md §Đặt hành động ở đâu. Nhiều hơn một
   * hành động thì đưa xuống `<CardFooter>`, đừng nhồi vào ô.
   *
   * Truyền vào một nút icon-only đã có `aria-label`.
   */
  action?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, icon, action, ...props }, ref) => {
    // Class chiếm chỗ phải nằm ở khung bọc, không ở ô — xem field-layout.ts.
    const split = splitFieldClasses(className);
    const fieldCls = icon || action ? split.field : className;
    const field = (
      <input
        type={type}
        className={cn(
          fieldSurface,
          fieldInteraction,
          fieldPlaceholder,
          "h-[var(--control-h)] w-full min-w-0 px-[14px] text-[length:var(--control-font)] font-normal file:border-0 file:bg-transparent file:text-sm file:font-medium",
          icon && "pl-[44px]",
          action && "pr-[48px]",
          fieldCls,
        )}
        ref={ref}
        {...props}
      />
    );

    if (!icon && !action) return field;

    return (
      // `w-full` mặc định để form dọc giữ nguyên như cũ; nơi nào truyền
      // class chiều ngang (w-32, flex-1, max-w-sm…) thì class đó thắng và
      // khung co đúng bằng ô — nếu không, icon/mũi tên neo theo khung sẽ
      // trôi ra xa ô.
      <div className={cn("relative w-full", split.wrapper)}>
        {icon && (
          <FieldIcon className="absolute left-[14px] top-1/2 -translate-y-1/2 text-foreground">
            {icon}
          </FieldIcon>
        )}
        {field}
        {action && (
          // Ngược lại với icon trái: cái này PHẢI nhận được cú bấm.
          <span className="absolute right-1 top-1/2 -translate-y-1/2">
            {action}
          </span>
        )}
      </div>
    );
  },
);
Input.displayName = "Input";

export { Input };
