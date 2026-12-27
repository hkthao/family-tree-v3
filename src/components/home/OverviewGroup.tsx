import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

import { CollapsibleCard } from "@/components/CollapsibleCard";
import { DividedList } from "@/components/DividedList";
import { SectionCardRowContext } from "@/components/SectionCard";

export function OverviewGroup({ title, columns = false, split = false, children }: {
  title: string;
  /** Thẻ rộng cả hàng: máy tính xếp các dòng thành hai cột. */
  columns?: boolean;
  /** Các mục xếp sẵn vào hai `.overview-col`; máy tính đặt hai cột cạnh nhau. */
  split?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="overview-group">
      <CollapsibleCard title={title} description="" keepMounted contentClassName="p-0 sm:p-0">
        <DividedList inset="icon" className={cn("rounded-none", columns && "overview-columns", split && "overview-split")}>
          <SectionCardRowContext.Provider value>
            {children}
          </SectionCardRowContext.Provider>
        </DividedList>
      </CollapsibleCard>
    </div>
  );
}
