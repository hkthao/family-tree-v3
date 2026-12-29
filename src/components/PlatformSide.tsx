import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

import { ClanSideContext } from "@/components/clanSideContext";
import { PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import { useAuth } from "@/hooks/useAuth";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { ClanContextProvider } from "@/hooks/useClanContext";
import { lastClan } from "@/lib/lastClan";
import { getClanDetail } from "@/lib/queries/clan-detail";
import { queryKeys } from "@/lib/queries/keys";

const HomeSide = lazy(() => import("@/pages/clan/Dashboard"));

/** Trang trong dòng họ đã có cột của nó (ClanLayout); trang đăng nhập và trang xem công khai không có cột. */
const NO_SIDE = /^\/(clans\/(?!new)|share|xem|khoe|join|login|signup|forgot-password|reset-password|ket-noi|inlaws)/;

/**
 * Cột "Dành cho bạn" cho các trang chung (Trợ giúp, Sổ tay, Tài khoản…), lấy theo dòng họ mở gần nhất. Tab và nút
 * hướng dẫn của trang nằm trong cột này như ở trang dòng họ.
 */
export function PlatformSide({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  // Cột chỉ có trên máy tính: điện thoại khỏi tải.
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const clanId = desktop && userId && !NO_SIDE.test(pathname) ? lastClan(userId) : null;
  const { data: clan } = useQuery({
    queryKey: queryKeys.clan(clanId ?? "", userId),
    queryFn: () => getClanDetail(clanId!, userId),
    enabled: !!clanId,
  });
  const active = !!clanId && !!clan;

  // Cây thẻ giữ nguyên khi bật / tắt cột, để trang không bị dựng lại.
  return (
    <ClanSideContext.Provider value={active}>
      <div
        data-platform-side={active || undefined}
        className={active ? PAGE_GUIDE_SPACE : undefined}
      >
        {children}
        {/* Cột nằm TRONG khung này để khung đo được cột đang mở / thu gọn mà chừa chỗ. */}
        {active && (
          <Suspense fallback={null}>
            <ClanContextProvider value={{ clan }}>
              <HomeSide sideOnly />
            </ClanContextProvider>
          </Suspense>
        )}
      </div>
    </ClanSideContext.Provider>
  );
}
