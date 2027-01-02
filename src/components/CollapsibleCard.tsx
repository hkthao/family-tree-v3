import { CardFoot, CardHead } from "@/components/card/CardParts";
import { InCardContext } from "@/components/form/inCard";
import { useId, useState, type ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";

import { cn } from "@/lib/utils";
/**
 * Thẻ có tiêu đề bấm được để thu gọn / mở rộng nội dung (mũi tên bên phải).
 * Dùng cho các khối dài ở màn chi tiết để người xem điện thoại cuộn ít hơn.
 */
export function CollapsibleCard({
  title,
  icon,
  description,
  header,
  footer,
  titleClassName,
  className,
  contentClassName,
  defaultOpen = true,
  keepMounted = false,
  children,
}: {
  title: ReactNode;
  /** Icon trong vòng tròn trước tiêu đề, như mọi thẻ. */
  icon?: ReactNode;
  description: string;
  /** Nút / liên kết HÀNH ĐỘNG của thẻ (vd. "Thêm…") — thanh dưới cùng, cùng kiểu footer của SectionCard. Chỉ hiện khi thẻ mở. */
  footer?: ReactNode;
  /** Phần mô tả dưới tiêu đề, luôn hiện kể cả khi thu gọn. */
  header?: ReactNode;
  titleClassName?: string;
  className?: string;
  contentClassName?: string;
  defaultOpen?: boolean;
  keepMounted?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card collapsible={false} className={cn("app-card min-w-0 overflow-hidden rounded-[18px] border-0 shadow-none", className)}>
      <CardHead title={title} subtitle={description} icon={icon} open={open} onToggle={() => setOpen((v) => !v)}
        titleId={titleId} descriptionId={descriptionId} titleClassName={titleClassName} />
      {header}
      {(open || keepMounted) && (
        <CardContent hidden={!open} className={cn("app-card-body", contentClassName)}>
          <InCardContext.Provider value>{children}</InCardContext.Provider>
        </CardContent>
      )}
      {open && footer && <CardFoot>{footer}</CardFoot>}
    </Card>
  );
}
