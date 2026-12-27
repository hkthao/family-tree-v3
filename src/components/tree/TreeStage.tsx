import type { ReactNode } from "react";
import { t } from "@lingui/core/macro";

import { IconInfo } from "@/components/icons";

import "./tree-screen.css";

export const TREE_FRAME_CLASS = "tree-stage-height tree-frame relative overflow-hidden rounded-[24px] border border-border bg-card";
export const TREE_MINIMAP_POSITION = "bottom-[60px] right-2.5";

export function TreeStatus({ children }: { children: ReactNode }) {
  return (
    <div className="print-hide flex items-start gap-2 px-1.5 text-sm text-muted-foreground">
      <IconInfo aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {children}
    </div>
  );
}

export function TreeLoading({ label = t`Đang tải cây…` }: { label?: string }) {
  return (
    <div className="tree-stage-height flex w-full flex-col items-center justify-end gap-3 pb-7 text-muted-foreground" role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 motion-safe:animate-spin" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d="M12 3v4" transform={`rotate(${i * 45} 12 12)`} opacity={(i + 1) / 8} />
        ))}
      </svg>
      <div aria-hidden="true" className="tree-loading-cards flex w-full flex-1 flex-col items-center justify-between">
        {[0, 1, 2].map((row) => (
          <div key={row} className="contents">
            {row > 0 && <span className="w-px flex-1 bg-border" />}
            <div className="flex gap-7">
              <span className="h-[clamp(4rem,14.4dvh,7rem)] w-20 rounded-[14px] bg-muted/60" />
              <span className="h-[clamp(4rem,14.4dvh,7rem)] w-20 rounded-[14px] bg-muted/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
