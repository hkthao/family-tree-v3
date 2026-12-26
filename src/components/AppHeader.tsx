import { HDR_BTN, HDR_GROUP } from "@/components/headerStyles";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { HeaderActions } from "@/components/HeaderActions";
import { IconMenu } from "@/components/icons";
import { AppDrawer } from "@/components/AppDrawer";
import { PAGE_GUIDE_FRAME } from "@/components/pageGuideLayout";
import { AppLogo } from "@/components/AppLogo";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { useSidebarHidden } from "@/lib/sidebarHidden";

import { t } from "@lingui/core/macro";
export function AppHeader({
  pageGuide = false,
  title,
}: {
  pageGuide?: boolean;
  /** Tiêu đề trang nằm ngay trên thanh (trang không vẽ tiêu đề riêng). */
  title?: string;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [sidebarHidden, toggleSidebar] = useSidebarHidden();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Nút Back hữu ích khi chạy dạng PWA (không có nút back của trình duyệt).
  // Ẩn ở trang gốc để không "lùi" ra khỏi app.
  const isHome = pathname === "/" || pathname === "/clans";

  return (
    <>
      <header className="sticky top-0 z-30 bg-background">
        <div className={`container max-w-4xl flex items-center justify-between gap-1.5 px-2 sm:gap-2.5 sm:px-4 h-[64px] ${pageGuide ? PAGE_GUIDE_FRAME : ""}`}>
          <div className={`${HDR_GROUP} xl:absolute xl:left-3 xl:top-2.5`}>
            {!isHome && (
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label={t`Quay lại`}
                title={t`Quay lại`}
                className={`${HDR_BTN} hidden lg:inline-flex`}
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
            )}
            {/* Điện thoại: mở ngăn kéo. Máy tính: ẩn / hiện menu trái. */}
            <button
              type="button"
              onClick={() =>
                isDesktop ? toggleSidebar() : setDrawerOpen(true)
              }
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
              className={`${HDR_BTN} inline-flex lg:-order-1`}
            >
              <IconMenu className="size-[22px]" />
            </button>
          </div>
          {title ? (
            <h1 className="clan-name mr-auto inline-flex min-w-0 items-center gap-2 pl-1 text-[17px] font-bold sm:text-[19px]">
              <AppLogo size={32} className="hidden rounded sm:block" />
              <span className="min-w-0 truncate">{title}</span>
            </h1>
          ) : (
            <Link
              to="/clans"
              className={`clan-name mr-auto min-w-0 truncate whitespace-nowrap text-[17px] font-bold max-[389px]:text-[15px] text-primary inline-flex items-center gap-2 sm:text-[19px] ${sidebarHidden ? "" : "lg:hidden"}`}
            >
              {/* Điện thoại: chỉ chữ, nhường chỗ cho các nút. */}
              <AppLogo size={32} className="hidden rounded sm:block" />
              <span className="min-w-0 truncate">{t`Dòng Họ Việt`}</span>
            </Link>
          )}
          <div className="hidden lg:block flex-1" aria-hidden="true" />
          <HeaderActions />
        </div>
      </header>
      <AppDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
