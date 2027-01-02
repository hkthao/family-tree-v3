import { InCardContext } from "@/components/form/inCard";
import { CardFoot, CardHead } from "@/components/card/CardParts";
import { cn } from "@/lib/utils";
import { useId, useState, type ReactNode } from "react";

/**
 * Thẻ thu gọn / mở rộng được của các tab Lịch: tiêu đề, đường kẻ, nội dung, chân thẻ.
 * Không dùng `<details>` vì cần xếp dọc (flex) để hai thẻ đứng cạnh nhau cao bằng nhau, chân thẻ nằm đáy.
 */
export function FoldCard({
  title,
  subtitle,
  icon,
  footer,
  bodyClassName = "px-3.5 py-3",
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  footer?: ReactNode;
  bodyClassName?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const titleId = useId();
  const descriptionId = useId();
  return (
    <div data-slot="card" data-open={open} className="app-card min-w-0 overflow-hidden rounded-[18px] bg-card">
      <CardHead title={title} subtitle={subtitle} icon={icon} open={open} onToggle={() => setOpen((v) => !v)} level={2}
        titleId={titleId} descriptionId={descriptionId} />
      {/* Ẩn chứ không gỡ, để lựa chọn đang sửa dở không mất khi thu gọn. */}
      <div hidden={!open} className={cn("app-card-body", bodyClassName)}>
        {/* Nhóm nằm trong thẻ chỉ để nhãn nhỏ, không dựng thẻ lồng thẻ. */}
        <InCardContext.Provider value>{children}</InCardContext.Provider>
      </div>
      {open && footer && <CardFoot>{footer}</CardFoot>}
    </div>
  );
}
