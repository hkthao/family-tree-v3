import { Link } from "react-router-dom";
import type { ReactNode } from "react";

import { IconChevronRight } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Khung danh sách dòng họ (bản vẽ ODongHo / OTheDongHo): danh sách = một thẻ chung có đường kẻ; lưới = từng thẻ. */
export function ClanRecordList({ grid, children }: { grid: boolean; children: ReactNode }) {
  return (
    <ul
      className={
        grid
          ? "grid grid-cols-3 gap-2.5"
          : "overflow-hidden rounded-[18px] bg-card [&>li+li]:relative [&>li+li]:before:pointer-events-none [&>li+li]:before:absolute [&>li+li]:before:left-3.5 [&>li+li]:before:right-0 [&>li+li]:before:top-0 [&>li+li]:before:border-t-[0.5px] [&>li+li]:before:border-[color:var(--ke)] [&>li+li]:before:content-['']"
      }
    >
      {children}
    </ul>
  );
}

/** Một dòng họ: tên, mô tả một dòng, số liệu, liên kết, nhãn; mũi tên phải ở dạng danh sách. */
export function ClanRecord({
  to,
  name,
  description,
  meta,
  links,
  chips,
  footnote,
  heading: Heading = "h2",
  grid,
}: {
  to: string;
  name: string;
  description?: string | null;
  meta: ReactNode;
  links?: ReactNode;
  chips?: ReactNode;
  /** Dòng phụ chỉ hiện trên máy tính (ngày tạo / cập nhật). */
  footnote?: ReactNode;
  heading?: "h2" | "h3";
  grid: boolean;
}) {
  return (
    <li className="min-w-0">
      <Link
        to={to}
        className={cn(
          "flex gap-2.5 hover:bg-soft",
          grid ? "h-full flex-col rounded-[18px] bg-card p-[13px]" : "items-start px-3.5 py-3",
        )}
      >
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col gap-[3px]",
            grid ? "w-full gap-[5px]" : "lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_290px] lg:items-center lg:gap-x-5 lg:gap-y-0.5",
          )}
        >
          <Heading className={cn("clan-name text-[19px] font-semibold leading-[1.3] [overflow-wrap:anywhere]", !grid && "lg:col-start-1 lg:row-start-1 lg:truncate")}>{name}</Heading>
          {description && <p className={cn("truncate text-[15px] text-muted-foreground", !grid && "lg:col-start-2 lg:row-start-1")}>{description}</p>}
          <p className={cn("text-[15px] text-muted-foreground", grid ? "mt-auto pt-1.5" : "lg:col-start-1 lg:row-start-2")}>{meta}</p>
          {footnote && <div className={cn("hidden lg:block", !grid && "lg:col-start-1 lg:row-start-3")}>{footnote}</div>}
          {links && <div className={cn("min-w-0 empty:hidden", !grid && "lg:col-start-2 lg:row-start-2")}>{links}</div>}
          {chips && <div className={cn("min-w-0 empty:hidden", !grid && "lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:[&>*]:mt-0 lg:[&>*]:justify-end")}>{chips}</div>}
        </div>
        {!grid && <IconChevronRight className="size-5 shrink-0 self-center text-muted-foreground" />}
      </Link>
    </li>
  );
}
