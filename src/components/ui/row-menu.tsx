import { MORE_BUTTON } from "@/components/ui/moreButton";
import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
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

const ITEM = "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[15px] hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [&>svg]:size-[18px] [&>svg]:shrink-0";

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

  // Bàn phím và trình đọc màn hình: mở ra là đứng ở mục đầu, mũi tên chuyển mục.
  useEffect(() => { if (pos) items()[0]?.focus({ preventScroll: true }); }, [pos]);
  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])];
  const move = (e: ReactKeyboardEvent) => {
    // Chặn nổi lên: không thì ngăn kéo bên ngoài đóng theo.
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setPos(null); button.current?.focus(); return; }
    if (e.key === "Tab") { e.preventDefault(); setPos(null); button.current?.focus(); return; }
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : null;
    if (to === null || !all.length) return;
    e.preventDefault();
    all[(to + all.length) % all.length].focus();
  };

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
        className={MORE_BUTTON}>
        <IconMore className="size-[18px]" />
      </button>
      {pos && createPortal(
        <div ref={menu} onKeyDown={move} role="menu" aria-label={label} style={pos} className="fixed z-[300] min-w-52 rounded-xl border bg-card p-1 shadow-lg">
          {actions.map((a) => a.href ? (
            <a key={a.label} role="menuitem" className={ITEM} href={a.href} target="_blank" rel="noopener noreferrer" onClick={() => { setPos(null); button.current?.focus({ preventScroll: true }); }}>{a.icon}{a.label}</a>
          ) : (
            <button key={a.label} type="button" role="menuitem" disabled={a.disabled} data-testid={a.testId} className={`${ITEM} disabled:opacity-50`} onClick={() => { setPos(null); button.current?.focus({ preventScroll: true }); a.onSelect?.(); }}>{a.icon}{a.label}</button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
