import { Link } from "react-router-dom";

import { StateCard } from "@/components/StateCard";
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
  query?: string;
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
  query,
  description,
  primary,
  secondary,
  tertiary,
}: Props) {
  return (
    <StateCard
      data-testid="empty-state"
      icon={icon}
      title={title}
      description={query ? (
        <>
          <span className="mb-2 inline-block max-w-full break-words rounded-full bg-soft px-3 py-1 font-medium text-foreground" dir="auto">{query}</span>
          {description && <span className="block">{description}</span>}
        </>
      ) : description}
      actions={
        primary || secondary || tertiary ? (
          <>
            {primary && renderAction(primary, "default")}
            {secondary && renderAction(secondary, "outline")}
            {tertiary && renderAction(tertiary, "outline")}
          </>
        ) : null
      }
    />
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
