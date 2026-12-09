import type { ReactNode } from "react";

import { IconCalendar } from "@/components/icons";

/**
 * Nội dung chi tiết một sự kiện / ngày giỗ — dùng chung cho hộp thoại trong app quản trị và ngăn kéo + trang riêng
 * của trang dòng họ. Chỉ trình bày; liên kết và nút thao tác do nơi dùng truyền vào.
 */
export function EventDetailBody({
  kicker,
  title,
  dateLines,
  notes,
  links,
  footer,
}: {
  kicker: string;
  title: string;
  /** Mỗi phần tử một dòng ngày (vd dương lịch, âm lịch, can chi). */
  dateLines: string[];
  notes?: string | null;
  links?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{kicker}</p>
        <h3 className="mt-0.5 break-words text-xl font-semibold">{title}</h3>
      </div>
      <div className="flex items-start gap-2 text-sm">
        <IconCalendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="space-y-0.5">
          {dateLines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      </div>
      {notes && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{notes}</p>}
      {links && <div className="flex flex-col gap-1.5">{links}</div>}
      {footer && <div className="pt-1">{footer}</div>}
    </div>
  );
}
