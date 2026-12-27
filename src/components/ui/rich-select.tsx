import { useEffect, useId, useRef, useState } from "react";

import { FieldRow } from "@/components/form/FieldRow";
import { FieldIcon, SelectChevron } from "@/components/ui/field-decoration";
import { fieldInteraction, fieldSurface, selectRow, selectRowLabel } from "@/components/ui/field-layout";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { matchesName } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";

export interface RichSelectOption<T extends string> {
  value: T;
  label: string;
  /** Dòng mô tả nhỏ dưới tên — giải thích lựa chọn bằng lời dễ hiểu. */
  description?: string;
  /** Hình bên trái (avatar, khung…); nhận cỡ px: nhỏ ở ô đã chọn, to ở danh sách. */
  leading?: (size: number) => React.ReactNode;
}

/**
 * Ô chọn xổ xuống có MỤC TUỲ BIẾN: mỗi dòng có hình, tên và mô tả (`<select>` gốc chỉ hiện chữ
 * thuần). Dùng khi từng lựa chọn cần giải thích hoặc cần hình để nhận ra — vd. Con chung với ai,
 * Viền avatar. Lựa chọn chỉ là chữ ngắn thì dùng `Select` / `OptionSelect`.
 *
 * Ô và dòng cao, chữ cỡ thường: người dùng chủ yếu là người lớn tuổi.
 */
export function RichSelect<T extends string>({
  label,
  hint,
  ariaLabel,
  value,
  onChange,
  options,
  searchable,
  compact,
  searchPlaceholder,
  icon,
  className,
  variant,
  id: fixedId,
}: {
  /** "row": một hàng trong FormSection (nhãn trên, giá trị dưới); cần `label`. */
  variant?: "row";
  id?: string;
  /** Ô nhỏ để đặt trong popover/hàng chật — vd. chọn năm trên lịch. */
  compact?: boolean;
  /** Icon nhỏ đầu ô (cùng kiểu icon trong các ô chọn khác). */
  icon?: React.ReactNode;
  /** Ghi đè lớp của nút ô chọn (vd. đổi chiều cao cho khớp ô chọn khác). */
  className?: string;
  searchPlaceholder?: string;
  /** Hiện ô lọc đầu danh sách (gõ không cần dấu). Mặc định: tự bật khi có hơn 7 lựa chọn. */
  searchable?: boolean;
  label?: string;
  /** Dòng giải thích ngay dưới nhãn, trước ô chọn. */
  hint?: string;
  ariaLabel: string;
  value: T;
  onChange: (value: T) => void;
  options: RichSelectOption<T>[];
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const autoId = useId();
  const id = fixedId ?? autoId;
  const showSearch = searchable ?? options.length > 7;
  const shown = options.filter(
    (o) =>
      !query.trim() ||
      matchesName(o.label, query) ||
      (o.description ? matchesName(o.description, query) : false),
  );
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const current = options.find((o) => o.value === value) ?? options[0];

  // Mở danh sách dài (vd. 120 năm): cuộn tới mục đang chọn thay vì bắt đầu từ đầu.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView?.({ block: "center" });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open]);

  const move = (dir: 1 | -1) => {
    const i = options.findIndex((o) => o.value === value);
    onChange(options[(i + dir + options.length) % options.length].value);
  };

  // Hình to và mô tả chỉ hiện trong danh sách.
  const body = (o: RichSelectOption<T>, compact: boolean) => (
    <>
      {o.leading?.(compact ? 32 : 40)}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base">{o.label}</span>
        {!compact && o.description && (
          <span className="block text-sm text-muted-foreground">
            {o.description}
          </span>
        )}
      </span>
    </>
  );

  const trigger = (
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label ? undefined : ariaLabel}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
          else if (e.key === "ArrowDown") {
            e.preventDefault();
            move(1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            move(-1);
          }
        }}
        className={variant === "row" ? cn("flex min-h-7 items-center gap-2", className) : cn(
          "flex min-w-0 items-center text-base font-normal text-muted-foreground",
          label && !hint
            ? "min-h-[44px] flex-[1_1_6rem] gap-[6px] text-right focus:outline-none disabled:opacity-50"
            : cn(
                fieldSurface,
                fieldInteraction,
                "w-full text-left",
                compact ? "min-h-[36px] gap-[4px] rounded-full bg-soft px-2" : "min-h-[52px] gap-[10px] px-[14px] py-[4px]",
              ),
          className,
        )}
      >
        {icon && variant !== "row" && (!label || hint) && (
          <FieldIcon className="text-primary">{icon}</FieldIcon>
        )}
        {current && body(current, true)}
        <SelectChevron className="ml-auto" />
      </button>
  );
  const list = open && (
      <ul
        ref={listRef}
        role="listbox"
        aria-label={ariaLabel}
        className={cn("absolute left-0 right-0 z-40 mt-1 max-h-80 min-w-32 overflow-y-auto rounded-[14px] border bg-popover p-1 shadow-lg", variant === "row" && "top-full")}
      >
        {showSearch && (
          <li role="presentation" className="p-1">
            <Input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                      close();
                      // Trả con trỏ về nút mở để người dùng bàn phím không bị mất chỗ.
                      document.getElementById(id)?.focus();
                    }
                else if (e.key === "Enter") {
                  e.preventDefault();
                  if (shown[0]) {
                    onChange(shown[0].value);
                    close();
                  }
                }
              }}
              placeholder={
                searchPlaceholder ?? t`Gõ để lọc (không cần dấu)`
              }
              aria-label={t`Lọc danh sách`}
            />
          </li>
        )}
        {shown.length === 0 && (
          <li className="px-3 py-3 text-sm italic text-muted-foreground">
            {t`Không có kết quả khớp.`}
          </li>
        )}
        {shown.map((o) => {
          const selected = o.value === value;
          return (
            <li
              key={o.value}
              role="option"
              aria-selected={selected}
              onClick={() => {
                onChange(o.value);
                close();
              }}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-sm px-2",
                compact ? "min-h-10 py-1 text-sm" : "min-h-14 py-2",
                selected ? "bg-primary/10 font-medium" : "hover:bg-muted",
              )}
            >
              {body(o, false)}
            </li>
          );
        })}
      </ul>
  );

  if (variant === "row") {
    return (
      <div ref={rootRef}>
        <FieldRow id={id} label={label} icon={icon}>
          <div className="relative flex min-w-0 flex-1">
            {trigger}
            {list}
          </div>
        </FieldRow>
      </div>
    );
  }

  return (
    <div className="space-y-1.5" ref={rootRef}>
      {label && hint && <Label htmlFor={id}>{label}</Label>}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <div className="relative">
        <div className={label && !hint ? cn(fieldSurface, selectRow) : undefined}>
          {label && !hint && (
            <div className={selectRowLabel}>
              {icon && <FieldIcon className="text-primary">{icon}</FieldIcon>}
              <Label htmlFor={id} className="min-w-0 break-words font-normal">{label}</Label>
            </div>
          )}
          {trigger}
        </div>
        {list}
      </div>
    </div>
  );
}
