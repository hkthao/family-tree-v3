import { useEffect, useState } from "react";

import { IconRefresh } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useClanFreshness } from "@/hooks/useClanFreshness";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";
interface Props {
  clanId: string;
  /** data_version from the cached clan detail query. */
  cachedVersion: number | null;
  /**
   * Drop the "Cập nhật lúc HH:MM" status text + collapse the
   * button to an icon-only square. The status moves into
   * the button's title attribute. Used inside dense toolbars
   * where the long form chews up a whole row on mobile.
   */
  compact?: boolean;
  /** Override style của nút compact (vd nhét gọn bên trong ô tìm kiếm). */
  className?: string;
  /** Trong ngăn kéo Tuỳ chọn: nút full chiều ngang, giờ cập nhật nằm cuối nút (kiểu chung của thao tác trong ngăn kéo). */
  block?: boolean;
}

function formatTime(d: Date): string {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function RefreshButton({
  clanId,
  cachedVersion,
  compact,
  className,
  block,
}: Props) {
  const { lastSyncedAt, isChecking, refresh } = useClanFreshness(
    clanId,
    cachedVersion,
  );
  const [flash, setFlash] = useState<"fresh" | "updated" | null>(null);

  useEffect(() => {
    if (!flash) return;
    const h = setTimeout(() => setFlash(null), 3000);
    return () => clearTimeout(h);
  }, [flash]);

  const status = lastSyncedAt
    ? t`Cập nhật lúc ${formatTime(lastSyncedAt)}`
    : t`Chưa đồng bộ`;

  const flashedStatus =
    flash === "updated"
      ? t`Đã có dữ liệu mới`
      : flash === "fresh"
        ? t`Đã là mới nhất`
        : status;

  if (block) {
    return (
      <Button
        type="button"
        variant="outline"
        className={cn("w-full justify-start text-left", className)}
        onClick={async () => setFlash(await refresh())}
        disabled={isChecking}
      >
        <IconRefresh
          className={`mr-2 h-4 w-4 shrink-0 ${isChecking ? "animate-spin" : ""}`}
        />
        {isChecking ? t`Đang kiểm tra…` : t`Làm mới`}
        <span
          className="ml-auto pl-2 text-sm font-normal text-muted-foreground"
          aria-live="polite"
        >
          {flashedStatus}
        </span>
      </Button>
    );
  }

  if (compact) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        className={className}
        title={isChecking ? t`Đang kiểm tra…` : flashedStatus}
        aria-label={t`Làm mới`}
        onClick={async () => {
          const outcome = await refresh();
          setFlash(outcome);
        }}
        disabled={isChecking}
      >
        <IconRefresh
          className={`h-4 w-4 ${isChecking ? "animate-spin" : ""}`}
        />
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-muted-foreground" aria-live="polite">
        {flashedStatus}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={async () => {
          const outcome = await refresh();
          setFlash(outcome);
        }}
        disabled={isChecking}
      >
        <IconRefresh
          className={`h-4 w-4 mr-1.5 ${isChecking ? "animate-spin" : ""}`}
        />
        {isChecking ? t`Đang kiểm tra…` : t`Làm mới`}
      </Button>
    </div>
  );
}
