import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";

import { CardDescription, CardTitle } from "@/components/ui/card";
import { IconBell } from "@/components/icons";
import { SubscriptionSettings } from "@/components/SubscriptionSettings";

/** Đăng ký nhận email nhắc sự kiện của riêng mình, ở tab Lịch. */
export function FollowEventsCard({ clanId }: { clanId: string }) {
  return (
        <details open className="group overflow-hidden rounded-2xl border bg-card shadow-sm">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
            <CardTitle className="flex items-center gap-2 text-base">
              <IconBell className="h-5 w-5" />
              {t`Theo dõi sự kiện`}
            </CardTitle>
            <span aria-hidden="true" className="text-xl text-muted-foreground transition-transform group-open:rotate-180">⌄</span>
          </summary>
          <div className="border-t px-4 py-3">
            <CardDescription>
              <Trans>
                <Trans>
                  <Trans>
                    Nhận thông báo qua email khi có sinh nhật, ngày giỗ hoặc sự
                    kiện sắp đến. Chỉ áp dụng cho riêng bạn.
                  </Trans>
                </Trans>
              </Trans>
            </CardDescription>
            <div className="mt-3"><SubscriptionSettings clanId={clanId} /></div>
          </div>
        </details>
  );
}
