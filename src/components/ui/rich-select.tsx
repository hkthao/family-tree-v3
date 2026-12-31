import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";

import { FieldRow } from "@/components/form/FieldRow";
import { FieldIcon, SelectChevron } from "@/components/ui/field-decoration";
import { fieldInteraction, fieldSurface, selectRow, selectRowLabel } from "@/components/ui/field-layout";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { IconX } from "@/components/icons";
import { SelectPopup, SelectPopupEmpty, SelectPopupFilter, SelectPopupOption } from "@/components/ui/select-popup";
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
  values,
  onChange,
  options,
  searchable,
  compact,
  searchPlaceholder,
  icon,
  className,
  variant,
  onClear,
  placeholder,
  id: fixedId,
  disabled,
}: {
  disabled?: boolean;
  /** "row": một hàng trong FormSection (nhãn trên, giá trị dưới); cần `label`. */
  variant?: "row";
  /** Hàng "row": có thì hiện nút × để bỏ lựa chọn đang đặt. */
  onClear?: () => void;
  /** Chữ hiện khi `value` không khớp lựa chọn nào; không có thì hiện lựa chọn đầu. */
  placeholder?: string;
  id?: string;
  /** Ô nhỏ để đặt trong popover/hàng chật — vd. chọn năm trên lịch. */
  compact?: boolean;
  /** Icon nhỏ đầu ô (cùng kiểu icon trong các ô chọn khác). */
  icon?: React.ReactNode;
  /** Ghi đè lớp của nút ô chọn (vd. đổi chiều cao cho khớp ô chọn khác). */
  className?: string;
  searchPlaceholder?: string;
  /** Hiện ô lọc đầu danh sách (gõ không cần dấu). Chỉ hiện khi có ít nhất 5 lựa chọn, trừ khi tắt bằng false; "always": luôn hiện (ô chọn người). */
  searchable?: boolean | "always";
  label?: string;
  /** Dòng giải thích ngay dưới nhãn, trước ô chọn. */
  hint?: string;
  ariaLabel: string;
  value: T;
  /** Có thì là ô chọn NHIỀU: bấm một dòng để tích / bỏ tích, danh sách không tự đóng; `onChange` nhận dòng vừa bấm. */
  values?: readonly T[];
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
  const showSearch = searchable === "always" || (searchable !== false && options.length >= 5);
  const matched = options.filter(
    (o) =>
      !showSearch || !query.trim() ||
      matchesName(o.label, query) ||
      (o.description ? matchesName(o.description, query) : false),
  );
  // Chọn nhiều thường là danh sách dài (mọi dòng họ): vẽ 100 dòng đầu, gõ để lọc ra phần còn lại.
  const shown = values ? matched.slice(0, 100) : matched;
  const close = () => {
    setOpen(false);
    setQuery("");
    setActiveIndex(-1);
  };
  const closeAndFocus = () => {
    close();
    triggerRef.current?.focus({ preventScroll: true });
  };
  const current = options.find((o) => o.value === value) ??
    (placeholder === undefined ? options[0] : ({ value: "", label: placeholder } as RichSelectOption<T>));

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const popup = popupRef.current;
    const content = popup?.firstElementChild;
    const list = listRef.current;
    if (!open || !anchor || !popup || !content || !list) return;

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
      const width = Math.max(0, Math.min(Math.max(bounds.width, 300), viewportWidth - 2 * gap));
      const left = Math.max(offsetX + gap, Math.min(bounds.left, offsetX + viewportWidth - gap - width));
      const topEdge = offsetY + gap;
      const bottomEdge = offsetY + viewportHeight - gap;
      const below = Math.max(topEdge, Math.min(bounds.bottom + 4, bottomEdge));
      const above = Math.max(topEdge, Math.min(bounds.top - 4, bottomEdge));

      popup.style.width = `${width}px`;
      popup.style.left = `${left}px`;
      // Measure the contents at the final width, independent of the scroll limit.
      const listStyle = getComputedStyle(list);
      const listLimit = Number.parseFloat(listStyle.getPropertyValue("--select-visible-rows")) *
        Number.parseFloat(listStyle.getPropertyValue("--select-row-height"));
      const naturalListHeight = Math.min(list.scrollHeight, Number.isFinite(listLimit) ? listLimit : list.scrollHeight);
      const contentHeight = content.getBoundingClientRect().height +
        Math.max(0, naturalListHeight - list.clientHeight);
      const roomBelow = bottomEdge - below;
      const roomAbove = above - topEdge;
      const opensUp = roomBelow < contentHeight && roomAbove > roomBelow;
      // Bàn phím điện thoại mở có thể chỉ chừa vài chục px hai phía: vẫn giữ đủ chỗ cho ô tìm và vài dòng,
      // chấp nhận che nút mở.
      const room = Math.max(opensUp ? roomAbove : roomBelow, Math.min(160, bottomEdge - topEdge));
      const height = Math.min(contentHeight, room);
      popup.style.maxHeight = `${height}px`;
      popup.style.top = `${Math.max(topEdge, opensUp ? above - height : Math.min(below, bottomEdge - height))}px`;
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
    const list = listRef.current;
    const option = activeIndex < 0
      ? list?.querySelector('[aria-selected="true"]')
      : list?.children[activeIndex];
    if (!list || !option) return;

    const bounds = list.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    if (row.top < bounds.top) list.scrollTop += row.top - bounds.top;
    else if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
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
        if (!values) closeAndFocus();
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

  const trigger = (
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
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
        className={variant === "row" ? cn("flex min-h-7 w-full min-w-0 items-center gap-2 text-left text-[17px]", className) : cn(
          "flex min-w-0 items-center text-base font-normal text-muted-foreground",
          label && !hint
            ? "min-h-[var(--control-h)] flex-[1_1_6rem] gap-[6px] text-right focus:outline-none disabled:opacity-50"
            : cn(
                fieldSurface,
                fieldInteraction,
                "w-full text-left",
                compact ? "min-h-[36px] gap-[4px] rounded-full bg-soft px-2" : "min-h-[var(--control-h)] gap-[10px] px-[14px]",
              ),
          className,
        )}
      >
        {icon && variant !== "row" && (!label || hint) && (
          <FieldIcon className="text-primary">{icon}</FieldIcon>
        )}
        {current && <span id={`${id}-value`} className="flex min-w-0 flex-1 items-center gap-2">{current.leading?.(32)}{variant === "row" && current.leading
          // Ô chọn người: hiện đủ tên (xuống dòng nếu cần) và năm sinh bên dưới.
          ? <span className="min-w-0 flex-1 py-0.5"><span className="block break-words text-base leading-snug">{current.label}</span>{current.description && <span className="block text-sm text-muted-foreground">{current.description}</span>}</span>
          : <span className="min-w-0 flex-1 truncate text-base">{current.label}</span>}</span>}
        <SelectChevron className="ml-auto" />
      </button>
  );
  const list = open && (
      <SelectPopup
        ref={popupRef}
        data-rich-select-popup
        onKeyDown={onPopupKeyDown}
        // Giữ tiêu điểm ở ô lọc khi bấm chuột vào một dòng: nếu để nó nhảy ra khung ngăn kéo (tabIndex=-1) thì
        // danh sách đóng trước khi cú bấm kịp chọn.
        onMouseDown={(e) => {
          if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
        }}
        className="fixed inset-auto z-50 m-0"
      >
        <div className="select-popup-content">
          {showSearch && (
            <SelectPopupFilter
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
          )}
          {shown.length === 0 && <SelectPopupEmpty />}
          <ul
            id={`${id}-options`}
            ref={listRef}
            role="listbox"
            tabIndex={showSearch ? undefined : 0}
            aria-label={ariaLabel}
            aria-multiselectable={values ? true : undefined}
            aria-activedescendant={!showSearch && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
            className="select-popup-list select-popup-scroll outline-none"
          >
            {shown.map((o, index) => {
              const selected = values ? values.includes(o.value) : o.value === value;
              return (
                <SelectPopupOption
                  as="li"
                  key={o.value}
                  id={`${id}-option-${index}`}
                  aria-selected={selected}
                  active={activeIndex === index}
                  onMouseMove={() => setActiveIndex(index)}
                  label={o.label}
                  description={o.description}
                  leading={o.leading?.(36)}
                  onClick={() => {
                    onChange(o.value);
                    if (!values) closeAndFocus();
                  }}
                />
              );
            })}
          </ul>
        </div>
      </SelectPopup>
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
          {onClear && (
            <button
              type="button"
              className="field-row-clear field-row-clear--value"
              aria-label={t`Bỏ chọn ${label ?? ariaLabel}`}
              // Bấm bằng bàn phím: nút này biến mất, trả focus về ô chọn để không rơi khỏi ngăn kéo.
              onClick={(e) => {
                onClear();
                if (e.detail === 0) closeAndFocus();
              }}
            >
              <IconX />
            </button>
          )}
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
