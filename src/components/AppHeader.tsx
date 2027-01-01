import { HDR_BTN, HDR_FRAME, HDR_GROUP } from "@/components/headerStyles";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { HeaderActions } from "@/components/HeaderActions";
import { IconMenu } from "@/components/icons";
import { AppDrawer } from "@/components/AppDrawer";
import { GlobalTabBar } from "@/components/GlobalTabBar";
import { PAGE_GUIDE_FRAME } from "@/components/pageGuideLayout";
import { AppLogo } from "@/components/AppLogo";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { useSidebarHidden } from "@/lib/sidebarHidden";

import { t } from "@lingui/core/macro";
export function AppHeader({
  pageGuide = false,
  title,
  backTo,
}: {
  pageGuide?: boolean;
  /** Tiêu đề trang nằm ngay trên thanh (trang không vẽ tiêu đề riêng). */
  title?: string;
  /** Trang cha: nút Back về đây khi phiên chưa có trang nào để lùi (mở thẳng bằng link). */
  backTo?: string;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [sidebarHidden, toggleSidebar] = useSidebarHidden();
  const navigate = useNavigate();
  useLocation(); // vẽ lại khi đổi trang để nút Back cập nhật
  // Nút Back hữu ích khi chạy dạng PWA (không có nút back của trình duyệt).
  // Ở trang đầu tiên của phiên thì khoá, để không "lùi" ra khỏi app.
  const canGoBack = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;

  return (
    <>
      <header className="sticky top-0 z-30 bg-background">
        <div className={`${HDR_FRAME} max-w-4xl ${pageGuide ? PAGE_GUIDE_FRAME : ""}`}>
          <div className={`${HDR_GROUP}`}>
            {/* Điện thoại: mở ngăn kéo. Máy tính: ẩn / hiện menu trái. */}
            <button
              type="button"
              onClick={(event) => {
                if (isDesktop) {
                  toggleSidebar();
                } else {
                  event.currentTarget.focus({ preventScroll: true });
                  setDrawerOpen(true);
                }
              }}
              aria-label={
                isDesktop
                  ? sidebarHidden
                    ? t`Hiện menu`
                    : t`Ẩn menu`
                  : t`Mở menu`
              }
              aria-expanded={isDesktop ? !sidebarHidden : drawerOpen}
              title={
                isDesktop
                  ? sidebarHidden
                    ? t`Hiện menu`
                    : t`Ẩn menu`
                  : undefined
              }
              className={`${HDR_BTN} inline-flex ${backTo ? "" : "max-lg:w-11"}`}
            >
              <IconMenu className="size-[22px]" />
            </button>
            <button
              type="button"
              onClick={() => (canGoBack || !backTo ? navigate(-1) : navigate(backTo, { replace: true }))}
              disabled={!canGoBack && !backTo}
              aria-label={t`Quay lại`}
              title={t`Quay lại`}
              className={`${HDR_BTN} disabled:opacity-40 ${backTo ? "inline-flex" : "hidden lg:inline-flex"}`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="m12 19-7-7 7-7" />
                <path d="M19 12H5" />
              </svg>
            </button>
          </div>
          {title ? (
            <h1 className="clan-name mr-auto inline-flex min-w-0 items-center gap-2 pl-1 text-[17px] font-bold sm:text-[19px] lg:sr-only">
              <AppLogo size={32} className="hidden rounded sm:block" />
              <span className="on-bg min-w-0 truncate">{title}</span>
            </h1>
          ) : (
            <Link
              to="/clans"
              className={`clan-name mr-auto min-w-0 truncate whitespace-nowrap text-[17px] font-bold max-[389px]:text-[15px] text-primary inline-flex items-center gap-2 sm:text-[19px] ${sidebarHidden ? "" : "lg:hidden"}`}
            >
              {/* Điện thoại: chỉ chữ, nhường chỗ cho các nút. */}
              <AppLogo size={32} className="hidden rounded sm:block" />
              <span className="on-bg min-w-0 truncate">{t`Dòng Họ Việt`}</span>
            </Link>
          )}
          <div className="hidden lg:block flex-1" aria-hidden="true" />
          <HeaderActions />
        </div>
      </header>
      <AppDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <GlobalTabBar />
    </>
  );
}
