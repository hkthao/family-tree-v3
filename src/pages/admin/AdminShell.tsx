import { PAGE_GUIDE_FRAME, PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import { PageGuide } from "@/components/PageGuide";
import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { ErrorPage } from "@/components/ErrorPage";
import { AppHeader } from "@/components/AppHeader";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/hooks/useAuth";
import { usePageTitle } from "@/hooks/usePageTitle";
import { queryKeys } from "@/lib/queries/keys";
import { getMyProfile } from "@/lib/queries/profile";

import type { GuidePage } from "@/lib/pageGuide";

import "@/pages/admin/admin-screens.css";
/**
 * Khung chung cho MỌI màn quản trị.
 *
 * Có nó thì chín màn trông như một bộ: cùng chiều rộng, cùng vị trí tiêu
 * đề, cùng chỗ có nút quay lại. Trước đây tất cả nằm chung một trang có
 * dải tab, nên mỗi màn không có tiêu đề riêng và URL không nói được đang
 * ở đâu.
 *
 * Kiểm quyền đặt ở đây, một chỗ: từng màn tự kiểm là kiểu sớm muộn cũng
 * có màn mới quên kiểm.
 */
export function AdminShell({
  guide,
  guideTab,
  guideTabs,
  onConnectionHelp,
  title,
  description,
  icon,
  actions,
  children,
}: {
  guide: Extract<GuidePage, `admin-${string}`>;
  guideTab?: string;
  guideTabs?: readonly { id: string; label: string }[];
  onConnectionHelp?: () => void;
  title: string;
  description?: ReactNode;
  icon: ReactNode;
  /** Nút phụ ở tiêu đề trang (nút Thêm vẫn là `Fab`). */
  actions?: ReactNode;
  children: ReactNode;
}) {
  // `loading` là bắt buộc: lúc mới tải trang, phiên đăng nhập chưa khôi
  // phục xong nên `user` còn null — đá thẳng về /login là admin bấm
  // bookmark vào thẳng trang quản trị thì luôn bị văng ra.
  const { user, loading } = useAuth();
  const { data: profile, isLoading } = useQuery({
    queryKey: queryKeys.myProfile(user?.id ?? ""),
    queryFn: () => getMyProfile(user!.id),
    enabled: !!user?.id,
  });

  usePageTitle(title);

  if (loading || isLoading) {
    return (
      <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72">
        <AppHeader />
        <LoadingState />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!profile?.is_platform_admin) return <ErrorPage variant="forbidden" />;

  return (
    <div className={`admin-screen min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72 ${PAGE_GUIDE_SPACE}`}>
      <AppHeader pageGuide backTo="/admin" />
      <main className={`app-frame container max-w-[1200px] py-6 px-4 space-y-3 ${PAGE_GUIDE_FRAME}`}>
        <PageHeader
          icon={icon}
          title={title}
          description={description}
          helpLink={
            <PageGuide
              page={guide}
              tab={guideTab}
              tabs={guideTabs}
              onConnectionHelp={onConnectionHelp}
            />
          }
          actions={actions}
          actionsBelow="mobile"
        />
        <div className="admin-content min-w-0 space-y-3">{children}</div>
      </main>
    </div>
  );
}
