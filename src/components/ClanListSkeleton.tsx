import { t } from "@lingui/core/macro";
import { LoaderCircle } from "lucide-react";

export function ClanListSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{t`Đang tải…`}</span>
      <div aria-hidden="true" className="space-y-3">
        <LoaderCircle className="mx-auto size-7 text-muted-foreground motion-safe:animate-spin" />
        <div className="h-11 rounded-xl bg-muted/60 motion-safe:animate-pulse" />
        <div className="space-y-3.5 rounded-[18px] bg-card p-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 motion-safe:animate-pulse">
              <span className="size-11 shrink-0 rounded-full bg-muted" />
              <span className="min-w-0 flex-1 space-y-2">
                <span className="block h-4 w-[68%] rounded-full bg-muted" />
                <span className="block h-3 w-[44%] rounded-full bg-muted" />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
