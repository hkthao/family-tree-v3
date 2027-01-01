import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useContext,
  type ReactNode,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

import { IconChevronDown } from "@/components/icons";
import { FieldRow } from "@/components/form/FieldRow";
import { FilterFormContext } from "@/components/form/FilterFormContext";
import { ClearButton } from "@/components/ui/clear-button";
import { shortFilterLabel } from "@/components/ui/select";
import { SelectPopup, SelectPopupEmpty, SelectPopupFilter, SelectPopupOption } from "@/components/ui/select-popup";
import { cn } from "@/lib/utils";
import { unaccent } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";
export interface FilterableOption {
  value: string;
  label: string;
  description?: string;
  leading?: (size: number) => ReactNode;
}

/**
 * Select có ô tìm: một ô trông như Select; bấm thì mở danh sách nổi, con trỏ nằm sẵn ở ô tìm
 * (gõ không dấu), chọn bằng chuột / ↑ ↓ Enter, Esc hoặc bấm ra ngoài để đóng. Danh sách vẽ qua
 * portal nên không bị ngăn kéo / thẻ cắt mất. Dùng cho danh sách dài (tỉnh, xã/phường).
 */
export function FilterableSelect({
  id,
  icon,
  value,
  onChange,
  options,
  emptyLabel,
  disabled,
  filterPlaceholder = t`Gõ để tìm (không cần dấu)`,
  filterLabel,
  className,
  openClassName,
  placeholder,
  displayDescription = true,
  rightSlot,
  required = false,
  withinDialog = false,
  onQueryChange,
  variant,
  label,
  "aria-label": ariaLabel,
}: {
  id?: string;
  icon?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  options: FilterableOption[];
  /** Nhãn của lựa chọn rỗng (giá trị ""): vừa là chữ khi chưa chọn, vừa là dòng "bỏ chọn". */
  emptyLabel: string;
  disabled?: boolean;
  filterPlaceholder?: string;
  filterLabel: string;
  /** Ghi đè lớp của ô bấm (vd. `h-10 text-sm` để thấp bằng nút `size="sm"`). */
  className?: string;
  /** Optional trigger styling while its popup is open. */
  openClassName?: string;
  placeholder?: string;
  displayDescription?: boolean;
  /** Nút nhỏ (h-8 w-8) nằm TRONG ô, sau mũi tên — vd. Tuỳ chọn, Làm mới. Nhớ chừa `pr-*` ở className. */
  rightSlot?: ReactNode;
  /** Ô bắt buộc: không có dòng rỗng "bỏ chọn" trong danh sách (emptyLabel chỉ là chữ khi chưa chọn). */
  required?: boolean;
  /** Giữ ô lọc trong phạm vi focus của hộp thoại. */
  withinDialog?: boolean;
  /** Có thì danh sách được lọc ở nơi khác (tìm phía máy chủ): báo chữ đang gõ, không tự lọc. */
  onQueryChange?: (query: string) => void;
  /** Flat labeled row for a FormSection. */
  variant?: "row";
  label?: string;
  "aria-label"?: string;
}) {
  const inFilterForm = useContext(FilterFormContext);
  variant = variant ?? (inFilterForm ? "row" : undefined);
  label = label ?? (variant === "row" ? shortFilterLabel(ariaLabel ?? filterLabel) : undefined);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<React.CSSProperties | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const all = useMemo<FilterableOption[]>(
    // Nơi gọi đã tự đưa dòng rỗng vào danh sách thì không thêm dòng nữa.
    () => (required || options.some((o) => o.value === "") ? options : [{ value: "", label: emptyLabel }, ...options]),
    [options, emptyLabel, required],
  );
  const inDialog = withinDialog || !!triggerRef.current?.closest('[role="dialog"], dialog, [role="alertdialog"]');
  const showSearch = !!onQueryChange || all.length >= 5;
  const shown = useMemo(() => {
    const q = showSearch ? unaccent(query) : "";
    if (!q || onQueryChange) return all;
    return all.filter((o) => o.value !== "" && unaccent([o.label, o.description].filter(Boolean).join(" ")).includes(q));
  }, [all, query, onQueryChange, showSearch]);
  useEffect(() => {
    onQueryChange?.(query);
  }, [query, onQueryChange]);
  const current = options.find((o) => o.value === value);

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const viewport = window.visualViewport;
    const viewportLeft = (viewport?.offsetLeft ?? 0) + 8;
    const viewportTop = (viewport?.offsetTop ?? 0) + 8;
    const viewportWidth = viewport?.width ?? (document.documentElement.clientWidth || window.innerWidth);
    const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight) - 16;
    // Ô hẹp vẫn mở danh sách đủ rộng để đọc hết tên và năm sinh.
    const width = Math.max(0, Math.min(Math.max(r.width, 300), viewportWidth - 16));
    const left = Math.max(viewportLeft, Math.min(r.left, viewportLeft + viewportWidth - 16 - width));
    const top = Math.max(viewportTop, r.bottom + 4);
    const bottom = Math.min(viewportBottom, r.top - 4);
    const below = Math.max(0, viewportBottom - top);
    const above = Math.max(0, bottom - viewportTop);
    const up = below < 280 && above > below;
    const room = Math.max(up ? above : below, Math.min(showSearch ? 116 : 64, viewportBottom - viewportTop));
    const popupTop = up ? Math.min(bottom - room, viewportBottom - room) : Math.min(top, viewportBottom - room);
    setPosition({
      left,
      width,
      maxHeight: Math.max(0, room),
      ...(up && above >= room && bottom <= viewportBottom
        ? { bottom: window.innerHeight - bottom }
        : { top: Math.max(viewportTop, popupTop) }),
    });
  }, [showSearch]);

  useLayoutEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    const onScroll = (event: Event) => {
      if (!(event.target instanceof Node && popRef.current?.contains(event.target))) place();
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [open, place]);

  const popVisible = open && !!position;
  useLayoutEffect(() => {
    const popup = popRef.current;
    if (!popVisible || !inDialog || typeof popup?.showPopover !== "function") return;
    popup.setAttribute("popover", "manual");
    popup.showPopover();
    return () => popup.hidePopover();
  }, [popVisible, inDialog]);

  useEffect(() => {
    if (popVisible) (inputRef.current ?? listRef.current)?.focus({ preventScroll: true });
  }, [popVisible, showSearch]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || triggerRef.current?.contains(t))
        return;
      close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open]);

  // Mở lên: bắt đầu từ mục đang chọn; gõ chữ: nhảy về kết quả đầu.
  useEffect(() => {
    if (!open) return;
    setActive(
      query
        ? 0
        : Math.max(
            0,
            shown.findIndex((o) => o.value === value),
          ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query]);

  useEffect(() => {
    const list = listRef.current;
    const item = list?.children[active];
    if (!list || !item) return;
    const bounds = list.getBoundingClientRect();
    const row = item.getBoundingClientRect();
    if (row.top < bounds.top) list.scrollTop += row.top - bounds.top;
    else if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
  }, [active, open]);

  function pick(v: string) {
    onChange(v);
    setOpen(false);
    setQuery("");
    triggerRef.current?.focus();
  }

  function close() {
    setOpen(false);
    setQuery("");
  }

  function onPopupKeyDown(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => Math.max(0, Math.min(shown.length - 1, i + step)));
    } else if (e.key === "Enter" || (e.key === " " && !showSearch)) {
      e.preventDefault();
      const option = shown[active];
      if (option) pick(option.value);
    } else if (e.key === "Tab") {
      close();
      triggerRef.current?.focus({ preventScroll: true });
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      triggerRef.current?.focus({ preventScroll: true });
    }
  }

  const activeOptionId = shown[active] ? `${listId}-option-${active}` : undefined;
  const filterProps = {
    value: query,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value),
    placeholder: filterPlaceholder,
    "aria-label": filterLabel,
    "aria-controls": listId,
    "aria-activedescendant": activeOptionId,
    autoComplete: "off",
  };

  // Hàng form cần id trên nút để nhãn gắn đúng ô (đọc màn hình, bấm vào nhãn).
  const triggerId = id ?? (variant === "row" ? `${listId}-trigger` : undefined);

  const control = (
    <div className="relative w-full min-w-0">
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={variant === "row" ? undefined : ariaLabel}
        onClick={() => (open ? close() : setOpen(true))}
        className={cn(
          cn("flex h-12 w-full items-center rounded-md border border-input bg-background px-3 py-2 text-left text-base hover:bg-hover focus-visible:outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50", variant === "row" && "h-11 border-0 bg-transparent px-0 text-[16px] shadow-none hover:bg-transparent focus-visible:ring-0"),
          required || value === "" ? "pr-9" : "pr-[5.5rem]",
          icon && "pl-10",
          open && openClassName,
          className,
        )}
      >
        <span className={cn("truncate", !current && "text-muted-foreground")}>
          {current ? [current.label, displayDescription && current.description].filter(Boolean).join(" · ") : placeholder ?? emptyLabel}
        </span>
      </button>
      {icon && variant !== "row" && (
        <span
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground [&>svg]:h-4 [&>svg]:w-4"
          aria-hidden="true"
        >
          {icon}
        </span>
      )}
      {!rightSlot && !required && value !== "" && (
        <ClearButton aria-label={t`Xoá lựa chọn`} className="right-8" onClick={(event) => { event.stopPropagation(); pick(""); }} />
      )}
      {rightSlot ? (
        // pointer-events-none: vùng này nằm đè lên ô chọn, nếu nhận bấm thì bấm vào mũi tên không mở được danh sách.
        // Chỉ cụm nút nhỏ (rightSlot) bật lại pointer-events.
        <div className="pointer-events-none absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
          {/* Có nút phụ thì × nằm cùng hàng (không đặt tuyệt đối) để không đè lên chúng. */}
          {!required && value !== "" && (
            <ClearButton aria-label={t`Xoá lựa chọn`} className="pointer-events-auto static translate-y-0" onClick={(event) => { event.stopPropagation(); pick(""); }} />
          )}
          <span
            className={cn(
              "pointer-events-none px-1.5 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
            aria-hidden="true"
          >
            <IconChevronDown className="h-4 w-4" />
          </span>
          <div className="pointer-events-auto flex items-center gap-0.5">
            {rightSlot}
          </div>
        </div>
      ) : (
        <span
          className={cn(
            "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        >
          <IconChevronDown className="h-4 w-4" />
        </span>
      )}

      {open &&
        position &&
        createPortal(
          <SelectPopup
            ref={popRef}
            onKeyDown={onPopupKeyDown}
            style={position}
            className="fixed inset-auto z-[100] m-0 flex flex-col"
          >
            {showSearch && <SelectPopupFilter {...filterProps} ref={inputRef} />}
            {shown.length === 0 && <SelectPopupEmpty label={t`Không có kết quả`} />}
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              tabIndex={showSearch ? undefined : 0}
              aria-label={filterLabel}
              aria-activedescendant={showSearch ? undefined : activeOptionId}
              className="select-popup-list select-popup-scroll outline-none"
            >
              {shown.map((o, i) => {
                const selected = o.value === value;
                return (
                  <SelectPopupOption
                    as="li"
                    key={o.value || "__empty"}
                    id={`${listId}-option-${i}`}
                    aria-selected={selected}
                    active={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(o.value)}
                    className={o.value === "" ? "text-muted-foreground" : undefined}
                    label={o.label}
                    description={o.description}
                    leading={o.leading?.(36)}
                  />
                );
              })}
            </ul>
          </SelectPopup>,
          (inDialog && triggerRef.current?.closest('dialog, [role="dialog"], [role="alertdialog"]')) ||
            document.body,
        )}
    </div>
  );
  return variant === "row" ? <FieldRow id={triggerId!} label={label ?? ariaLabel} icon={icon} disabled={disabled}>{control}</FieldRow> : control;
}
