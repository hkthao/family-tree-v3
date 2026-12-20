import { t } from "@lingui/core/macro";

import { IconMap } from "@/components/icons";
import { setMiniMapOpen, useMiniMapOpen } from "@/components/tree/miniMapOpen";
import { cn } from "@/lib/utils";

/** Nút bật / tắt bản đồ thu nhỏ trong cụm nút góc dưới phải. */
export function MiniMapToggle({ className }: { className: string }) {
  const open = useMiniMapOpen();
  const label = open ? t`Ẩn bản đồ` : t`Hiện bản đồ`;
  return (
    <button
      type="button"
      className={cn(className, open && "border-primary text-primary")}
      onClick={() => setMiniMapOpen(!open)}
      aria-pressed={open}
      aria-label={label}
      title={label}
    >
      <IconMap className="h-4 w-4" />
    </button>
  );
}
