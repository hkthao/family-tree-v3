import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { IconMore } from "@/components/icons";

export interface RowAction {
  label: string;
  icon: ReactNode;
  onSelect?: () => void;
  /** Có thì là liên kết mở tab mới. */
  href?: string;
  disabled?: boolean;
  testId?: string;
}

const ITEM = "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[15px] hover:bg-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [&>svg]:size-[18px] [&>svg]:shrink-0";

/** Nút ⋮ cuối một hàng danh sách: gom các thao tác vào menu. Vẽ qua portal để thẻ bo tròn không cắt mất. */
export function RowMenu({ label = t`Thao tác`, actions }: { label?: string; actions: RowAction[] }) {
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const onDown = (e: PointerEvent) => {
      const at = e.target as Node;
      if (!menu.current?.contains(at) && !button.current?.contains(at)) close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); button.current?.focus(); } };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [pos]);

  const toggle = () => {
    const r = button.current!.getBoundingClientRect();
    // Gần đáy màn hình thì mở lên trên.
    const up = r.bottom + actions.length * 44 + 16 > window.innerHeight;
    setPos((p) => (p ? null : { right: window.innerWidth - r.right, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) }));
  };

  return (
    <>
      <button ref={button} type="button" onClick={toggle} aria-label={label} title={label} aria-haspopup="menu" aria-expanded={!!pos}
        // Vùng bấm 44px, vòng tô khi rê chuột chỉ 32px cho gọn.
        className="group grid size-11 shrink-0 place-items-center text-muted-foreground hover:text-foreground focus-visible:outline-none">
        <span className="grid size-8 place-items-center rounded-full group-hover:bg-soft group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-ring group-aria-expanded:bg-soft">
          <IconMore className="size-[18px]" />
        </span>
      </button>
      {pos && createPortal(
        <div ref={menu} role="menu" aria-label={label} style={pos} className="fixed z-50 min-w-52 rounded-xl border bg-card p-1 shadow-lg">
          {actions.map((a) => a.href ? (
            <a key={a.label} role="menuitem" className={ITEM} href={a.href} target="_blank" rel="noopener noreferrer" onClick={() => setPos(null)}>{a.icon}{a.label}</a>
          ) : (
            <button key={a.label} type="button" role="menuitem" disabled={a.disabled} data-testid={a.testId} className={`${ITEM} disabled:opacity-50`} onClick={() => { setPos(null); a.onSelect?.(); }}>{a.icon}{a.label}</button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
