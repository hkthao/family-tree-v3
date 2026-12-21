import { useId, useState, type ReactNode } from "react";

import { IconChevronDown, IconChevronUp } from "@/components/icons";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

import { t } from "@lingui/core/macro";
/**
 * Thẻ có tiêu đề bấm được để thu gọn / mở rộng nội dung (mũi tên bên phải).
 * Dùng cho các khối dài ở màn chi tiết để người xem điện thoại cuộn ít hơn.
 */
export function CollapsibleCard({
  title,
  description,
  header,
  footer,
  titleClassName,
  contentClassName,
  defaultOpen = true,
  children,
}: {
  title: ReactNode;
  description: string;
  /** Nút / liên kết HÀNH ĐỘNG của thẻ (vd. "Thêm…") — thanh dưới cùng, cùng kiểu footer của SectionCard. Chỉ hiện khi thẻ mở. */
  footer?: ReactNode;
  /** Phần mô tả dưới tiêu đề, luôn hiện kể cả khi thu gọn. */
  header?: ReactNode;
  titleClassName?: string;
  contentClassName?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card collapsible={false}>
      <CardHeader className={open ? "" : "pb-6"}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-labelledby={titleId}
          aria-describedby={!open ? descriptionId : undefined}
          className="flex w-full items-center justify-between gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="min-w-0">
            <span
              id={titleId}
              role="heading"
              aria-level={3}
              className={`text-base font-semibold leading-tight sm:text-lg ${titleClassName ?? ""}`}
            >
              {title}
            </span>
            {!open && (
              <span
                id={descriptionId}
                className="mt-0.5 line-clamp-2 text-sm text-muted-foreground"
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
              <IconChevronUp className="h-5 w-5" />
            ) : (
              <IconChevronDown className="h-5 w-5" />
            )}
          </span>
        </button>
        {header}
      </CardHeader>
      {open && (
        <CardContent className={contentClassName}>{children}</CardContent>
      )}
      {open && footer && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/20 px-3 py-2 sm:px-4">
          {footer}
        </footer>
      )}
    </Card>
  );
}
