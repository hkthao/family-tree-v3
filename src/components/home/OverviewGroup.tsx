import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

import { CollapsibleCard } from "@/components/CollapsibleCard";
import { DividedList } from "@/components/DividedList";
import { SectionCardFixedContext, SectionCardRowContext } from "@/components/SectionCard";

/** Nhóm thẻ trên Tổng quan: các mục bên trong luôn mở sẵn, không thu gọn. */
export function OverviewGroup({ title, subtitle, icon, columns = false, split = false, children }: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  /** Thẻ rộng cả hàng: máy tính xếp các dòng thành hai cột. */
  columns?: boolean;
  /** Các mục xếp sẵn vào hai `.overview-col` (máy tính đặt cạnh nhau) . */
  split?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="overview-group">
      <CollapsibleCard title={title} icon={icon} description={subtitle} keepMounted contentClassName="p-0 sm:p-0">
        <DividedList inset="text" className={cn("rounded-none", columns && "overview-columns", split && "overview-split")}>
          <SectionCardRowContext.Provider value>
            <SectionCardFixedContext.Provider value>
              {children}
            </SectionCardFixedContext.Provider>
          </SectionCardRowContext.Provider>
        </DividedList>
      </CollapsibleCard>
    </div>
  );
}
