import type { ReactNode } from "react";

import { IconChevronRight } from "@/components/icons";

export function OverviewRowContent({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="overview-row-icon" aria-hidden="true">{icon}</span>
      <span className="min-w-0">{children}</span>
      <IconChevronRight className="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
    </>
  );
}

export function OverviewDisclosure({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <details className="overview-disclosure">
      <summary className="overview-row">
        <OverviewRowContent icon={icon}>{label}</OverviewRowContent>
      </summary>
      {children}
    </details>
  );
}
