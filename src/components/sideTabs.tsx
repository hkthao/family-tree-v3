import { createContext, useContext, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { SIDE_COLUMN_CARD, SIDE_COLUMN_DIVIDERS, SIDE_COLUMN_ROW } from "@/components/sideColumnStyles";
import { sideTabsSlot } from "@/lib/sideTabsSlot";
import { cn, formatBadge } from "@/lib/utils";

import { t } from "@lingui/core/macro";

/** `TabFrame` bật cờ này quanh hàng tab của TRANG: chỉ những tab đó mới chuyển sang cột phụ (tab trong thẻ, hộp thoại thì không). */
export const PageBarContext = createContext(false);

/** Chỗ đặt tab trong cột phụ; null khi không có cột (màn hẹp, đã thu gọn) → giữ hàng tab ngang. */
export function useSideTabsSlot() {
  const inBar = useContext(PageBarContext);
  const slot = useSyncExternalStore(sideTabsSlot.subscribe, sideTabsSlot.get, () => null);
  return inBar ? slot : null;
}

export function SideTabList<T extends string>({ slot, tabs, value, onChange, ariaLabel, idPrefix, panelId }: {
  slot: HTMLElement;
  tabs: readonly { id: T; label: ReactNode; icon?: ReactNode; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  idPrefix?: string;
  panelId?: string;
}) {
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    const next = e.key === "ArrowDown" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowUp" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (next === null) return;
    e.preventDefault();
    onChange(tabs[next].id);
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  }
  return createPortal(
    <section className="grid gap-1.5">
      <h3 className="px-3.5 font-sans text-[13px] font-semibold text-muted-foreground">{t`Các mục`}</h3>
      <div role="tablist" aria-label={ariaLabel} aria-orientation="vertical" className={cn(SIDE_COLUMN_CARD, SIDE_COLUMN_DIVIDERS, "[&>*+*]:before:left-[46px]")}>
        {tabs.map((tab, i) => {
          const selected = tab.id === value;
          return (
            <button key={tab.id} type="button" role="tab" aria-selected={selected} aria-controls={panelId}
              id={idPrefix ? `${idPrefix}-${tab.id}` : undefined} tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)} onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(SIDE_COLUMN_ROW, "text-[15px] font-semibold", selected ? "bg-soft text-primary" : "hover:bg-soft")}>
              {tab.icon && <span aria-hidden="true" className="shrink-0 text-primary [&>svg]:size-5">{tab.icon}</span>}
              <span className="min-w-0 flex-1 truncate">{tab.label}</span>
              {tab.count != null && <span className="rounded-full bg-muted-foreground px-1.5 text-xs font-bold leading-5 text-card">{formatBadge(tab.count)}</span>}
            </button>
          );
        })}
      </div>
    </section>,
    slot,
  );
}
