import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useEffect } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";

import { IconLogIn } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import { track } from "@/lib/analytics";
import { setClanThemeChoice } from "@/lib/themes/runtime";
import { fetchPublicClanView, fetchShareView } from "@/lib/queries/share-view";
import {
  isPageVisible,
  isSiteScope,
  SITE_PAGE_PATH,
  type SitePageKey,
} from "@/lib/siteSections";

import { ClanSiteLayout } from "./ClanSiteLayout";
import { SiteProvider, type SiteCtx } from "./siteContext";

const SiteHome = lazy(() => import("./SiteHome"));
const SiteBoard = lazy(() => import("./SiteBoard"));
const SitePost = lazy(() => import("./SitePost"));
const SitePerson = lazy(() => import("./SitePerson"));
const SiteTree = lazy(() => import("./SiteTree"));
const SiteEvents = lazy(() => import("./SiteEvents"));
const SiteOccasions = lazy(() => import("./SiteOccasions"));
const SiteTimeline = lazy(() => import("./SiteTimeline"));
const SiteHeritage = lazy(() => import("./SiteHeritage"));
const SiteHeritageItem = lazy(() => import("./SiteHeritageItem"));
const SiteEventItem = lazy(() => import("./SiteEventItem"));
const SiteGraveItem = lazy(() => import("./SiteGraveItem"));
const SiteGraves = lazy(() => import("./SiteGraves"));
const SiteHonor = lazy(() => import("./SiteHonor"));
const SiteContribute = lazy(() => import("./SiteContribute"));

/**
 * Cửa vào `/share/:token/*` và `/xem/clans/:clanId/*`: MỘT giao diện duy nhất (khung trang dòng họ: menu trên + footer) cho mọi
 * link chia sẻ — xem cây, mời góp, QR người / mộ / di sản. Không còn màn Share cũ và không còn cờ `?site=`.
 */
export default function ClanSiteRoot() {
  const { token, clanId } = useParams<{ token?: string; clanId?: string }>();
  const { search } = useLocation();

  // Cùng khoá truy vấn với màn Share → không gọi hai lần.
  const { data, isLoading, error } = useQuery({
    queryKey: ["share-view", token ?? `clan:${clanId}`],
    queryFn: () =>
      token ? fetchShareView(token) : fetchPublicClanView(clanId!),
    enabled: !!token || !!clanId,
    retry: false,
  });

  // Đo lượt xem như màn Share cũ (phễu tăng trưởng): trang công khai vs link chia sẻ.
  const scope = data?.scope;
  useEffect(() => {
    if (!scope) return;
    if (!token) track("public_clan_viewed");
    else track("share_viewed", { scope });
  }, [scope, token]);

  // Trang chia sẻ theo chủ đề của dòng họ (cùng hàm giải với app); khách vẫn tự chọn sáng/tối.
  // Máy chủ chưa cập nhật (edge function cũ chỉ trả season_theme) thì quy đổi từ giá trị cũ để KHÔNG mất giao diện Tết.
  const legacy = data?.season_theme;
  const themeMode =
    data?.theme_mode ??
    (legacy === "off"
      ? "off"
      : legacy === "tet"
        ? "fixed"
        : legacy
          ? "auto"
          : undefined);
  const themeId = data?.theme_id;
  useEffect(() => {
    if (!themeMode) return;
    setClanThemeChoice({ mode: themeMode, themeId });
    return () => setClanThemeChoice(null);
  }, [themeMode, themeId]);

  if (isLoading)
    return (
      <p className="p-8 text-center text-muted-foreground">{t`Đang tải…`}</p>
    );
  if (error || !data || !isSiteScope(data.scope)) {
    return (
      <div className="mx-auto w-full max-w-md space-y-3 p-6">
        <Alert variant="destructive">
          <AlertDescription>
            {error
              ? (error as Error).message
              : t`Liên kết này không hợp lệ hoặc đã hết hạn.`}
          </AlertDescription>
        </Alert>
        {!token && clanId && (
          <Button asChild className="w-full">
            <Link to={`/login?next=${encodeURIComponent(`/clans/${clanId}`)}`}>
              <IconLogIn className="mr-1.5 h-4 w-4" />
              {t`Đăng nhập để xem dòng họ này`}
            </Link>
          </Button>
        )}
      </div>
    );
  }

  const sections = data.site_sections ?? [];
  const canContribute = !!token && !!data.community?.can_contribute;
  const ctx: SiteCtx = {
    base: token ? `/share/${token}` : `/xem/clans/${clanId}`,
    access: token ? { token } : { clanId },
    data,
    sections,
    canContribute,
  };
  const guard = (page: SitePageKey, el: JSX.Element) =>
    isPageVisible(page, sections, { canContribute }) ? (
      el
    ) : (
      <Navigate to={ctx.base} replace />
    );

  return (
    <SiteProvider value={ctx}>
      <ClanSiteLayout>
        <Suspense
          fallback={<p className="p-8 text-center text-muted-foreground">…</p>}
        >
          <Routes>
            <Route
              index
              element={
                <InviteRedirect
                  base={ctx.base}
                  search={search}
                  home={<SiteHome />}
                />
              }
            />
            <Route
              path={SITE_PAGE_PATH.board}
              element={guard("board", <SiteBoard />)}
            />
            <Route
              path={`${SITE_PAGE_PATH.board}/:postId`}
              element={guard("board", <SitePost />)}
            />
            <Route
              path={`${SITE_PAGE_PATH.events}/:ref`}
              element={guard("events", <SiteEventItem />)}
            />
            <Route
              path={SITE_PAGE_PATH.events}
              element={guard("events", <SiteEvents />)}
            />
            <Route
              path={SITE_PAGE_PATH.timeline}
              element={guard("timeline", <SiteTimeline />)}
            />
            <Route
              path={SITE_PAGE_PATH.occasions}
              element={guard("occasions", <SiteOccasions />)}
            />
            <Route
              path={SITE_PAGE_PATH.heritage}
              element={guard("heritage", <SiteHeritage />)}
            />
            <Route
              path={`${SITE_PAGE_PATH.heritage}/:itemId`}
              element={guard("heritage", <SiteHeritageItem />)}
            />
            <Route
              path={SITE_PAGE_PATH.graves}
              element={guard("graves", <SiteGraves />)}
            />
            {/* Chi tiết một nơi an nghỉ; QR tại mộ cũng trỏ về đây: /mo-phan/<id>. */}
            <Route
              path={`${SITE_PAGE_PATH.graves}/:restingPlaceId`}
              element={guard("graves", <SiteGraveItem />)}
            />
            <Route
              path={SITE_PAGE_PATH.honor}
              element={guard("honor", <SiteHonor />)}
            />
            <Route
              path={SITE_PAGE_PATH.tree}
              element={guard("tree", <SiteTree />)}
            />
            <Route
              path={`${SITE_PAGE_PATH.person}/:personId`}
              element={<SitePerson />}
            />
            <Route
              path={SITE_PAGE_PATH.contribute}
              element={guard("contribute", <SiteContribute />)}
            />
            <Route path="*" element={<Navigate to={ctx.base} replace />} />
          </Routes>
        </Suspense>
      </ClanSiteLayout>
    </SiteProvider>
  );
}

/**
 * Link mời góp cũ (`/share/:token?tab=gop|hoi&p=…&q=…`) mở thẳng khu Cùng góp; mọi thứ khác là trang chủ.
 */
function InviteRedirect({
  base,
  search,
  home,
}: {
  base: string;
  search: string;
  home: JSX.Element;
}) {
  const sp = new URLSearchParams(search);
  const tab = sp.get("tab");
  if (tab === "gop" || tab === "hoi" || sp.get("q")) {
    const next = new URLSearchParams(search);
    next.delete("site");
    const qs = next.toString();
    return (
      <Navigate
        to={`${base}/${SITE_PAGE_PATH.contribute}${qs ? `?${qs}` : ""}`}
        replace
      />
    );
  }
  return home;
}
