import { IconArrowLeft, IconArrowRight, IconList } from "@/components/icons";
import { Select } from "@/components/ui/select";

import { t } from "@lingui/core/macro";
/**
 * Component phân trang chuẩn cho toàn app — style lấy từ `/people`
 * làm canonical. Cấu trúc:
 *
 *   ( ←  Trang P / TP · X–Y/total {unit}  → )   [N/trang ▾]
 *
 * Chú ý:
 *  - `total`, `pageSize` là bắt buộc để render khoảng "X–Y / total".
 *  - `unit` (vd. "người", "bài", "video") là suffix tuỳ chọn.
 *  - `pageSizeOptions` hiển thị <select> đổi số/trang. Nếu không
 *    truyền → ẩn select.
 *  - Chỉ một trang: ẩn cả thanh; ô "N/trang" chỉ còn khi số dòng nhiều hơn lựa chọn nhỏ nhất.
 */
export function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  unit,
  isFetching = false,
  onPageChange,
  pageSizeOptions,
  onPageSizeChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  /** Suffix sau số tổng, vd. "người" → "100 người". */
  unit?: string;
  isFetching?: boolean;
  onPageChange: (p: number) => void;
  pageSizeOptions?: ReadonlyArray<number>;
  onPageSizeChange?: (size: number) => void;
}) {
  // page > 1: địa chỉ cũ trỏ quá trang cuối, vẫn phải lùi lại được.
  const showPages = totalPages > 1 || page > 1;
  const showSize =
    !!pageSizeOptions && !!onPageSizeChange && (showPages || total > Math.min(...pageSizeOptions));
  if (!showPages && !showSize) return null;

  const range =
    total > 0
      ? `${Math.min((page - 1) * pageSize + 1, total)}–${Math.min(page * pageSize, total)}/${total}${unit ? ` ${unit}` : ""}`
      : "—";
  const arrow =
    "grid size-11 place-items-center rounded-full bg-soft text-primary disabled:pointer-events-none disabled:bg-transparent disabled:text-muted-foreground disabled:opacity-40 lg:size-9 lg:bg-transparent lg:text-muted-foreground lg:hover:bg-soft";

  return (
    <div className="flex flex-col items-center gap-2 lg:flex-row lg:gap-4">
      {showPages && (
        <nav
          aria-label={t`Phân trang`}
          className="grid w-full max-w-[360px] grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-2 rounded-full border bg-card p-[3px] text-muted-foreground shadow-[0_2px_8px_rgba(44,26,17,.08)] lg:flex lg:w-auto lg:max-w-none lg:gap-1 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
        >
          <button type="button" className={arrow} disabled={page <= 1} onClick={() => onPageChange(Math.max(1, Math.min(page - 1, totalPages)))} aria-label={t`Trang trước`} title={t`Trang trước`}>
            <IconArrowLeft className="size-[22px] lg:size-[18px]" />
          </button>
          <p className="text-center leading-tight tabular-nums lg:flex lg:items-baseline lg:gap-1.5">
            <strong className="block whitespace-nowrap text-[16px] text-foreground lg:text-[15px] lg:text-muted-foreground">
              {t`Trang ${page} / ${totalPages}`}
            </strong>
            <small className="block text-[14px] lg:text-[15px] lg:before:content-['·_']">
              {range}
              {isFetching && ` · ${t`đang tải…`}`}
            </small>
          </p>
          <button type="button" className={arrow} disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label={t`Trang sau`} title={t`Trang sau`}>
            <IconArrowRight className="size-[22px] lg:size-[18px]" />
          </button>
        </nav>
      )}
      {showSize && (
        <label className="text-muted-foreground">
          <span className="sr-only">{t`Số dòng mỗi trang`}</span>
          <Select
            value={pageSize}
            onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
            icon={<IconList />}
            className="w-auto"
          >
            {pageSizeOptions?.map((n) => (
              <option key={n} value={n}>
                {t`${n}/trang`}
              </option>
            ))}
          </Select>
        </label>
      )}
    </div>
  );
}
