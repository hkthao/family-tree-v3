import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Fab, FAB_HIDDEN, FAB_POSITION, FAB_SHAPE } from "@/components/Fab";
import { IconPlus, IconX } from "@/components/icons";
import { PanelLink } from "@/components/panel/PanelLink";
import type { PanelId, PanelParams } from "@/components/panel/usePanel";
import { useHideOnScroll } from "@/hooks/useHideOnScroll";

import { t } from "@lingui/core/macro";
export interface FabAction {
  label: string;
  icon: ReactNode;
  to?: string;
  onClick?: () => void;
  panel?: { id: PanelId; params?: PanelParams };
  testId?: string;
}

/**
 * Nhóm nút nổi: màn hình có từ 2 hành động trở lên dùng cái này thay vì xếp
 * nhiều nút nổi. Bấm nút chính (+) sổ các nút chức năng lên phía trên, mỗi nút
 * có nhãn; bấm ra ngoài, Esc hoặc chọn một hành động thì thu lại. Hành động đầu
 * tiên là hành động chính (hiện đầu tiên, sát nút +).
 */
export function FabGroup({
  actions,
  label = t`Thêm`,
  open: controlledOpen,
  onOpenChange,
  variant = "pills",
}: {
  actions: FabAction[];
  label?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  variant?: "pills" | "card";
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const single = actions.length === 1 ? actions[0] : null;
  // Cuộn xuống thì ẩn, cuộn lên thì hiện; đang mở nhóm nút thì luôn hiện.
  const hidden = useHideOnScroll({ disabled: open || !!single });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (single) {
    return (
      <Fab
        to={single.to}
        onClick={single.onClick}
        panel={single.panel}
        label={single.label}
        icon={single.icon}
        testId={single.testId}
      />
    );
  }

  const itemCls =
    "inline-flex h-12 items-center gap-2.5 whitespace-nowrap rounded-full border bg-card pl-4 pr-5 text-base font-medium text-foreground shadow-md hover:bg-hover";

  return (
    <>
      {open && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={t`Đóng`}
          onClick={() => setOpen(false)}
          className="print-hide fixed inset-0 z-30 !m-0 cursor-default bg-black/30 animate-in fade-in"
        />
      )}
      <div
        className={`${FAB_POSITION} flex flex-col items-end gap-2 transition duration-200 ${hidden ? FAB_HIDDEN : ""}`}
      >
        {open && (
        // Bám theo nút (không tự đặt `fixed right-4`) để né cột hướng dẫn bên phải như chính nút.
        variant === "card" ? <div className="absolute bottom-full right-0 z-40 mb-2 w-[min(300px,calc(100vw-32px))] rounded-2xl border bg-card p-2 shadow-xl">
          <h3 className="px-3 pb-2 pt-1 font-semibold">{label}</h3>
          <ul role="menu" aria-label={label} className="divide-y">
            {actions.map(a => <li key={a.label} role="none">{a.to && a.panel ? <PanelLink to={a.to} panel={a.panel.id} panelParams={a.panel.params} role="menuitem" className="flex min-h-12 w-full items-center gap-3 px-3 hover:bg-hover" onClick={() => setOpen(false)}>{a.icon}{a.label}</PanelLink> : a.to ? <Link to={a.to} role="menuitem" className="flex min-h-12 w-full items-center gap-3 px-3 hover:bg-hover" onClick={() => setOpen(false)}>{a.icon}{a.label}</Link> : <button role="menuitem" type="button" className="flex min-h-12 w-full items-center gap-3 px-3" onClick={() => { setOpen(false); a.onClick?.(); }}>{a.icon}{a.label}</button>}</li>)}
          </ul>
        </div> :
          <ul
            className="flex flex-col-reverse items-end gap-2 animate-in fade-in slide-in-from-bottom-2"
            role="menu"
            aria-label={label}
          >
            {actions.map((a) => {
              const content = (
                <>
                  <span
                    className="text-primary [&>svg]:h-5 [&>svg]:w-5"
                    aria-hidden="true"
                  >
                    {a.icon}
                  </span>
                  {a.label}
                </>
              );
              const close = () => setOpen(false);
              return (
                <li key={a.label} role="none">
                  {a.to && a.panel ? (
                    <PanelLink
                      to={a.to}
                      panel={a.panel.id}
                      panelParams={a.panel.params}
                      role="menuitem"
                      data-testid={a.testId}
                      className={itemCls}
                      onClick={close}
                    >
                      {content}
                    </PanelLink>
                  ) : a.to ? (
                    <Link
                      to={a.to}
                      role="menuitem"
                      data-testid={a.testId}
                      className={itemCls}
                      onClick={close}
                    >
                      {content}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid={a.testId}
                      className={itemCls}
                      onClick={() => {
                        close();
                        a.onClick?.();
                      }}
                    >
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={open ? t`Đóng` : label}
          title={label}
          className={`${FAB_SHAPE} transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}
        >
          {open ? <IconX /> : <IconPlus />}
          <span>{open ? t`Đóng` : label}</span>
        </button>
      </div>
    </>
  );
}
