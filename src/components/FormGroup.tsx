import { IconChevronDown, IconChevronUp } from "@/components/icons";
import { ActionArea } from "@/components/ui/button";

import { t } from "@lingui/core/macro";
/**
 * Một nhóm ô nhập dạng card: thanh tiêu đề riêng (số thứ tự, tên nhóm, nhãn
 * Bắt buộc / Tuỳ chọn) tách khỏi phần thân bằng đường kẻ, để lướt qua là phân
 * biệt được nhóm nào. Nhóm tuỳ chọn (`collapsible`) thu gọn sẵn cho form ngắn.
 */
export function FormGroup({
  step,
  title,
  desc,
  collapsible,
  defaultOpen,
  badge,
  footer,
  allowOverflow,
  plain,
  variant = "default",
  children,
}: {
  /** Số thứ tự; bỏ trống khi card đứng một mình (vd. trang Cài đặt). */
  step?: number;
  title: string;
  desc: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  /** Nhãn cạnh tên nhóm. Mặc định: nhóm thu gọn được là Tuỳ chọn, còn lại là Bắt buộc. */
  badge?: "required" | "optional" | "none";
  /** Hàng hành động cuối card (vd. nút Lưu thay đổi): kẻ ngang phía trên, nút dồn phải; điện thoại xếp dọc, nút chính ở dưới cùng. */
  footer?: React.ReactNode;
  /** Card chứa ô có popup thả xuống (lịch chọn ngày…): không cắt phần tràn ra ngoài khung. */
  allowOverflow?: boolean;
  /** Theo bản vẽ OTheDau: không khung, không số bước; các hàng nằm thẳng trên nền. Tiêu đề kèm dòng mô tả. */
  plain?: boolean;
  variant?: "default" | "grouped";
  children: React.ReactNode;
}) {
  const kind = badge ?? (collapsible ? "optional" : "required");
  const grouped = variant === "grouped";
  const head = (
    <>
      {step !== undefined && (
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground ${grouped ? "text-sm font-bold" : "text-xs font-semibold"}`}>
          {step}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-1.5">
          <span className={grouped ? "text-[17px] font-semibold" : "text-base font-semibold"}>{title}</span>
          {kind !== "none" && (
            <span
              className={
                kind === "optional"
                  ? "rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                  : "rounded-full bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
              }
            >
              {kind === "optional" ? t`Tuỳ chọn` : t`Bắt buộc`}
            </span>
          )}
        </span>
        <span className={`mt-0.5 block font-normal text-muted-foreground ${grouped ? "text-[15px] lg:text-[13px]" : "text-xs"}`}>
          {desc}
        </span>
      </span>
    </>
  );
  if (plain) {
    // Tiêu đề kiểu Apple: tên nhóm kèm một dòng mô tả ngay dưới, không đóng khung.
    const cls = "on-bg flex min-h-12 items-center justify-between gap-3 py-1 [html[data-bg=on]_&]:mb-1.5";
    const text = (
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-1.5 font-sans text-[17px] font-bold">
          {title}
          {/* Kiểu không khung chỉ hiện nhãn khi nơi dùng nói rõ. */}
          {badge && badge !== "none" && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge === "optional" ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}>
              {badge === "optional" ? t`Tuỳ chọn` : t`Bắt buộc`}
            </span>
          )}
        </span>
        <span className="block font-sans text-[13px] font-normal text-muted-foreground">{desc}</span>
      </span>
    );
    if (!collapsible) {
      return (
        <section>
          <div className={cls}><h3>{text}</h3></div>
          <div className="icon-column space-y-2">{children}</div>
        </section>
      );
    }
    return (
      <details open={defaultOpen} className="group">
        <summary className={`${cls} cursor-pointer list-none rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden`}>
          {text}
          <IconChevronDown className="-mr-[5px] h-5 w-5 shrink-0 text-primary group-open:hidden" />
          <IconChevronUp className="-mr-[5px] hidden h-5 w-5 shrink-0 text-primary group-open:block" />
        </summary>
        <div className="icon-column mt-1 space-y-2">{children}</div>
      </details>
    );
  }
  const footerEl = footer ? (
    <ActionArea>
      <div className="flex flex-col-reverse gap-2 border-t bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:gap-3 [&>button]:w-full sm:[&>button]:w-auto">
        {footer}
      </div>
    </ActionArea>
  ) : null;
  const bodyCls = grouped ? "clan-card-body" : "space-y-5 p-4";
  const card = grouped
    ? "overflow-clip rounded-[18px] bg-card text-card-foreground"
    : `${allowOverflow ? "" : "overflow-hidden "}rounded-xl border bg-card text-card-foreground shadow-sm`;
  const headCls = grouped
    ? "flex items-start gap-2.5 px-3.5 pb-3 pt-3.5"
    : `flex items-start gap-3 bg-muted/30 px-4 py-3${allowOverflow ? " rounded-t-[17px] group-[:not([open])]:rounded-b-[17px]" : ""}`;
  if (!collapsible) {
    return (
      <section className={card}>
        <div className={`${headCls} border-b`}>{head}</div>
        <div className={bodyCls}>{children}</div>
        {footerEl}
      </section>
    );
  }
  return (
    <details open={defaultOpen} className={`group ${card}`}>
      <summary
        className={`${headCls} cursor-pointer list-none ${grouped ? "hover:bg-hover focus-visible:bg-primary/10 focus-visible:outline-none forced-colors:focus-visible:outline forced-colors:focus-visible:outline-2 forced-colors:focus-visible:-outline-offset-2" : "hover:bg-hover"} ${grouped ? "" : "group-open:border-b"} [&::-webkit-details-marker]:hidden`}
      >
        {head}
        {/* Cùng kiểu nút chevron đơn của CardHeader thu gọn được (ui/card.tsx). */}
        <span
          className={`inline-flex h-8 shrink-0 items-center justify-center rounded-md text-muted-foreground group-open:hidden ${grouped ? "w-5 self-center" : "w-8"}`}
          title={t`Mở rộng`}
        >
          <IconChevronDown className="h-4 w-4" />
        </span>
        <span
          className={`hidden h-8 shrink-0 items-center justify-center rounded-md text-muted-foreground group-open:inline-flex ${grouped ? "w-5 self-center" : "w-8"}`}
          title={t`Thu gọn`}
        >
          <IconChevronUp className="h-4 w-4" />
        </span>
      </summary>
      <div className={bodyCls}>{children}</div>
      {footerEl}
    </details>
  );
}
