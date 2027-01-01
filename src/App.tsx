import { PlatformSide } from "@/components/PlatformSide";
import { AccountDialogHost } from "@/components/AccountDialogHost";
import { PhoneLoginHost } from "@/components/QrSignInButton";
import { ErrorPage } from "@/components/ErrorPage";
import { lazy, Suspense, useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";

import { ClanLayout } from "@/components/ClanLayout";
import { DaiGiaPhaGate } from "@/components/DaiGiaPhaGate";
import { PlatformShell } from "@/components/PlatformShell";
import ClanHub, { LegacyHubRedirect } from "@/pages/clan/ClanHub";
import { TodayRedirect } from "@/pages/clan/TodayRedirect";
import { ToolsRedirect } from "@/pages/clan/ToolsRedirect";
import { FeatureGuard } from "@/components/FeatureGuard";
import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { CriticalBanner } from "@/components/CriticalBanner";
import { MascotTip } from "@/components/MascotTip";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { GuestOnly } from "@/components/GuestOnly";
import { RequireAuth } from "@/components/RequireAuth";
import { AppBackground } from "@/components/AppBackground";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { DocumentTitle } from "@/components/DocumentTitle";
import { LocaleSync } from "@/lib/i18n/LocaleSync";
import { ScrollManager } from "@/components/ScrollManager";
import { ToastProvider } from "@/components/Toast";
import { UpdateBanner } from "@/components/UpdateBanner";

import { t } from "@lingui/core/macro";
// Mọi TRANG được tách chunk riêng (React.lazy) → bundle đầu chỉ tải khung app +
// trang đang vào, không gánh code của cả 65 trang. Giảm mạnh thời gian tải lần
// đầu, nhất là trên mobile (~67% người dùng) & trình duyệt trong Facebook.
const Account = lazy(() => import("@/pages/Account"));
const AccountPassword = lazy(() => import("@/pages/AccountPassword"));
// Đại gia phả (cây gia phả chung của người Việt): tách riêng khỏi chức năng dòng họ, nạp lười.
const CommunityTree = lazy(
  () => import("@/features/community-tree/CommunityTreePage"),
);
const CommunityOnboardingPage = lazy(
  () => import("@/features/community-tree/CommunityOnboardingPage"),
);
const CommunityShareRoot = lazy(
  () => import("@/features/community-tree/CommunityShareRoot"),
);
const AdminHub = lazy(() => import("@/pages/admin/AdminHub"));
const AdminHeThong = lazy(() => import("@/pages/admin/HeThongPage"));
const AdminNguoiDung = lazy(() => import("@/pages/admin/NguoiDungPage"));
const AdminDongHo = lazy(() => import("@/pages/admin/DongHoPage"));
const AdminGopY = lazy(() => import("@/pages/admin/GopYPage"));
const AdminKetNoiAi = lazy(() => import("@/pages/admin/KetNoiAiPage"));
const AdminCauHinh = lazy(() => import("@/pages/admin/CauHinhPage"));
const AdminThongBao = lazy(() => import("@/pages/admin/ThongBaoPage"));
const AdminChuDe = lazy(() => import("@/pages/admin/ChuDePage"));
const AdminDanhMucDiaGioi = lazy(
  () => import("@/pages/admin/DanhMucDiaGioiPage"),
);
const AdminPodcast = lazy(() => import("@/pages/admin/PodcastPage"));
const AdminDiemBacThang = lazy(() => import("@/pages/admin/BacThangDiemPage"));
const AdminLegacyRedirect = lazy(() => import("@/pages/admin/LegacyRedirect"));
const AnnouncementDetail = lazy(() => import("@/pages/AnnouncementDetail"));
const Announcements = lazy(() => import("@/pages/Announcements"));
const Changelog = lazy(() => import("@/pages/Changelog"));
const Videos = lazy(() => import("@/pages/Videos"));
const Clans = lazy(() => import("@/pages/Clans"));
const Customs = lazy(() => import("@/pages/Customs"));
const Podcast = lazy(() => import("@/pages/Podcast"));
const DemoRedirect = lazy(() => import("@/pages/DemoRedirect"));
const CustomsDetail = lazy(() => import("@/pages/CustomsDetail"));
const Docs = lazy(() => import("@/pages/Docs"));
const AddChild = lazy(() => import("@/pages/clan/AddChild"));
const AddParent = lazy(() => import("@/pages/clan/AddParent"));
const AddSpouse = lazy(() => import("@/pages/clan/AddSpouse"));
const Board = lazy(() => import("@/pages/clan/Board"));
const BoardModeration = lazy(() => import("@/pages/clan/BoardModeration"));
const BoardPostDetail = lazy(() => import("@/pages/clan/BoardPostDetail"));
const BoardPostEdit = lazy(() => import("@/pages/clan/BoardPostEdit"));
const BoardPostNew = lazy(() => import("@/pages/clan/BoardPostNew"));
const ContributionDetail = lazy(
  () => import("@/pages/clan/ContributionDetail"),
);
const Dashboard = lazy(() => import("@/pages/clan/Dashboard"));
const EditPerson = lazy(() => import("@/pages/clan/EditPerson"));
const Inlaws = lazy(() => import("@/pages/clan/Inlaws"));
const InlawsNew = lazy(() => import("@/pages/clan/InlawsNew"));
const Kinship = lazy(() => import("@/pages/clan/Kinship"));
const Relations = lazy(() => import("@/pages/clan/Relations"));
const BacThang = lazy(() => import("@/pages/clan/BacThang"));
const Quiz = lazy(() => import("@/pages/clan/Quiz"));
const ClanMenu = lazy(() => import("@/pages/clan/ClanMenu"));
const Members = lazy(() => import("@/pages/clan/Members"));
const MemoryRoom = lazy(() => import("@/pages/clan/MemoryRoom"));
const MosaicDetail = lazy(() => import("@/pages/clan/MosaicDetail"));
const TimelineDetail = lazy(() => import("@/pages/clan/TimelineDetail"));
const MyLineage = lazy(() => import("@/pages/clan/MyLineage"));
const NewPerson = lazy(() => import("@/pages/clan/NewPerson"));
const People = lazy(() => import("@/pages/clan/People"));
const TetCardPage = lazy(() => import("@/pages/clan/TetCardPage"));
const KhoeCardPage = lazy(() => import("@/pages/clan/KhoeCardPage"));
const PersonDetail = lazy(() => import("@/pages/clan/PersonDetail"));
const AiConnect = lazy(() => import("@/pages/clan/AiConnect"));
const Tree = lazy(() => import("@/pages/clan/Tree"));
const PrivacyPolicy = lazy(() => import("@/pages/PrivacyPolicy"));
const TermsOfUse = lazy(() => import("@/pages/TermsOfUse"));
const Contact = lazy(() => import("@/pages/Contact"));
const InlawsConfirm = lazy(() => import("@/pages/InlawsConfirm"));
const Login = lazy(() => import("@/pages/Login"));
const NewClan = lazy(() => import("@/pages/NewClan"));
const MyFeedback = lazy(() => import("@/pages/MyFeedback"));
const ClanSiteRoot = lazy(() => import("@/pages/site/ClanSiteRoot"));
const KhoeCard = lazy(() => import("@/pages/KhoeCard"));
const JoinClan = lazy(() => import("@/pages/JoinClan"));
const ConnectAiAuthorize = lazy(() => import("@/pages/ConnectAiAuthorize"));
const ConnectCalendarApp = lazy(() => import("@/pages/ConnectCalendarApp"));
const Signup = lazy(() => import("@/pages/Signup"));
const ForgotPassword = lazy(() => import("@/pages/ForgotPassword"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));

function FormPanelRedirect({
  base,
  panel,
  idParam,
}: {
  base: "graves" | "heritage";
  panel: "grave-new" | "grave-edit" | "heritage-new" | "heritage-edit";
  idParam?: "graveId" | "itemId";
}) {
  const { clanId, graveId, itemId } = useParams();
  const navigate = useNavigate();
  const id = idParam === "graveId" ? graveId : idParam === "itemId" ? itemId : undefined;
  useEffect(() => {
    const query = new URLSearchParams({ panel });
    if (id) query.set("pid", id);
    navigate(`/clans/${clanId}/${base}?${query}`, { replace: true });
  }, [base, clanId, id, navigate, panel]);
  return null;
}

/** Fallback nhẹ trong khi tải chunk trang (spinner giữa màn hình). */
function PageLoader() {
  return (
    <div
      className="flex min-h-[60vh] items-center justify-center"
      role="status"
      aria-label={t`Đang tải…`}
    >
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppBackground />
      <ScrollManager />
      <LocaleSync />
      {/* Thứ tự quan trọng: DocumentTitle đặt tiêu đề route trước, rồi
          AnalyticsTracker mới gửi pageview kèm tiêu đề đó. */}
      <DocumentTitle />
      <AnalyticsTracker />
      <ToastProvider>
        <ConfirmDialogProvider>
          {/* Ngăn kéo cần hộp xác nhận (useConfirm) nên phải nằm trong provider. */}
          <PhoneLoginHost />
          <AccountDialogHost />
          <CriticalBanner />
          <PlatformSide>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
              <Route path="/signup" element={<GuestOnly><Signup /></GuestOnly>} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/share/:token/*" element={<ClanSiteRoot />} />
              {/* Xem trước CÔNG KHAI dòng họ (không cần đăng nhập) — RequireAuth đưa
            khách chưa đăng nhập từ /clans/:id sang đây. */}
              <Route path="/xem/clans/:clanId/*" element={<ClanSiteRoot />} />
              {/* Đại gia phả bản CHỈ XEM: mở cho mọi người, không qua cổng DaiGiaPhaGate. */}
              <Route
                path="/xem/dai-gia-pha/*"
                element={<CommunityShareRoot />}
              />
              {/* Đích của nút "Xem thử" bên landing — tự phân giải dòng họ mẫu
            để trang tĩnh không phải hard-code UUID. */}
              <Route path="/xem/demo" element={<DemoRedirect />} />
              <Route path="/khoe/:token/*" element={<KhoeCard />} />
              <Route path="/join/:token" element={<JoinClan />} />
              {/* App Lịch Họ Việt chuyển người dùng tới đây để cho xem lịch một dòng họ. */}
              <Route
                path="/ket-noi-lich"
                element={
                  <RequireAuth>
                    <ConnectCalendarApp />
                  </RequireAuth>
                }
              />
              {/* OAuth: ChatGPT/Claude chuyển người dùng tới đây để bấm "Cho phép" kết nối AI. */}
              <Route
                path="/ket-noi-ai/cap-quyen"
                element={
                  <RequireAuth>
                    <ConnectAiAuthorize />
                  </RequireAuth>
                }
              />
              <Route path="/lien-he" element={<Contact />} />
              {/* Công khai, không cần đăng nhập: người ta phải đọc được TRƯỚC
            khi quyết định có đăng ký hay không. */}
              <Route path="/chinh-sach-rieng-tu" element={<PrivacyPolicy />} />
              <Route path="/dieu-khoan-su-dung" element={<TermsOfUse />} />
              <Route path="/changelog" element={<Changelog />} />
              <Route
                path="/inlaws/confirm/:token"
                element={<InlawsConfirm />}
              />
              {/* Sổ tay Văn hoá — route CÔNG KHAI cho link chia sẻ (không cần đăng nhập).
            Dùng chung component với route /so-tay/:entryId (required auth). */}
              <Route path="/xem/so-tay/:entryId" element={<CustomsDetail />} />
              <Route
                path="/announcements"
                element={
                  <RequireAuth>
                    <Announcements />
                  </RequireAuth>
                }
              />
              <Route
                path="/announcements/:id"
                element={
                  <RequireAuth>
                    <AnnouncementDetail />
                  </RequireAuth>
                }
              />

              <Route
                path="/so-tay"
                element={
                  <RequireAuth>
                    <Customs />
                  </RequireAuth>
                }
              />
              <Route
                path="/podcast"
                element={
                  <RequireAuth>
                    <Podcast />
                  </RequireAuth>
                }
              />
              <Route
                path="/so-tay/:entryId"
                element={
                  <RequireAuth>
                    <CustomsDetail />
                  </RequireAuth>
                }
              />

              <Route
                path="/clans"
                element={
                  <RequireAuth>
                    <Clans />
                  </RequireAuth>
                }
              />
              <Route
                path="/gop-y"
                element={
                  <RequireAuth>
                    <MyFeedback />
                  </RequireAuth>
                }
              />
              <Route
                path="/clans/new"
                element={
                  <RequireAuth>
                    <NewClan />
                  </RequireAuth>
                }
              />

              <Route
                path="/clans/:clanId"
                element={
                  <RequireAuth>
                    <ClanLayout />
                  </RequireAuth>
                }
              >
                <Route index element={<Dashboard />} />
                <Route path="people" element={<People />} />
                <Route path="people/new" element={<NewPerson />} />
                <Route path="people/:personId" element={<PersonDetail />} />
                <Route path="people/:personId/edit" element={<EditPerson />} />
                <Route
                  path="people/:personId/add-spouse"
                  element={<AddSpouse />}
                />
                <Route
                  path="people/:personId/add-child"
                  element={<AddChild />}
                />
                <Route
                  path="people/:personId/add-parent"
                  element={<AddParent />}
                />
                <Route path="members" element={<Members />} />
                <Route path="tree" element={<Tree />} />
                <Route path="map" element={<ClanHub hub="ban-do" />} />
                <Route
                  path="timeline"
                  element={<LegacyHubRedirect legacyPath="timeline" />}
                />
                <Route path="timeline/clan" element={<TimelineDetail />} />
                <Route
                  path="timeline/p/:personId"
                  element={<TimelineDetail />}
                />
                <Route path="memory-room" element={<ClanHub hub="ky-uc" />} />
                <Route
                  path="memory-room/:roomId"
                  element={
                    <FeatureGuard feature="memory_room">
                      <MemoryRoom />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="mosaics"
                  element={<LegacyHubRedirect legacyPath="mosaics" />}
                />
                <Route
                  path="mosaics/:mosaicId"
                  element={
                    <FeatureGuard feature="mosaic">
                      <MosaicDetail />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="graves"
                  element={<LegacyHubRedirect legacyPath="graves" />}
                />
                <Route
                  path="graves/cemeteries"
                  element={<LegacyHubRedirect legacyPath="graves/cemeteries" />}
                />
                <Route
                  path="graves/new"
                  element={
                    <FeatureGuard feature="graves">
                      <FormPanelRedirect base="graves" panel="grave-new" />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="graves/:graveId"
                  element={
                    <FeatureGuard feature="graves">
                      <ClanHub hub="di-san" />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="graves/:graveId/edit"
                  element={
                    <FeatureGuard feature="graves">
                      <FormPanelRedirect base="graves" panel="grave-edit" idParam="graveId" />
                    </FeatureGuard>
                  }
                />
                <Route path="events" element={<ClanHub hub="lich" />} />
                <Route path="thiep" element={<ClanHub hub="thiep" />} />
                <Route path="thiep/new" element={<TetCardPage />} />
                <Route path="thiep/khoe/new" element={<KhoeCardPage />} />
                <Route path="thiep/:cardId/edit" element={<TetCardPage />} />
                <Route
                  path="dip-le"
                  element={<Navigate to="../events" replace />}
                />
                <Route
                  path="honor"
                  element={<LegacyHubRedirect legacyPath="honor" />}
                />
                <Route path="fund" element={<ClanHub hub="quy" />} />
                <Route path="heritage" element={<ClanHub hub="di-san" />} />
                <Route
                  path="heritage/new"
                  element={
                    <FeatureGuard feature="heritage">
                      <FormPanelRedirect base="heritage" panel="heritage-new" />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="heritage/:itemId"
                  element={
                    <FeatureGuard feature="heritage">
                      <ClanHub hub="di-san" />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="heritage/:itemId/edit"
                  element={
                    <FeatureGuard feature="heritage">
                      <FormPanelRedirect base="heritage" panel="heritage-edit" idParam="itemId" />
                    </FeatureGuard>
                  }
                />
                <Route path="settings" element={<ClanHub hub="cai-dat" />} />
                <Route path="du-lieu" element={<ClanHub hub="du-lieu" />} />
                <Route path="ket-noi-ai" element={<AiConnect />} />
                <Route
                  path="so-gia-pha"
                  element={<LegacyHubRedirect legacyPath="so-gia-pha" />}
                />
                <Route
                  path="branches"
                  element={<LegacyHubRedirect legacyPath="branches" />}
                />
                <Route
                  path="import"
                  element={<LegacyHubRedirect legacyPath="import" />}
                />
                <Route
                  path="import-gedcom"
                  element={<LegacyHubRedirect legacyPath="import-gedcom" />}
                />
                <Route
                  path="merge"
                  element={
                    <Navigate to="../people?panel=merge-persons" replace />
                  }
                />
                <Route
                  path="audit"
                  element={<LegacyHubRedirect legacyPath="audit" />}
                />
                <Route
                  path="qr-export"
                  element={<LegacyHubRedirect legacyPath="qr-export" />}
                />
                <Route path="chia-se" element={<ClanHub hub="chia-se" />} />
                <Route path="my-lineage" element={<MyLineage />} />
                <Route path="today" element={<TodayRedirect />} />
                <Route
                  path="xem-ngay"
                  element={<LegacyHubRedirect legacyPath="xem-ngay" />}
                />
                <Route
                  path="todo"
                  element={<LegacyHubRedirect legacyPath="todo" />}
                />
                <Route path="tools" element={<ToolsRedirect />} />
                <Route path="kinship" element={<Kinship />} />
                <Route path="relations" element={<Relations />} />
                <Route path="bac-thang" element={<BacThang />} />
                <Route path="do-vui" element={<Quiz />} />
                <Route path="menu" element={<ClanMenu />} />
                <Route
                  path="contributions"
                  element={<LegacyHubRedirect legacyPath="contributions" />}
                />
                <Route path="dong-gop" element={<ClanHub hub="dong-gop" />} />
                <Route
                  path="contributions/:contribId"
                  element={<ContributionDetail />}
                />
                <Route
                  path="inlaws"
                  element={
                    <FeatureGuard feature="inlaws">
                      <Inlaws />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="inlaws/new"
                  element={
                    <FeatureGuard feature="inlaws">
                      <InlawsNew />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="board"
                  element={
                    <FeatureGuard feature="board">
                      <Board />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="board/new"
                  element={
                    <FeatureGuard feature="board">
                      <BoardPostNew />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="board/moderation"
                  element={
                    <FeatureGuard feature="board">
                      <BoardModeration />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="board/:postId"
                  element={
                    <FeatureGuard feature="board">
                      <BoardPostDetail />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="board/:postId/edit"
                  element={
                    <FeatureGuard feature="board">
                      <BoardPostEdit />
                    </FeatureGuard>
                  }
                />
              </Route>

              {/* Xem không cần tài khoản (khách thấy khung tối giản); ghi thì máy chủ buộc đăng nhập. */}
              <Route
                path="/dai-gia-pha"
                element={
                  <PlatformShell pageGuide>
                    <DaiGiaPhaGate>
                      <Outlet />
                    </DaiGiaPhaGate>
                  </PlatformShell>
                }
              >
                <Route index element={<CommunityTree />} />
                <Route path="bat-dau" element={<CommunityOnboardingPage />} />
              </Route>
              <Route
                path="/cay-cong-dong"
                element={<Navigate to="/dai-gia-pha" replace />}
              />
              <Route
                path="/account"
                element={
                  <RequireAuth>
                    <Account />
                  </RequireAuth>
                }
              />
              <Route path="/account/mat-khau" element={<RequireAuth><AccountPassword /></RequireAuth>} />
              {/* Khu quản trị: MỖI MÀN MỘT TRANG (xem lib/adminScreens.tsx).
            /admin là lưới chọn màn, kiểu màn hình chính điện thoại. */}
              <Route
                path="/admin"
                element={
                  <RequireAuth>
                    <AdminHub />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/he-thong"
                element={
                  <RequireAuth>
                    <AdminHeThong />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/nguoi-dung"
                element={
                  <RequireAuth>
                    <AdminNguoiDung />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/dong-ho"
                element={
                  <RequireAuth>
                    <AdminDongHo />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/gop-y"
                element={
                  <RequireAuth>
                    <AdminGopY />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/ket-noi-ai"
                element={
                  <RequireAuth>
                    <AdminKetNoiAi />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/cau-hinh"
                element={
                  <RequireAuth>
                    <AdminCauHinh />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/thong-bao"
                element={
                  <RequireAuth>
                    <AdminThongBao />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/chu-de"
                element={
                  <RequireAuth>
                    <AdminChuDe />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/danh-muc-dia-gioi"
                element={
                  <RequireAuth>
                    <AdminDanhMucDiaGioi />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/diem-bac-thang"
                element={
                  <RequireAuth>
                    <AdminDiemBacThang />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin/podcast"
                element={
                  <RequireAuth>
                    <AdminPodcast />
                  </RequireAuth>
                }
              />
              {/* Link cũ (/admin?tab=… và /admin/cai-dat) đã bị dán vào chat và
            bookmark — chuyển hướng thay vì để người ta gặp trang trống. */}
              <Route
                path="/admin/cai-dat"
                element={
                  <RequireAuth>
                    <AdminLegacyRedirect />
                  </RequireAuth>
                }
              />
              <Route
                path="/docs"
                element={
                  <RequireAuth>
                    <Docs />
                  </RequireAuth>
                }
              />
              <Route
                path="/docs/:slug"
                element={
                  <RequireAuth>
                    <Docs />
                  </RequireAuth>
                }
              />
              <Route
                path="/huong-dan-video"
                element={
                  <RequireAuth>
                    <Videos />
                  </RequireAuth>
                }
              />

              <Route path="/" element={<Navigate to="/clans" replace />} />
              <Route path="*" element={<ErrorPage variant="notFound" />} />
            </Routes>
          </Suspense>
          </PlatformSide>
          <OfflineIndicator />
          <MascotTip />
          <UpdateBanner />
        </ConfirmDialogProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
