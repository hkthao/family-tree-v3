import { Link } from "react-router-dom";

import { PanelLink } from "@/components/panel/PanelLink";
import type { PanelId, PanelParams } from "@/components/panel/usePanel";
import { Button } from "@/components/ui/button";

interface ActionRouted {
  label: string;
  to: string;
  icon?: React.ReactNode;
  /** Có thì bấm thường mở ngăn kéo (`to` vẫn là link dự phòng / mở tab mới). */
  panel?: { id: PanelId; params?: PanelParams };
}

interface ActionClick {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
}

type Action = ActionRouted | ActionClick;

interface Props {
  /**
   * Large illustrative icon. Pass a sized icon component, e.g.
   *   <IconUsers className="h-12 w-12" />
   * Wrapped in a circle background here.
   */
  icon?: React.ReactNode;
  title: string;
  /** Optional second line under the title; can include markup. */
  description?: React.ReactNode;
  /** Primary CTA (filled button). */
  primary?: Action | null;
  /** Secondary CTA (outline button). */
  secondary?: Action | null;
  /** Tertiary CTA — extra option alongside the primary path.
   * Rendered as an outline button (same weight as secondary) so all
   * non-primary actions sit at the same visual level. */
  tertiary?: Action | null;
}

/**
 * Centered empty-state card used wherever a list, page, or section
 * has nothing to show yet. Replaces ad-hoc "Chưa có…" paragraphs so
 * the cream paper card + seal-red title + CTA are consistent across
 * pages. Pure presentation — caller passes title / description / icon
 * / actions; no internal state.
 */
export function EmptyState({
  icon,
  title,
  description,
  primary,
  secondary,
  tertiary,
}: Props) {
  return (
    <div data-testid="empty-state" className="grid justify-items-center gap-2.5 rounded-[18px] bg-card px-4 py-6 text-center">
      {icon && (
        <div
          aria-hidden="true"
          className="grid size-14 place-items-center rounded-full bg-soft text-primary [&>svg]:size-[26px]"
        >
          {icon}
        </div>
      )}
      <div className="space-y-2.5">
        <h3 className="clan-name text-[21px] font-semibold text-primary">
          {title}
        </h3>
        {description && (
          <p className="mx-auto max-w-[480px] text-[17px] text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {(primary || secondary || tertiary) && (
        <div className="mt-1 flex flex-wrap justify-center gap-2 [&>*]:min-h-12 [&>*]:rounded-full">
          {primary && renderAction(primary, "default")}
          {secondary && renderAction(secondary, "outline")}
          {tertiary && renderAction(tertiary, "outline")}
        </div>
      )}
    </div>
  );
}

function renderAction(a: Action, variant: "default" | "outline") {
  const content = (
    <>
      {a.icon}
      {a.label}
    </>
  );
  // icon-audit: ok — `content` do nơi gọi truyền vào, đã gồm icon nếu cần
  if ("to" in a) {
    return (
      <Button asChild variant={variant}>
        {a.panel ? (
          <PanelLink to={a.to} panel={a.panel.id} panelParams={a.panel.params}>
            {content}
          </PanelLink>
        ) : (
          <Link to={a.to}>{content}</Link>
        )}
      </Button>
    );
  }
  return (
    <Button variant={variant} onClick={a.onClick}>
      {content}
    </Button>
  );
}
