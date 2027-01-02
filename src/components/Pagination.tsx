import { IconChevronRight } from "@/components/icons";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";
const ARROW =
  "grid size-10 place-items-center rounded-full bg-soft text-primary disabled:pointer-events-none disabled:bg-transparent disabled:text-muted-foreground disabled:opacity-40 lg:h-8 lg:w-10 lg:rounded-none lg:border lg:bg-card lg:text-foreground lg:hover:bg-hover lg:disabled:bg-card";

/** Nút mũi tên của thanh phân trang, dùng chung với nút chuyển mốc ở dòng thời gian. */
export function PagerArrow({
  back = false,
  label,
  disabled,
  onClick,
  className = "",
}: {
  back?: boolean;
  label: string;
  disabled: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button type="button" className={cn(ARROW, className)} disabled={disabled} onClick={onClick} aria-label={label} title={label}>
      <IconChevronRight className={cn("size-[22px] lg:size-[18px]", back && "rotate-180")} />
    </button>
  );
}

/**
 * Component phân trang chuẩn cho toàn app — style lấy từ `/people`
 * làm canonical. Cấu trúc:
 *
 *   ( ←  Trang P / TP · X–Y/total  → )   [N/trang ▾]
 *
 * Chú ý:
 *  - `total`, `pageSize` là bắt buộc để render khoảng "X–Y/total" (chỉ số, không ghi đơn vị).
 *  - `pageSizeOptions` hiển thị <select> đổi số/trang. Nếu không
 *    truyền → ẩn select.
 *  - Chỉ một trang: ẩn cả thanh; ô "N/trang" chỉ còn khi số dòng nhiều hơn lựa chọn nhỏ nhất.
 */
export function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  isFetching = false,
  onPageChange,
  pageSizeOptions,
  onPageSizeChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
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
      ? `${Math.min((page - 1) * pageSize + 1, total)}–${Math.min(page * pageSize, total)}/${total}`
      : "—";
  return (
    <div className="flex items-center justify-center gap-2 max-lg:!mt-2 lg:justify-end lg:gap-3">
      {showPages && (
        <nav
          aria-label={t`Phân trang`}
          className="grid min-w-0 max-w-[360px] flex-1 grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-1 rounded-full border bg-card px-0.5 text-muted-foreground max-lg:h-[48px] shadow-[0_2px_8px_rgba(44,26,17,.08)] lg:flex lg:max-w-none lg:flex-none lg:gap-0 lg:border-0 lg:bg-transparent lg:px-0 lg:shadow-none"
        >
          <PagerArrow back className="lg:order-2 lg:rounded-l-lg" label={t`Trang trước`} disabled={page <= 1} onClick={() => onPageChange(Math.max(1, Math.min(page - 1, totalPages)))} />
          <p className="text-center leading-tight tabular-nums lg:order-1 lg:mr-3 lg:flex lg:items-baseline lg:gap-1.5">
            <strong className="block whitespace-nowrap text-[16px] text-foreground lg:text-[13px] lg:font-medium lg:text-muted-foreground">
              {t`Trang ${page} / ${totalPages}`}
            </strong>
            <small className="block whitespace-nowrap text-[13px] lg:text-[13px] lg:before:content-['·_']">
              {range}
              {isFetching && ` · ${t`đang tải…`}`}
            </small>
          </p>
          <PagerArrow className="lg:order-3 lg:rounded-r-lg lg:border-l-0" label={t`Trang sau`} disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} />
        </nav>
      )}
      {showSize && (
        <label className="shrink-0 text-muted-foreground">
          <span className="sr-only">{t`Số dòng mỗi trang`}</span>
          <Select
            value={pageSize}
            onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
            className="w-auto max-lg:h-[48px] max-lg:rounded-full max-lg:pl-4 lg:h-8 lg:min-h-8 lg:rounded-lg lg:text-[13px]"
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
