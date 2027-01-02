import { InCardContext } from "@/components/form/inCard";
import { useContext, useId, useState, type ReactNode } from "react";

import { CardHead } from "@/components/card/CardParts";
import { IconList } from "@/components/icons";

/** Thẻ có đầu thẻ (icon ngang dòng tiêu đề, dòng phụ, đường kẻ), gập/mở được và nhớ trạng thái. */
export function HeadedCard({ title, subtitle, icon, storageKey, heading = "h2", children }: {
  title: ReactNode;
  subtitle: ReactNode;
  icon?: ReactNode;
  storageKey: string;
  heading?: "h2" | "h3" | "h4";
  children: ReactNode;
}) {
  const inCard = useContext(InCardContext);
  const bodyId = useId();
  const titleId = useId();
  const descriptionId = useId();
  const key = `form-card:${storageKey}`;
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(key) !== "0";
    } catch {
      return true;
    }
  });
  const toggle = () => {
    try {
      localStorage.setItem(key, open ? "0" : "1");
    } catch {
      /* chỉ là tiện ích nhớ trạng thái */
    }
    setOpen(!open);
  };
  const Label = heading;
  if (inCard)
    return (
      <div className="grid gap-1.5">
        <Label className="px-3.5 font-sans text-sm font-semibold text-muted-foreground">{title}</Label>
        {children}
      </div>
    );
  return (
    // Ô bắt buộc nằm trong thẻ đang gập mà thiếu thì mở thẻ ra, kẻo bấm Lưu không thấy gì xảy ra.
    <div className="app-card form-card overflow-hidden rounded-[18px] bg-card" onInvalidCapture={() => setOpen(true)}>
      <CardHead title={title} subtitle={subtitle} icon={icon ?? <IconList />} open={open} onToggle={toggle}
        level={Number(heading.slice(1)) as 2 | 3 | 4} titleId={titleId} descriptionId={descriptionId} />
      <div id={bodyId} className="app-card-body form-card-body" hidden={!open}>
        <InCardContext.Provider value>{children}</InCardContext.Provider>
      </div>
    </div>
  );
}
