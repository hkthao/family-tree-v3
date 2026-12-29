import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";

import { EmptyState } from "@/components/EmptyState";
import { IconTree } from "@/components/icons";
import { useAuth } from "@/hooks/useAuth";
import { DAI_GIA_PHA_OPEN } from "@/lib/daiGiaPhaAccess";
import { queryKeys } from "@/lib/queries/keys";
import { getMyProfile } from "@/lib/queries/profile";
import "./dai-gia-pha-gate.css";

/**
 * Cổng của trang Đại gia phả: chưa mở cho mọi người thì chỉ admin hệ thống vào được; người khác thấy "sắp mở".
 * Bọc ở App.tsx (không nằm trong thư mục tính năng, vì thư mục đó không được dùng truy vấn của dòng họ).
 */
export function DaiGiaPhaGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const profile = useQuery({
    queryKey: queryKeys.myProfile(user?.id ?? ""),
    queryFn: () => getMyProfile(user!.id),
    enabled: !!user && !DAI_GIA_PHA_OPEN,
  });

  if (DAI_GIA_PHA_OPEN) return <>{children}</>;
  if (loading || (user && profile.isLoading)) {
    return <p className="text-muted-foreground"><Trans>Đang tải…</Trans></p>;
  }
  if (profile.data?.is_platform_admin) return <>{children}</>;
  return (
    <div className="dgp-not-open">
      <EmptyState
        icon={<IconTree className="h-9 w-9" />}
        title={t`Đại gia phả sắp mở`}
        description={t`Cây gia phả chung của người Việt, bắt đầu từ Lạc Long Quân – Âu Cơ, đang được dựng phần cơ bản. Khi xong, ai cũng xem được và cùng thêm nhánh của mình.`}
      />
    </div>
  );
}
