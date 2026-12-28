import * as React from "react";

import { FieldIcon, SelectChevron } from "@/components/ui/field-decoration";
import { IconX } from "@/components/icons";
import { fieldInteraction, fieldSurface, selectRow, selectRowLabel, splitFieldClasses } from "@/components/ui/field-layout";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { t } from "@lingui/core/macro";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  /** Icon trong ô, sát mép trái. Xem docs/design-language.md. */
  icon?: React.ReactNode;
}

/**
 * `<select>` gốc với vỏ và mũi tên theo ODongChon.
 *
 * Cố tình KHÔNG dùng dropdown tự vẽ: select gốc cho ra bánh xe chọn của
 * hệ điều hành trên điện thoại — to, quen tay, và dùng được với người
 * lớn tuổi hơn hẳn một danh sách tự dựng.
 */
const SelectField = React.forwardRef<HTMLSelectElement, SelectProps & { rowLabel?: string; valueText?: string }>(
  ({ className, icon, children, rowLabel, valueText, ...props }, ref) => {
    // Xem field-layout.ts: class chiều ngang thuộc về khung bọc, nếu
    // không mũi tên và icon sẽ trôi ra xa ô khi ô bị giới hạn bề ngang.
    const split = splitFieldClasses(className);
    const selectRef = React.useRef<HTMLSelectElement | null>(null);
    const emptyOption = React.Children.toArray(children).find((child) => {
      if (!React.isValidElement<{ value?: string; children?: React.ReactNode }>(child) || child.type !== "option") return false;
      const label = typeof child.props.children === "string" ? child.props.children.trim().toLocaleLowerCase() : "";
      return child.props.value === "" || label.startsWith("tất cả") || label.startsWith("tat ca") || label.startsWith("không") || label.startsWith("khong");
    });
    const clearValue = React.isValidElement<{ value?: string }>(emptyOption) ? emptyOption.props.value ?? "" : "";
    // Ô không kiểm soát: nhớ giá trị đang chọn để ẩn nút xoá sau khi xoá.
    const [picked, setPicked] = React.useState(props.defaultValue);
    const currentValue = props.value ?? picked ?? "";
    const canClear = !props.required && currentValue !== clearValue && !!emptyOption;
    const clear = canClear ? (
      <button type="button" aria-label={t`Xoá lựa chọn`} className="absolute right-7 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => {
        const select = selectRef.current;
        if (!select) return;
        const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
        if (setValue) setValue.call(select, clearValue);
        else select.value = clearValue;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }}><IconX className="size-4" /></button>
    ) : null;
    const field = (
      <select
        className={cn(
          "w-full min-w-0 appearance-none text-base font-normal text-muted-foreground",
          rowLabel
            ? "h-[46px] lg:h-[42px] bg-transparent pr-[20px] text-right focus:outline-none disabled:opacity-50"
            : cn(fieldSurface, fieldInteraction, "h-[48px] lg:h-[44px] pl-[14px]", emptyOption ? "pr-[66px]" : "pr-[34px]", icon && "pl-[44px]"),
          split.field,
        )}
        ref={(node) => {
          selectRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        {...props}
        onChange={(e) => { setPicked(e.target.value); props.onChange?.(e); }}
      >
        {children}
      </select>
    );

    if (rowLabel) {
      return (
        <div className={cn(fieldSurface, selectRow, "py-0", split.wrapper)}>
          <div className={cn(selectRowLabel, "py-[6px]")}>
            {icon && <FieldIcon className="text-primary">{icon}</FieldIcon>}
            <Label htmlFor={props.id} className="min-w-0 break-words font-normal">{rowLabel}</Label>
          </div>
          {/* Bề rộng theo giá trị ĐANG chọn (không theo lựa chọn dài nhất), dài quá mới xuống dòng. */}
          <div
            className="relative min-w-0 max-w-full grow"
            style={{ flexBasis: `calc(${valueText?.length ?? 8}ch + 28px)` }}
          >
            {field}
            {clear}
            <SelectChevron className="absolute right-0 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      );
    }

    return (
      <div className={cn("relative w-full", split.wrapper)}>
        {icon && (
          <FieldIcon className="absolute left-[14px] top-1/2 -translate-y-1/2 text-primary">
            {icon}
          </FieldIcon>
        )}
        {field}
        {clear}
        <SelectChevron className="absolute right-[14px] top-1/2 -translate-y-1/2" />
      </div>
    );
  },
);
SelectField.displayName = "SelectField";

const Select = React.forwardRef<HTMLSelectElement, SelectProps>((props, ref) => (
  <SelectField {...props} ref={ref} />
));
Select.displayName = "Select";

export { Select };

export interface OptionSelectProps<T extends string> {
  /** Nhãn hiện trên ô; bỏ trống thì chỉ có `ariaLabel` cho trình đọc màn hình. */
  label?: string;
  ariaLabel: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; disabled?: boolean }[];
  icon?: React.ReactNode;
  className?: string;
  id?: string;
}

/**
 * Chọn một trong vài lựa chọn loại trừ nhau trong FORM (chế độ thêm, vai trò, loại giao dịch…)
 * — thay cho dải nút tab: một ô gọn, đồng nhất với các ô chọn khác, không rớt dòng trên điện
 * thoại. Dải nút (SegmentedControl) chỉ còn dùng để đổi cách XEM (lọc, tab trang).
 */
export function OptionSelect<T extends string>({
  label,
  ariaLabel,
  value,
  onChange,
  options,
  icon,
  className,
  id,
}: OptionSelectProps<T>) {
  const autoId = React.useId();
  const selectId = id ?? autoId;
  return (
    <SelectField
      rowLabel={label}
      valueText={options.find((o) => o.value === value)?.label}
      id={selectId}
      aria-label={label ? undefined : ariaLabel}
      icon={icon}
      className={className}
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </SelectField>
  );
}
