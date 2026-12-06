import { lazy, Suspense, type ComponentType } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { HubEmbedContext } from "@/components/hubEmbed";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import {
  TAB_BAR_IN_FRAME,
  TabFrame,
  UnderlineTabs,
} from "@/components/ui/underline-tabs";
import { useClanContext } from "@/hooks/useClanContext";
import {
  clanAccess,
  clanHubs,
  findHubByLegacyPath,
  HUB_PARAM,
  visibleHubTabs,
  type ClanHubKey,
} from "@/lib/clanHubs";
import { hubIcon } from "@/lib/navModel";

import { t } from "@lingui/core/macro";

/**
 * Mục gộp của dòng họ (Lịch, Đóng góp, Ảnh & ký ức, Di sản & mộ phần, Quỹ & công đức, Dữ liệu, Cài đặt):
 * tiêu đề + hàng tab gạch chân, bên dưới nhúng NGUYÊN trang cũ của tab đang chọn. Định nghĩa mục/tab/quyền ở
 * lib/clanHubs.ts. Mỗi tab tải lười (chỉ tải trang đang mở). Tab chọn bằng `?muc=`; đổi tab bỏ các tham số lọc
 * của tab trước (bộ lọc thuộc về từng trang).
 */

const TAB_PAGES: Record<string, ComponentType> = {
  "lich:su-kien": lazy(() => import("@/pages/clan/Events")),
  "lich:am-duong": lazy(() => import("@/pages/clan/GoodDays")),
  "dip-le:tong-quan": lazy(() => import("@/pages/clan/TetOverview")),
  "dip-le:da-gui": lazy(() => import("@/pages/clan/TetSentCards")),
  "dip-le:lich": lazy(() => import("@/pages/clan/OccasionCalendar")),
  "dip-le:gui-thiep": lazy(() => import("@/pages/clan/TetSendCard")),
  "dong-gop:cau-chuyen": lazy(() => import("@/pages/clan/Memories")),
  "dong-gop:de-xuat": lazy(() => import("@/pages/clan/Contributions")),
  "ky-uc:phong-ky-uc": lazy(() => import("@/pages/clan/MemoryRooms")),
  "ky-uc:anh-ghep": lazy(() => import("@/pages/clan/Mosaics")),
  "di-san:di-san": lazy(() => import("@/pages/clan/Heritage")),
  "di-san:mo-phan": lazy(() => import("@/pages/clan/RestingPlaces")),
  "quy:quy-ho": lazy(() => import("@/pages/clan/ClanFund")),
  "quy:bang-vang": lazy(() => import("@/pages/clan/HonorBook")),
  "du-lieu:can-bo-sung": lazy(() => import("@/pages/clan/Todo")),
  "du-lieu:nhap-excel": lazy(() => import("@/pages/clan/Import")),
  "du-lieu:nhap-gedcom": lazy(() => import("@/pages/clan/ImportGedcom")),
  "du-lieu:gop-trung": lazy(() => import("@/pages/clan/Merge")),
  "du-lieu:nhat-ky": lazy(() => import("@/pages/clan/Audit")),
  "chia-se:lien-ket": lazy(() => import("@/pages/clan/ShareHub")),
  "chia-se:thiep-khoe": lazy(async () => {
    const { default: ShareHub } = await import("@/pages/clan/ShareHub");
    return { default: () => <ShareHub presetKind="card" /> };
  }),
  "chia-se:qr-ca-nhan": lazy(() => import("@/pages/clan/QrExport")),
  "ban-do:ban-do": lazy(() => import("@/pages/clan/MapStats")),
  "ban-do:dong-thoi-gian": lazy(() => import("@/pages/clan/TimelineList")),
  "cai-dat:hien-thi": lazy(async () => {
    const { default: Settings } = await import("@/pages/clan/Settings");
    return { default: () => <Settings part="hien-thi" /> };
  }),
  "cai-dat:chung": lazy(async () => {
    const { default: Settings } = await import("@/pages/clan/Settings");
    return { default: () => <Settings part="chung" /> };
  }),
  "cai-dat:so-gia-pha": lazy(() => import("@/pages/clan/BookInfo")),
  "cai-dat:chi": lazy(() => import("@/pages/clan/Branches")),
};

export default function ClanHub({ hub: key }: { hub: ClanHubKey }) {
  const { clan } = useClanContext();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const { hash } = useLocation();

  const def = clanHubs().find((h) => h.key === key);
  if (!def) return <Navigate to={`/clans/${clan.id}`} replace />;

  const tabs = visibleHubTabs(def, clanAccess(clan));
  // Không còn tab nào xem được (không đủ quyền / tính năng đã tắt): về Tổng quan như FeatureGuard cũ.
  if (tabs.length === 0) return <Navigate to={`/clans/${clan.id}`} replace />;

  // Link cũ `settings#xuat-du-lieu` → tab Chung (nơi có thẻ xuất / nhập).
  const want = sp.get(HUB_PARAM) ?? (hash === "#xuat-du-lieu" ? "chung" : null);
  const active = tabs.find((x) => x.id === want) ?? tabs[0];
  const Page = TAB_PAGES[`${key}:${active.id}`];

  return (
    <div className="space-y-3">
      <PageHeader
        icon={hubIcon(key, "h-7 w-7")}
        title={def.label}
        description={def.hint}
      />
      <TabFrame
        bar={
          tabs.length > 1 ? (
            <UnderlineTabs
              ariaLabel={t`Chọn mục`}
              className={TAB_BAR_IN_FRAME}
              tabs={tabs}
              value={active.id}
              onChange={(id) =>
                navigate(`/clans/${clan.id}/${def.path}?${HUB_PARAM}=${id}`)
              }
            />
          ) : undefined
        }
      >
        <HubEmbedContext.Provider value>
          <Suspense fallback={<LoadingState />}>
            <Page key={active.id} />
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
