import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";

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
  /** Hiện ô lọc đầu danh sách (gõ không cần dấu). Chỉ hiện khi có ít nhất 5 lựa chọn, trừ khi tắt bằng false. */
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
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const autoId = useId();
  const id = fixedId ?? autoId;
  const showSearch = searchable !== false && options.length >= 5;
  const shown = options.filter(
    (o) =>
      !showSearch || !query.trim() ||
      matchesName(o.label, query) ||
      (o.description ? matchesName(o.description, query) : false),
  );
  const close = () => {
    setOpen(false);
    setQuery("");
    setActiveIndex(-1);
  };
  const closeAndFocus = () => {
    close();
    triggerRef.current?.focus({ preventScroll: true });
  };
  const current = options.find((o) => o.value === value) ?? options[0];

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const popup = popupRef.current;
    const content = popup?.firstElementChild;
    if (!open || !anchor || !popup || !content) return;

    // Bring the popup above overflow containers while retaining its DOM position
    // for the dialog's focus trap and natural Tab order.
    if (typeof popup.showPopover === "function") {
      popup.setAttribute("popover", "manual");
      popup.showPopover();
    }
    const viewport = window.visualViewport;
    const place = (event?: Event) => {
      if (event?.target instanceof Node && popup.contains(event.target)) return;
      const gap = 8;
      const offsetX = viewport?.offsetLeft ?? 0;
      const offsetY = viewport?.offsetTop ?? 0;
      const viewportWidth = viewport?.width ?? document.documentElement.clientWidth;
      const viewportHeight = viewport?.height ?? window.innerHeight;
      const bounds = anchor.getBoundingClientRect();
      const width = Math.max(0, Math.min(Math.max(bounds.width, 128), viewportWidth - 2 * gap));
      const left = Math.max(offsetX + gap, Math.min(bounds.left, offsetX + viewportWidth - gap - width));
      const topEdge = offsetY + gap;
      const bottomEdge = offsetY + viewportHeight - gap;
      const below = Math.max(topEdge, Math.min(bounds.bottom + 4, bottomEdge));
      const above = Math.max(topEdge, Math.min(bounds.top - 4, bottomEdge));

      popup.style.width = `${width}px`;
      popup.style.left = `${left}px`;
      // Measure the contents at the final width, independent of the scroll limit.
      const contentHeight = content.getBoundingClientRect().height +
        popup.offsetHeight - popup.clientHeight;
      const roomBelow = bottomEdge - below;
      const roomAbove = above - topEdge;
      const opensUp = roomBelow < contentHeight && roomAbove > roomBelow;
      const height = Math.min(contentHeight, opensUp ? roomAbove : roomBelow);
      popup.style.maxHeight = `${height}px`;
      popup.style.top = `${opensUp ? above - height : below}px`;
    };

    place();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => place());
    observer?.observe(anchor);
    observer?.observe(content);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
      if (typeof popup.hidePopover === "function") popup.hidePopover();
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    (inputRef.current ?? listRef.current)?.focus({ preventScroll: true });
  }, [open, showSearch]);

  useLayoutEffect(() => {
    if (!open) return;
    const popup = popupRef.current;
    const list = listRef.current;
    const option = activeIndex < 0
      ? list?.querySelector('[aria-selected="true"]')
      : list?.children[activeIndex];
    if (!popup || !option) return;

    const bounds = popup.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    const top = bounds.top + (inputRef.current?.parentElement?.offsetHeight ?? 0);
    if (row.top < top) popup.scrollTop += row.top - top;
    else if (row.bottom > bounds.bottom) popup.scrollTop += row.bottom - bounds.bottom;
  }, [open, activeIndex, query]);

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
    if (!options.length) return;
    const i = options.findIndex((o) => o.value === value);
    onChange(options[(i + dir + options.length) % options.length].value);
  };

  const onPopupKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeAndFocus();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!shown.length) return;
      const dir = e.key === "ArrowDown" ? 1 : -1;
      const start = activeIndex < 0 && dir === 1 ? -1 : Math.max(0, activeIndex);
      setActiveIndex((start + dir + shown.length) % shown.length);
    } else if (e.key === "Enter" || (e.key === " " && !showSearch)) {
      e.preventDefault();
      const option = shown[Math.max(0, activeIndex)];
      if (option) {
        onChange(option.value);
        closeAndFocus();
      }
    }
  };

  const toggle = () => {
    if (open) {
      close();
      return;
    }
    if (!showSearch) setActiveIndex(options.findIndex((option) => option.value === value));
    setOpen(true);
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
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-options` : undefined}
        aria-describedby={current ? `${id}-value` : undefined}
        aria-label={label ? undefined : ariaLabel}
        onClick={toggle}
        onKeyDown={(e) => {
          if (open) {
            onPopupKeyDown(e);
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (showSearch) {
              setActiveIndex(options.findIndex((option) => option.value === value));
              setOpen(true);
            } else {
              move(e.key === "ArrowDown" ? 1 : -1);
            }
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
        {current && <span id={`${id}-value`} className="flex min-w-0 flex-1 items-center gap-2">{body(current, true)}</span>}
        <SelectChevron className="ml-auto" />
      </button>
  );
  const list = open && (
      <div
        ref={popupRef}
        data-rich-select-popup
        onKeyDown={onPopupKeyDown}
        className="fixed inset-auto z-50 m-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-[14px] border bg-popover text-popover-foreground shadow-lg"
      >
        <div className="p-1">
          {showSearch && (
            <div className="sticky top-0 z-10 bg-popover p-1">
              <Input
                type="text"
                ref={inputRef}
                role="combobox"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls={`${id}-options`}
                aria-activedescendant={activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(-1);
                }}
                placeholder={
                  searchPlaceholder ?? t`Gõ để lọc (không cần dấu)`
                }
                aria-label={t`Lọc danh sách`}
              />
            </div>
          )}
          {shown.length === 0 && (
            <p role="status" className="px-3 py-3 text-sm italic text-muted-foreground">
              {t`Không có kết quả khớp.`}
            </p>
          )}
          <ul
            id={`${id}-options`}
            ref={listRef}
            role="listbox"
            tabIndex={showSearch ? undefined : 0}
            aria-label={ariaLabel}
            aria-activedescendant={!showSearch && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
            className="outline-none"
          >
            {shown.map((o, index) => {
              const selected = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(o.value);
                    closeAndFocus();
                  }}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-sm px-2",
                    compact ? "min-h-10 py-1 text-sm" : "min-h-14 py-2",
                    selected ? "bg-primary/10 font-medium" : "hover:bg-muted",
                    activeIndex === index && "outline outline-2 -outline-offset-2 outline-ring",
                  )}
                >
                  {body(o, false)}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
  );

  const closeOnBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close();
  };

  if (variant === "row") {
    return (
      <div ref={rootRef} onBlur={closeOnBlur}>
        <FieldRow id={id} label={label} icon={icon}>
          <div ref={anchorRef} className="relative flex min-w-0 flex-1">
            {trigger}
            {list}
          </div>
        </FieldRow>
      </div>
    );
  }

  return (
    <div className="space-y-1.5" ref={rootRef} onBlur={closeOnBlur}>
      {label && hint && <Label htmlFor={id}>{label}</Label>}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <div ref={anchorRef} className="relative">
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
