import { IconChevronRight } from "@/components/icons";
import { PanelLink } from "@/components/panel/PanelLink";
import { RowMenu, type RowAction } from "@/components/ui/row-menu";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { PanelId, PanelParams } from "@/components/panel/usePanel";

/** A consistent clickable row for card lists. */
export function ListItemRow({
  children,
  actions,
  label,
  onClick,
  to,
  href,
  panel,
  panelParams,
  as: Tag = "li",
  chevron = false,
  multiline = false,
  className,
  tapClassName,
}: {
  children: ReactNode;
  actions?: RowAction[];
  label?: string;
  onClick?: () => void;
  to?: string;
  href?: string;
  panel?: PanelId;
  panelParams?: PanelParams;
  as?: "li" | "div";
  /** Add the standard phone and tablet trailing chevron. */
  chevron?: boolean;
  /** Align a leading icon with the title when the row has secondary text. */
  multiline?: boolean;
  className?: string;
  tapClassName?: string;
}) {
  const tappable = !!(onClick || to || href);
  const tapClass = cn("flex w-full min-w-0 flex-1 items-center text-left", multiline && "[&>:first-child]:self-start", tapClassName);
  const content = (
    <>
      {children}
      {/* Có menu ⋮ thì thôi mũi tên: hai thứ cạnh nhau chỉ tốn chỗ. */}
      {chevron && tappable && !actions?.length && <IconChevronRight aria-hidden="true" className="ml-auto size-5 shrink-0 text-muted-foreground lg:hidden" />}
    </>
  );

  return (
    <Tag className={cn("flex items-center transition-colors hover:bg-hover", className)}>
      {onClick ? <button type="button" onClick={onClick} className={tapClass}>{content}</button>
        : to && panel ? <PanelLink to={to} panel={panel} panelParams={panelParams} onClick={onClick} className={tapClass}>{content}</PanelLink>
          : to ? <Link to={to} onClick={onClick} className={tapClass}>{content}</Link>
            : href ? <a href={href} onClick={onClick} className={tapClass}>{content}</a>
              : <div className={cn("min-w-0 flex-1", multiline && "flex items-center [&>:first-child]:self-start", tapClassName)}>{children}</div>}
      {!!actions?.length && <div className="shrink-0 pr-2"><RowMenu label={label} actions={actions} /></div>}
    </Tag>
  );
}
