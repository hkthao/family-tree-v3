import { useLayoutEffect, useRef, type ReactNode } from "react";

import { IconChevronDown, IconChevronRight, IconChevronsRight } from "@/components/icons";

const POSITION = "print-hide !mt-0 !fixed inset-y-0 right-[var(--ai-dock-w,0px)] z-[31] flex w-[var(--home-side-w)] before:!hidden";

export const SIDE_COLUMN_CARD = "overflow-hidden rounded-2xl bg-card";
export const SIDE_COLUMN_DIVIDERS =
  "apple-lines [&>*+*]:relative [&>*+*]:before:pointer-events-none [&>*+*]:before:absolute [&>*+*]:before:right-3.5 [&>*+*]:before:top-0 [&>*+*]:before:border-t-[0.5px] [&>*+*]:before:border-[color:var(--ke)] [&>*+*]:before:content-['']";
export const SIDE_COLUMN_ROW = "flex min-h-[52px] w-full items-center gap-3 px-3.5 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

export function SideColumnGroup({ title, heading: Heading = "h3", children }: {
  title: ReactNode;
  heading?: "h3" | "h4";
  children: ReactNode;
}) {
  return (
    <section className="grid gap-1.5">
      <Heading className="px-3.5 font-sans text-[13px] font-semibold text-muted-foreground">{title}</Heading>
      {children}
    </section>
  );
}

export const SIDE_COLUMN_LINK = `${SIDE_COLUMN_ROW} !items-start text-[15px] leading-[1.4] hover:bg-soft`;

export function SideColumnRowContent({ icon, children, subtitle, subtitleId, expanded }: {
  icon: ReactNode;
  children: ReactNode;
  subtitle?: string;
  subtitleId?: string;
  expanded?: boolean;
}) {
  const Chevron = expanded ? IconChevronDown : IconChevronRight;
  return (
    <>
      <span aria-hidden="true" className="mt-0.5 shrink-0 text-primary [&>svg]:size-5">{icon}</span>
      <span className="grid min-w-0 flex-1">
        {children}
        {subtitle && <span id={subtitleId} data-section-subtitle className="text-[13px] text-muted-foreground">{subtitle}</span>}
      </span>
      <Chevron aria-hidden="true" className="size-[18px] shrink-0 self-center text-muted-foreground" />
    </>
  );
}

export function SideColumn({
  title, closed, onToggle, openLabel, openTitle, closeLabel, collapsedIcon, overview = false, children,
}: {
  title: string;
  closed: boolean;
  onToggle: () => void;
  openLabel: string;
  openTitle?: string;
  closeLabel: string;
  collapsedIcon?: ReactNode;
  overview?: boolean;
  children: ReactNode;
}) {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const handleToggle = () => {
    restoreFocus.current = document.activeElement === toggleRef.current;
    onToggle();
  };
  useLayoutEffect(() => {
    if (restoreFocus.current) {
      toggleRef.current?.focus();
      restoreFocus.current = false;
    }
  }, [closed]);

  if (closed) {
    return (
      <div className={`${POSITION} flex-col ${overview ? "items-start" : "items-center"} py-2`}>
        <button
          type="button"
          ref={toggleRef}
          onClick={handleToggle}
          data-home-side="closed"
          data-overview-side={overview ? "closed" : undefined}
          aria-label={openLabel}
          title={openTitle ?? openLabel}
          className="flex w-11 flex-col items-center gap-2.5 rounded-full border bg-card pb-4 pt-3 text-primary hover:bg-soft"
        >
          {collapsedIcon ?? <IconChevronsRight aria-hidden="true" className="size-5 rotate-180" />}
          <span className="whitespace-nowrap text-sm font-semibold [writing-mode:vertical-rl]">{title}</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      data-home-side="open"
      data-overview-side={overview ? "open" : undefined}
      aria-label={title}
      className={`${POSITION} py-2 pr-2 text-left text-base leading-normal text-foreground`}
    >
      {/* Cùng dáng thẻ menu trái (280px, cách mép 8px) để hai bên cân nhau. */}
      <div data-side-card className="flex min-h-0 w-full flex-col overflow-hidden rounded-[28px] bg-background shadow-[0_4px_20px_rgba(0,0,0,.14)]">
        <header className="flex shrink-0 items-center gap-2.5 pb-2 pl-[18px] pr-3 pt-3.5">
          <h2 className="flex-1 text-[22px] font-bold leading-tight">{title}</h2>
          <button
            type="button"
            ref={toggleRef}
            onClick={handleToggle}
            aria-label={closeLabel}
            // cùng cỡ với nút ✕ của ngăn kéo; vùng bấm vẫn 44px
            className="relative inline-flex size-8 items-center justify-center rounded-full bg-card before:absolute before:-inset-1.5 before:content-[''] hover:bg-soft"
          >
            <IconChevronsRight className="size-4" />
          </button>
        </header>
        <div className="mx-3 mb-3 mt-1 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {children}
        </div>
      </div>
    </aside>
  );
}
