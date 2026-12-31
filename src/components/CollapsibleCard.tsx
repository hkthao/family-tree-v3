import { useId, useState, type ReactNode } from "react";

import { CardIcon } from "@/components/CardIcon";
import { IconChevronDown, IconChevronUp } from "@/components/icons";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

import { cn } from "@/lib/utils";
import { t } from "@lingui/core/macro";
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
    <Card collapsible={false} className={cn("min-w-0 overflow-hidden rounded-[18px] border-0 shadow-none", className)}>
      <CardHeader className="border-0 bg-transparent px-3.5 py-0 sm:px-3.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-labelledby={titleId}
          aria-describedby={!open && description ? descriptionId : undefined}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-md py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {icon && <CardIcon>{icon}</CardIcon>}
          <span className="min-w-0 flex-1">
            <span
              id={titleId}
              role="heading"
              aria-level={3}
              className={`block break-words text-[17px] font-semibold leading-[1.35] ${titleClassName ?? ""}`}
            >
              {title}
            </span>
            {!open && description && (
              <span
                id={descriptionId}
                className="mt-[3px] line-clamp-2 text-[15px] text-muted-foreground sm:text-[13px]"
              >
                {description}
              </span>
            )}
          </span>
          <span
            className="shrink-0 text-muted-foreground"
            title={open ? t`Thu gọn` : t`Mở rộng`}
            aria-hidden="true"
          >
            {open ? (
              <IconChevronUp className="size-[22px]" />
            ) : (
              <IconChevronDown className="size-[22px]" />
            )}
          </span>
        </button>
        {header}
      </CardHeader>
      {(open || keepMounted) && (
        <CardContent hidden={!open} className={contentClassName}>{children}</CardContent>
      )}
      {open && footer && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/20 px-3 py-2 sm:px-4">
          {footer}
        </footer>
      )}
    </Card>
  );
}
