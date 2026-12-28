import { PAGE_GUIDE_FRAME, PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import { PageGuide } from "@/components/PageGuide";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { ErrorPage } from "@/components/ErrorPage";
import { AppHeader } from "@/components/AppHeader";
import { IconShield } from "@/components/icons";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/hooks/useAuth";
import { usePageTitle } from "@/hooks/usePageTitle";
import {
  ADMIN_AREA_LABEL,
  adminPath,
  pathForLegacyTab,
  screensByArea,
  type AdminArea,
} from "@/lib/adminScreens";
import { queryKeys } from "@/lib/queries/keys";
import { getMyProfile } from "@/lib/queries/profile";

import { t } from "@lingui/core/macro";
import "@/pages/admin/admin-screens.css";
/**
 * Trang chủ khu quản trị — LƯỚI các màn, kiểu màn hình chính điện thoại.
 *
 * Vì sao lưới chứ không phải dải tab: chín màn xếp thành tab thì trên
 * điện thoại phải cuộn ngang mới thấy hết, và cái đang bị che thì coi
 * như không tồn tại. Lưới cho thấy TẤT CẢ trong một màn, mỗi ô một icon
 * to dễ nhắm, và mở ra là một trang riêng có URL riêng.
 *
 * Vẫn giữ hai nhóm "Báo cáo" / "Cài đặt" vì hai nhóm khác hẳn nhịp dùng:
 * một bên mở ra xem, một bên đụng nhầm là hỏng thật.
 */
export default function AdminHub() {
  // `loading` là bắt buộc: lúc mới tải trang, phiên đăng nhập chưa khôi
  // phục xong nên `user` còn null — đá thẳng về /login là admin bấm
  // bookmark vào thẳng trang quản trị thì luôn bị văng ra.
  const { user, loading } = useAuth();
  // Link cũ `/admin?tab=users` → trang mới. Đặt ở đây vì đường dẫn của
  // chúng trùng đúng trang lưới này.
  const [params] = useSearchParams();
  const legacy = pathForLegacyTab(params.get("tab"));
  const { data: profile, isLoading } = useQuery({
    queryKey: queryKeys.myProfile(user?.id ?? ""),
    queryFn: () => getMyProfile(user!.id),
    enabled: !!user?.id,
  });

  usePageTitle(t`Quản trị nền tảng`);

  if (legacy) return <Navigate to={legacy} replace />;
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
    <div className={`min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72 ${PAGE_GUIDE_SPACE}`}>
      <AppHeader pageGuide />
        <main className={`app-frame container max-w-[1200px] py-6 px-4 space-y-5 ${PAGE_GUIDE_FRAME} admin-hub`}>
        <PageHeader
          icon={<IconShield className="h-7 w-7" />}
          title={t`Quản trị nền tảng`}
          helpLink={<PageGuide page="admin-home" />}
          description={t`Chọn một mục để mở. Mỗi mục là một trang riêng.`}
        />
        {(["report", "settings"] as AdminArea[]).map((area) => (
          <section key={area} className="space-y-3">
            <h2 className="px-3 text-sm font-semibold text-muted-foreground">{ADMIN_AREA_LABEL[area]}</h2>
            <ul className="admin-hub-list overflow-hidden rounded-2xl border bg-card">
              {screensByArea(area).map((s) => (
                <li key={s.slug}>
                  <Link
                    to={adminPath(s.slug)}
                    className="admin-hub-row flex min-h-[68px] items-center gap-3 px-3 py-2 transition-colors hover:bg-soft"
                  >
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      {s.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium leading-tight">{s.label}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{s.description}</span>
                    </span>
                    <span aria-hidden="true" className="shrink-0 text-2xl leading-none text-muted-foreground">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}
