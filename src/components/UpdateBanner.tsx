import { useEffect, useState } from "react";
import { IconRefresh, IconX } from "@/components/icons";

import { PopupActions, PopupFrame } from "@/components/PopupFrame";
import { Button } from "@/components/ui/button";
import { applyPendingUpdate, subscribeUpdateAvailable } from "@/lib/pwa";

import { t } from "@lingui/core/macro";
/**
 * Sticky bottom-of-screen banner that shows when the service worker
 * has fetched a new build in the background. Clicking "Cập nhật"
 * activates the new SW and reloads the page; the dismiss button
 * lets the user finish what they were doing and pick up the new
 * version on next refresh.
 */
export function UpdateBanner() {
  const [available, setAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => subscribeUpdateAvailable(setAvailable), []);

  if (!available || dismissed) return null;

  return (
    <PopupFrame className="fixed inset-x-[var(--gutter)] bottom-[calc(92px+env(safe-area-inset-bottom))] z-30 rounded-[20px] bg-card p-3.5 shadow-[0_8px_24px_rgba(0,0,0,.22)] lg:inset-x-auto lg:bottom-4 lg:left-1/2 lg:w-[420px] lg:-translate-x-1/2">
      <p role="status" className="text-[16px] leading-[1.45]">
        {t`Đã có phiên bản mới. Cập nhật để dùng tính năng mới nhất.`}
      </p>
      <PopupActions className="mt-3">
        <Button type="button" variant="outline" onClick={() => setDismissed(true)}>
          <IconX className="size-5" />
          {t`Để sau`}
        </Button>
        <Button type="button" onClick={() => applyPendingUpdate()}>
          <IconRefresh className="size-5" />
          {t`Cập nhật`}
        </Button>
      </PopupActions>
    </PopupFrame>
  );
}
