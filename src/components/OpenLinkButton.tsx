import type { ComponentProps, ReactNode } from "react";

import { IconExternalLink } from "@/components/icons";
import { Button } from "@/components/ui/button";

import { t } from "@lingui/core/macro";

/**
 * Nút "Mở" đi cạnh nút chép ở mọi chỗ có link chia sẻ: mở link ở tab mới để xem người nhận sẽ thấy gì.
 * Không truyền chữ thì chỉ hiện biểu tượng (kèm nhãn cho trình đọc màn hình).
 */
export function OpenLinkButton({
  url,
  children,
  size = children ? "sm" : "icon-sm",
  variant = children ? "outline" : "ghost",
  className,
}: {
  url: string;
  children?: ReactNode;
  size?: ComponentProps<typeof Button>["size"];
  variant?: ComponentProps<typeof Button>["variant"];
  className?: string;
}) {
  return (
    <Button asChild size={size} variant={variant} className={className}>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={children ? undefined : t`Mở link`}
        title={t`Mở link trong tab mới`}
      >
        <IconExternalLink className={children ? "mr-1.5 h-4 w-4" : "h-4 w-4"} />
        {children}
      </a>
    </Button>
  );
}
