import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";

import { IconShare2 } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";

import { communityShareUrl } from "./shareLink";

/** Mở bảng chia sẻ của máy (Zalo, Messenger…); máy không có thì chép link chỉ xem. */
export function ShareLinkButton({
  personId,
  name,
  compact = false,
  wide = false,
}: {
  personId?: string | null;
  name?: string;
  /** Màn hẹp chỉ hiện biểu tượng (thanh công cụ cây còn phải chừa chỗ cho ô chọn người). */
  compact?: boolean;
  /** Nút rộng hết ngăn kéo Tuỳ chọn. */
  wide?: boolean;
}) {
  const toast = useToast();

  async function share() {
    const url = communityShareUrl(personId);
    const title = name ? t`${name} trong Đại gia phả` : t`Đại gia phả`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t`Đã chép link chỉ xem.`);
    } catch {
      toast.error(t`Không chép được link. Thử lại sau.`);
    }
  }

  return (
    <Button
      size={wide ? "default" : "sm"}
      variant="outline"
      className={
        wide
          ? "h-11 w-full"
          : compact
            ? "shrink-0 px-3 text-sm"
            : "shrink-0 px-3"
      }
      onClick={share}
      aria-label={t`Chia sẻ`}
    >
      <IconShare2
        className={compact ? "h-4 w-4 sm:mr-1.5" : "mr-1.5 h-4 w-4"}
      />
      <span className={compact ? "hidden sm:inline" : undefined}>
        <Trans>Chia sẻ</Trans>
      </span>
    </Button>
  );
}
