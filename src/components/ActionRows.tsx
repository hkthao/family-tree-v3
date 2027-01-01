import type { ReactNode } from "react";

import { DividedList } from "@/components/DividedList";
import { IconChevronRight } from "@/components/icons";

export interface ActionRow {
  key: string;
  icon: ReactNode;
  /** Icon ngang dòng tiêu đề thay vì giữa hàng (hàng có chú thích dài). */
  iconTop?: boolean;
  title: string;
  desc?: string;
  onSelect: () => void;
}

/** Các dòng việc trong một thẻ: biểu tượng, tên, mô tả ngắn, mũi tên (ngăn kéo của cây). */
export function ActionRows({ rows }: { rows: ActionRow[] }) {
  return (
    <DividedList as="ul" className="rounded-none [&>*+*]:before:left-[44px]">
      {rows.map((r) => (
        <li key={r.key}>
          <button
            type="button"
            data-wrap
            onClick={r.onSelect}
            className="flex min-h-[52px] w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-hover focus-visible:bg-soft focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <span aria-hidden="true" className={`shrink-0 text-primary [&>svg]:size-5 ${r.iconTop ? "self-start" : ""}`}>{r.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block">{r.title}</span>
              {r.desc && <span className="block text-[15px] text-muted-foreground">{r.desc}</span>}
            </span>
            <IconChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </li>
      ))}
    </DividedList>
  );
}
