import type { ReactNode } from "react";

import { CollapsibleCard } from "@/components/CollapsibleCard";
import { DividedList } from "@/components/DividedList";
import { SectionCardRowContext } from "@/components/SectionCard";

export function OverviewGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="overview-group">
      <CollapsibleCard title={title} description="" keepMounted contentClassName="p-0 sm:p-0">
        <DividedList inset="icon" className="rounded-none">
          <SectionCardRowContext.Provider value>
            {children}
          </SectionCardRowContext.Provider>
        </DividedList>
      </CollapsibleCard>
    </div>
  );
}
