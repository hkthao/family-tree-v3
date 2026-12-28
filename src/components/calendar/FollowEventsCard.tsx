import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";

import { CardDescription } from "@/components/ui/card";
import { FoldCard } from "@/components/FoldCard";
import { IconBell } from "@/components/icons";
import { SubscriptionSettings } from "@/components/SubscriptionSettings";

/** Đăng ký nhận email nhắc sự kiện của riêng mình, ở tab Lịch. */
export function FollowEventsCard({ clanId }: { clanId: string }) {
  return (
    <FoldCard title={t`Theo dõi sự kiện`} icon={<IconBell className="h-5 w-5" />} bodyClassName="">
      <CardDescription className="px-4 pt-3">
        <Trans>Nhận thông báo qua email khi có sinh nhật, ngày giỗ hoặc sự kiện sắp đến. Chỉ áp dụng cho riêng bạn.</Trans>
      </CardDescription>
      <div className="pt-3"><SubscriptionSettings clanId={clanId} /></div>
    </FoldCard>
  );
}
