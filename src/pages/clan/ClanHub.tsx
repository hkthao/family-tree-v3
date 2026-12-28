import { lazy, Suspense, useState, type ComponentType } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { HubEmbedContext } from "@/components/hubEmbed";
import { LoadingState } from "@/components/LoadingState";
import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";
import { SideTabList, useSideTabsSlot } from "@/components/sideTabs";
import {
  TAB_BAR_IN_FRAME,
  TabFrame,
  UnderlineTabs,
} from "@/components/ui/underline-tabs";
import { useClanContext } from "@/hooks/useClanContext";
import { HOME_SIDE_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import {
  clanAccess,
  clanHubs,
  findHubByLegacyPath,
  HUB_PARAM,
  visibleHubTabs,
  type ClanHubKey,
} from "@/lib/clanHubs";
import { hubIcon } from "@/lib/navModel";
import type { ClanHubTab } from "@/lib/clanHubs";

import { t } from "@lingui/core/macro";

/**
 * Mục gộp của dòng họ (Lịch, Thiệp, Đóng góp, Ảnh & ký ức, Di sản & mộ phần, Quỹ & công đức, Dữ liệu, Cài đặt):
 * tiêu đề + hàng tab gạch chân, bên dưới nhúng NGUYÊN trang cũ của tab đang chọn. Định nghĩa mục/tab/quyền ở
 * lib/clanHubs.ts. Mỗi tab tải lười (chỉ tải trang đang mở). Tab chọn bằng `?muc=`; đổi tab bỏ các tham số lọc
 * của tab trước (bộ lọc thuộc về từng trang).
 */

const Audit = lazy(() => import("@/pages/clan/Audit"));

const TAB_PAGES: Record<string, ComponentType> = {
  "lich:su-kien": lazy(() => import("@/pages/clan/Events")),
  "lich:am-duong": lazy(() => import("@/pages/clan/GoodDays")),
  "lich:tien-ich": lazy(() => import("@/pages/clan/CalendarTools")),
  "thiep:danh-sach": lazy(() => import("@/pages/clan/TetCardList")),
  "dong-gop:cau-chuyen": lazy(() => import("@/pages/clan/Memories")),
  "dong-gop:de-xuat": lazy(() => import("@/pages/clan/Contributions")),
  "ky-uc:phong-ky-uc": lazy(() => import("@/pages/clan/MemoryRooms")),
  "ky-uc:anh-ghep": lazy(() => import("@/pages/clan/Mosaics")),
  "di-san:di-san": lazy(() => import("@/pages/clan/Heritage")),
  "di-san:mo-phan": lazy(() => import("@/pages/clan/RestingPlaces")),
  "di-san:co-so-an-tang": lazy(() => import("@/pages/clan/Cemeteries")),
  "quy:quy-ho": lazy(() => import("@/pages/clan/ClanFund")),
  "quy:bang-vang": lazy(() => import("@/pages/clan/HonorBook")),
  "du-lieu:can-bo-sung": lazy(() => import("@/pages/clan/Todo")),
  "du-lieu:thong-ke": lazy(() => import("@/pages/clan/DataCheck")),
  "du-lieu:nhap-xuat": lazy(() => import("@/pages/clan/DataTransfer")),
  "chia-se:lien-ket": lazy(() => import("@/pages/clan/ShareHub")),
  "chia-se:qr-ca-nhan": lazy(() => import("@/pages/clan/QrExport")),
  "ban-do:ban-do": lazy(() => import("@/pages/clan/MapStats")),
  "ban-do:dong-thoi-gian": lazy(() => import("@/pages/clan/TimelineList")),
  "cai-dat:chung": lazy(() => import("@/pages/clan/Settings")),
  "cai-dat:so-gia-pha": lazy(() => import("@/pages/clan/BookInfo")),
  "cai-dat:chi": lazy(() => import("@/pages/clan/Branches")),
};

function HubSegmentTabs({ tabs, activeId, onSelect, variant }: {
  tabs: ClanHubTab[];
  activeId: string;
  onSelect: (id: string) => void;
  variant: "heritage" | "fund";
}) {
  const heritage = variant === "heritage";
  const sideSlot = useSideTabsSlot();
  if (sideSlot) return <SideTabList slot={sideSlot} tabs={tabs} value={activeId} onChange={onSelect} ariaLabel={t`Chọn mục`} />;
  return (
    <div role="tablist" aria-label={t`Chọn mục`} className={heritage
      ? "grid grid-cols-3 gap-1 rounded-[22px] border bg-card p-1 shadow-sm"
      : "flex gap-0.5 rounded-full bg-muted p-1 shadow-sm"}>
      {tabs.map((tab) => (
        <button key={tab.id} type="button" role="tab" aria-selected={activeId === tab.id}
          onClick={() => onSelect(tab.id)}
          className={heritage
            ? `flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 py-1 text-center text-xs font-semibold leading-tight sm:text-sm ${activeId === tab.id ? "bg-soft text-primary shadow-sm" : "text-muted-foreground hover:bg-soft/60"}`
            : `flex min-h-11 flex-auto items-center justify-center gap-1.5 rounded-full px-2 text-sm font-medium whitespace-nowrap transition-colors ${activeId === tab.id ? "bg-card font-bold text-primary shadow-sm" : "text-foreground hover:bg-card/60"}`}>
          {tab.icon && <span className={heritage ? "[&>svg]:size-5" : "shrink-0 [&>svg]:size-[18px]"} aria-hidden="true">{tab.icon}</span>}
          <span className={heritage ? "whitespace-nowrap" : ""}>{tab.label}</span>
        </button>
      ))}
    </div>
  );
}

export default function ClanHub({ hub: key }: { hub: ClanHubKey }) {
  const { clan } = useClanContext();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const { hash } = useLocation();
  const routeParams = useParams();
  const [canRestore, setCanRestore] = useState(false);
  const wideSide = useMediaQuery(HOME_SIDE_QUERY);

  // Link cũ của tab "Thiệp khoe" (từng nằm trong Chia sẻ & Mã QR) → danh sách thiệp, lọc loại "Thiệp khoe".
  if (key === "chia-se" && sp.get(HUB_PARAM) === "thiep-khoe") {
    return <Navigate to={`/clans/${clan.id}/thiep?kind=khoe`} replace />;
  }

  const def = clanHubs().find((h) => h.key === key);
  if (!def) return <Navigate to={`/clans/${clan.id}`} replace />;

  const access = clanAccess(clan);
  const tabs = visibleHubTabs(def, access);
  // Không còn tab nào xem được (không đủ quyền / tính năng đã tắt): về Tổng quan như FeatureGuard cũ.
  if (tabs.length === 0) return <Navigate to={`/clans/${clan.id}`} replace />;

  // Link cũ `settings#xuat-du-lieu` → mục Dữ liệu, tab Nhập / xuất.
  if (key === "cai-dat" && hash === "#xuat-du-lieu") {
    return <Navigate to={`/clans/${clan.id}/du-lieu?muc=nhap-xuat`} replace />;
  }
  // Gộp trùng nay là ngăn kéo của Danh bạ.
  if (key === "du-lieu" && sp.get(HUB_PARAM) === "gop-trung") {
    return (
      <Navigate to={`/clans/${clan.id}/people?panel=merge-persons`} replace />
    );
  }
  // Hai tab nhập cũ đã gộp.
  const muc = sp.get(HUB_PARAM);
  const deepDetailTab = routeParams.itemId ? "di-san" : routeParams.graveId ? "mo-phan" : null;
  const want =
    muc === "nhap-excel" || muc === "nhap-gedcom" ? "nhap-xuat" : (muc ?? deepDetailTab);
  const active = tabs.find((x) => x.id === want) ?? tabs[0];
  const Page = TAB_PAGES[`${key}:${active.id}`];

  const helpLink = (
    <PageGuide
      page={key}
      tab={active.id}
      tabs={tabs}
      options={{
        canEdit: access.canEditData,
        isMember: access.isMember,
        isAdmin: access.isAdmin,
        showCultureHandbook: key === "di-san" && active.id === "di-san" && sp.get("tab") === "sotay",
        canExport: access.isAdmin,
        canRestore: access.canEditData && canRestore,
      }}
    />
  );

  // Mục một trang: như Danh bạ — tiêu đề rồi nội dung, không khung tab.
  if (def.bare) {
    return (
      <div className="space-y-3">
        {key !== "thiep" && <PageHeader
          icon={hubIcon(key, "h-7 w-7")}
          title={def.label}
          description={def.hint}
          helpLink={helpLink}
        />}
        <HubEmbedContext.Provider value>
          <Suspense fallback={<LoadingState />}>
            <Page key={active.id} />
          </Suspense>
        </HubEmbedContext.Provider>
      </div>
    );
  }

  const tabBar =
    tabs.length > 1 ? (
      key === "di-san" || key === "quy" || key === "ky-uc" || key === "dong-gop" ? (
        <HubSegmentTabs tabs={tabs} activeId={active.id} variant={key === "di-san" ? "heritage" : "fund"}
          onSelect={(id) => navigate(`/clans/${clan.id}/${def.path}?${HUB_PARAM}=${id}`)} />
      ) : (
        <UnderlineTabs
          ariaLabel={t`Chọn mục`}
          className={TAB_BAR_IN_FRAME}
          tabs={tabs}
          value={active.id}
          onChange={(id) =>
            navigate(`/clans/${clan.id}/${def.path}?${HUB_PARAM}=${id}`)
          }
        />
      )
    ) : undefined;

  return (
    <div className="space-y-3">
      {key !== "lich" && key !== "di-san" && key !== "quy" && key !== "ky-uc" && key !== "dong-gop" && (
        <PageHeader
          icon={hubIcon(key, "h-7 w-7")}
          title={def.label}
          description={def.hint}
          helpLink={helpLink}
        />
      )}
      {/* Mục không có đầu trang: màn rộng vẫn dựng cột phụ để tab và hướng dẫn nằm ở đó. */}
      {wideSide && (key === "lich" || key === "di-san" || key === "quy" || key === "ky-uc" || key === "dong-gop") && helpLink}
      <TabFrame bar={tabBar}>
        <HubEmbedContext.Provider value>
          <Suspense fallback={<LoadingState />}>
            {key === "du-lieu" && active.id === "nhat-ky" ? (
              <Audit onRestoreAvailabilityChange={setCanRestore} />
            ) : (
              <Page key={active.id} />
            )}
          </Suspense>
        </HubEmbedContext.Provider>
      </TabFrame>
    </div>
  );
}

/**
 * Địa chỉ con cũ đã gộp (vd `xem-ngay`, `qr`…) → `<mục>?muc=<tab>`, giữ các tham số và `#hash` sẵn có để link đã
 * chia sẻ / trong email / push không hỏng.
 */
export function LegacyHubRedirect({ legacyPath }: { legacyPath: string }) {
  const { clanId } = useParams();
  const { search, hash } = useLocation();
  const hit = findHubByLegacyPath(legacyPath);
  if (!clanId || !hit) return <Navigate to="/clans" replace />;
  const params = new URLSearchParams(search);
  params.set(HUB_PARAM, hit.tab.id);
  return (
    <Navigate
      to={`/clans/${clanId}/${hit.hub.path}?${params.toString()}${hash}`}
      replace
    />
  );
}
