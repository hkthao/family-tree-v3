import { Link } from "react-router-dom";
import { t } from "@lingui/core/macro";

import { IconPlus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Nút "Thêm sự kiện" của các tab Lịch: một kiểu, một cỡ. `to` mở trang thêm, `onClick` mở form tại chỗ. */
export function AddEventButton({ to, onClick, className }: { to?: string; onClick?: () => void; className?: string }) {
  const content = <><IconPlus className="h-4 w-4" />{t`Thêm sự kiện`}</>;
  return (
    <Button size="sm" className={cn("min-h-11 lg:min-h-9 whitespace-nowrap", className)} onClick={onClick} asChild={!!to}>
      {to ? <Link to={to}>{content}</Link> : content}
    </Button>
  );
}
