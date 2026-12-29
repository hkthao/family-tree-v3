import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { BottomTabBar } from "@/components/BottomTabBar";
import { useAuth } from "@/hooks/useAuth";
import { clanTabs } from "@/lib/clanTabs";
import { lastClan } from "@/lib/lastClan";
import { getClanDetail } from "@/lib/queries/clan-detail";
import { queryKeys } from "@/lib/queries/keys";

/** Trang trong dòng họ đã có thanh riêng; danh sách / tạo dòng họ và link mời không có thanh tab (theo bản vẽ). */
const NO_BAR = /^\/(clans|inlaws)(\/|$)/;

/** Thanh tab dưới ở trang chung đã đăng nhập: các tab của dòng họ mở gần nhất, sáng "Tính năng". */
export function GlobalTabBar() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const clanId = userId && !NO_BAR.test(pathname) ? lastClan(userId) : null;
  const { data: clan } = useQuery({
    queryKey: queryKeys.clan(clanId ?? "", userId),
    queryFn: () => getClanDetail(clanId!, userId),
    enabled: !!clanId,
  });
  const show = !!clanId && !!clan;

  // Chừa chỗ ở đáy trang cho thanh nổi (xem index.css).
  useEffect(() => {
    if (!show) return;
    document.documentElement.classList.add("has-global-tabbar");
    return () => document.documentElement.classList.remove("has-global-tabbar");
  }, [show]);

  if (!show) return null;
  const tabs = clanTabs(clan).map((tab) =>
    tab.to.endsWith("/menu") ? { ...tab, activePaths: [pathname] } : tab,
  );
  return <BottomTabBar tabs={tabs} />;
}
