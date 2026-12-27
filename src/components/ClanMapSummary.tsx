import type { ReactNode } from "react";

import { ProvinceMap } from "@/components/ProvinceMap";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

/**
 * Thân khối "Bản đồ dòng họ" DÙNG CHUNG cho Tổng quan trong app (MapOverviewCard) và trang chia sẻ (SiteHome):
 * bản đồ tô theo số con cháu từng tỉnh + danh sách tỉnh nhiều nhất. Không có khung bọc — mỗi nơi tự bọc.
 * `people` = { mã tỉnh: số người }. `before` / `after` là phần riêng của từng nơi (chip số liệu lớp, ghi chú mộ phần…).
 */
export function ClanMapSummary({
  people,
  nameOf,
  topN = 3,
  size = "sm",
  onSelect,
  before,
  after,
  emptyHint,
}: {
  people: Record<string, number>;
  nameOf: (code: string) => string;
  topN?: number;
  /** sm = thu nhỏ (Tổng quan); md = bản đồ cao hơn (trang chia sẻ). */
  size?: "sm" | "md";
  /** Có = bấm tỉnh để đi tiếp (Tổng quan → trang bản đồ); không có = chỉ xem. */
  onSelect?: () => void;
  before?: ReactNode;
  after?: ReactNode;
  /** Có = hiện thay cho danh sách khi chưa có dữ liệu khu vực. */
  emptyHint?: ReactNode;
}) {
  const top = Object.entries(people)
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN);
  const md = size === "md";
  return (
    <div
      data-map-summary
      className={cn(
        "grid grid-cols-1 items-center sm:grid-cols-[minmax(0,var(--map-w))_1fr]",
        md ? "gap-8 [--map-w:16rem]" : "gap-4 [--map-w:15rem]",
      )}
    >
      <div className={cn("mx-auto w-full", md ? "max-w-[16rem]" : "max-w-[15rem]")}>
        <ProvinceMap
          counts={people}
          selected={null}
          onSelect={() => onSelect?.()}
          unit={t`người`}
          className={cn(
            "mx-auto w-full",
            md ? "h-[22rem] max-h-[22rem]" : "h-auto max-h-72",
          )}
        />
      </div>

      <div className="min-w-0 space-y-3">
        {before}
        {emptyHint ? (
          <p className="text-sm text-muted-foreground">{emptyHint}</p>
        ) : (
          <div>
            <p className="mb-1.5 text-sm font-medium">{t`Con cháu nhiều nhất ở`}</p>
            <ol className="space-y-1 text-sm">
              {top.map(([code, n], i) => (
                <li
                  key={code}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="min-w-0 truncate">
                    <span className="mr-2 text-muted-foreground">{i + 1}.</span>
                    {nameOf(code)}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {t`${n} người`}
                  </span>
                </li>
              ))}
              {top.length === 0 && (
                <li className="text-muted-foreground">{t`Chưa có.`}</li>
              )}
            </ol>
          </div>
        )}
        {after}
      </div>
    </div>
  );
}
