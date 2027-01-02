import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { IconTree, IconTrash, IconX } from "@/components/icons";
import { t } from "@lingui/core/macro";

export function SelectionBar({ count, total, onSelectAll, onClear, onBranch, onDelete, deleting, progress }: {
  count: number; total: number; onSelectAll: () => void; onClear: () => void;
  onBranch?: () => void; onDelete: () => void; deleting?: boolean; progress?: string;
}) {
  useEffect(() => {
    document.documentElement.classList.add("selection-bar-active");
    return () => document.documentElement.classList.remove("selection-bar-active");
  }, []);
  return <div className="fixed inset-x-[var(--gutter)] bottom-3 z-40 rounded-[22px] border bg-card px-3 py-2.5 shadow-xl lg:bottom-5 lg:left-1/2 lg:right-auto lg:flex lg:-translate-x-1/2 lg:items-center lg:gap-2 lg:rounded-full lg:px-4 lg:py-2">
    <div className="relative flex min-h-9 items-center gap-2 whitespace-nowrap pr-9 lg:contents">
      <span className="mr-auto font-semibold lg:order-1">{progress || t`Đã chọn ${count} / ${total}`}</span>
      <Button type="button" variant="ghost" className="min-h-11 whitespace-nowrap rounded-full px-2 text-primary lg:order-2 lg:h-11 lg:min-h-11 lg:w-32 lg:justify-center" onClick={onSelectAll} disabled={deleting}>{t`Tất cả ${total}`}</Button>
      <Button type="button" variant="ghost" className="absolute right-0 size-11 shrink-0 rounded-full p-0 lg:static lg:order-4" aria-label={t`Bỏ chọn`} title={t`Bỏ chọn`} onClick={onClear} disabled={deleting}><IconX className="size-5" /></Button>
    </div>
    <div className={`mt-2 grid ${onBranch ? "grid-cols-2" : "grid-cols-1"} gap-2 lg:order-3 lg:mt-0 lg:flex`}>
      {onBranch && <Button type="button" variant="outline" className="h-11 whitespace-nowrap rounded-full lg:w-32 lg:justify-center" onClick={onBranch} disabled={deleting}><IconTree className="size-4" />{t`Đổi chi`}</Button>}
      <Button type="button" variant="destructive-ghost" className="h-11 whitespace-nowrap rounded-full border border-destructive/30 lg:w-32 lg:justify-center" disabled={deleting} onClick={onDelete}><IconTrash className="size-4" />{t`Xoá`}</Button>
    </div>
  </div>;
}
