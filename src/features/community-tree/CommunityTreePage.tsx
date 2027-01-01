import { FilterGroup } from "@/components/form/FilterGroup";
import { PageGuide } from "@/components/PageGuide";
import { ShareLinkButton } from "./ShareLinkButton";
import { personDisplayName } from "./displayText";
import { lazyMessages } from "@/lib/i18n/lazy";
import { currentIntlTag, i18n } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { msg, t } from "@lingui/core/macro";
import { useAuth } from "@/hooks/useAuth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { COMMUNITY_QUERY, communityStatusQuery } from "./queryOptions";
import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";

import { EmptyState } from "@/components/EmptyState";
import { FabGroup } from "@/components/FabGroup";
import { ReplayLink } from "@/components/onboarding/ReplayLink";
import { COMMUNITY_ONBOARDING_PATH } from "@/lib/daiGiaPhaAccess";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import {
  IconBell,
  IconCheck,
  IconClock,
  IconInfo,
  IconList,
  IconLogIn,
  IconPlus,
  IconRefresh,
  IconShield,
  IconSliders,
  IconTree,
  IconUpload,
  IconUser,
  IconUserPlus,
  IconUsers,
  IconX,
  IconChevronDown
} from "@/components/icons";
import { TreeOptionsPanel } from "@/components/tree/TreeOptionsPanel";
import { Callout } from "@/components/ui/callout";
import { useTreeOrientation } from "@/lib/tree/useTreeOrientation";
import { useTreeViewPrefs } from "@/lib/tree/viewPrefs";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { useToast } from "@/components/Toast";
import { PersonActionDialog } from "@/components/tree/PersonActionDialog";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/ui/select";

import { AddPersonPanel } from "./AddPersonPanel";
import {
  acceptRules,
  communityErrorText,
  createClaimCode,
  getWindow,
  ownerHide,
  setLock,
  getRoles,
  setRole,
  markNotificationsRead,
} from "./api";
import { DescentClaimDetails, DescentClaimList } from "./DescentClaimDetails";
import { descentProfilePath } from "./descentClaims";
import { CommunityChart } from "./CommunityChart";
import { CommunityPeople } from "./CommunityPeople";
import { EraLegendList } from "./EraLegendList";
import { useCommunityTree } from "./useCommunityTree";
import {
  DEFAULT_TREE_DEPTH,
  useCommunityState,
  type ViewMode,
} from "./listState";
import { ModerationPanel } from "./ModerationPanel";
import { ModQueueList } from "./ModQueueList";
import { ClaimCodePanel, RedeemClaimPanel } from "./ClaimPanels";
import { EditPersonPanel } from "./EditPersonPanel";
import { PersonViewPanel } from "./PersonViewPanel";
import { ActivityFeed } from "./ActivityFeed";
import { ContributorPanel } from "./ContributorPanel";
import { ImportClanPanel } from "./ImportClanPanel";
import { ImportFilePanel } from "./ImportFilePanel";
import { CommunityOnboardingInvite } from "./CommunityOnboardingInvite";
import { LinkPanel } from "./LinkPanel";
import { LinkProposalsList } from "./LinkProposalsList";
import { MergePanel } from "./MergePanel";
import { NotificationsList } from "./NotificationsList";
import { ReportPanel, type ReportTarget } from "./ReportPanel";
import {
  ERA_PREFIX,
  hiddenChildren,
  hiddenParents,
  isEraId,
  VIRTUAL_ROOT_ID,
  isUnknownId,
} from "./toF3";
import {
  type CommunityPerson,
  type DuplicateCandidate,
  type FeedFilter,
  type ListGender,
  type ListSort,
  type ModQueueItem,
} from "./types";
import "./community-tree-design.css";

const VIEW_LABEL: Record<ViewMode, string> = lazyMessages({
  cay: msg`Cây`,
  danhba: msg`Danh bạ`,
  nhanh: msg`Các nhánh`,
  hoatdong: msg`Bảng hoạt động`,
  thongbao: msg`Thông báo`,
  xuly: msg`Hàng chờ xử lý`,
});

const RULES = [
  msg`Chỉ ghi điều mình biết hoặc có nguồn. Không bịa quan hệ, không tự nhận dòng dõi để nổi.`,
  msg`Ngày sinh / mất và quan hệ cha mẹ – con nên có nguồn (gia phả giấy, bia mộ, lời kể của ai). Không có nguồn sẽ hiện “chưa kiểm chứng”.`,
  msg`Người còn sống: chỉ thêm khi bạn là người thân và có thể liên lạc để họ nhận hồ sơ của mình. Không đăng thông tin hay ảnh của trẻ em.`,
  msg`Không nội dung xúc phạm, quảng cáo, liên kết rác, thông tin liên lạc cá nhân.`,
  msg`Không phá: không xoá hàng loạt, không sửa ngược đi sửa lại, không gộp bừa.`,
];
const RULE_TITLES = [
  msg`Chỉ ghi điều có nguồn`,
  msg`Ghi rõ nguồn`,
  msg`Người còn sống`,
  msg`Nội dung bị cấm`,
  msg`Không phá dữ liệu`,
];

const LOADING = (
  <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
    <Trans>Đang tải…</Trans>
  </div>
);

/**
 * Cây cộng đồng — trang riêng, tách khỏi các chức năng dòng họ (docs/plan-cay-cong-dong.md).
 * Chỉ tài khoản trong danh sách cho phép và đã đồng ý bộ luật mới thấy cây.
 * Bố cục theo docs/design-language.md: PageHeader → hàng tab gạch chân → nội dung; thêm = nút nổi `Fab` + ngăn kéo;
 * bấm thẻ trên cây = hộp chọn việc (`PersonActionDialog`), xem = ngăn kéo chỉ đọc.
 */
export default function CommunityTreePage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const { hash } = useLocation();
  const { view, center, q, gender, sort, activeCount, filter, depth, patch } =
    useCommunityState();
  // Tuỳ chọn hiển thị của cây (giống cây 2D): MỘT bản ở đây, dùng chung cho ngăn kéo Tuỳ chọn và biểu đồ.
  const prefs = useTreeViewPrefs();
  const [orientation, setOrientation] = useTreeOrientation();
  // "Số đời" tính cả người làm tâm (như cây 2D): 4 đời = 3 tầng mỗi phía; 0 = tất cả (tối đa 8 tầng, giới hạn của máy chủ).
  const tiers = depth === 0 ? 8 : Math.min(8, depth - 1);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [adding, setAdding] = useState<"anchor" | "branch" | null>(null);
  // Thẻ vừa bấm (hộp chọn việc), người đang xem ở ngăn kéo, người làm mốc khi thêm.
  const [menuId, setMenuId] = useState<string | null>(null);
  const [rootMenu, setRootMenu] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const [viewId, setViewId] = useState<string | null>(null);
  const [addAnchorId, setAddAnchorId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [contribId, setContribId] = useState<string | null>(null);
  const [mergeFor, setMergeFor] = useState<{
    a: CommunityPerson;
    b: DuplicateCandidate;
  } | null>(null);
  const [linkFor, setLinkFor] = useState<CommunityPerson | null>(null);
  const feedFilter = (sp.get("hd") as FeedFilter | null) ?? "tat";
  const [editId, setEditId] = useState<string | null>(null);
  const [claimOpen, setClaimOpen] = useState(false);
  const [claimCode, setClaimCode] = useState<{
    code: string;
    name: string;
  } | null>(null);
  const [modItem, setModItem] = useState<ModQueueItem | null>(null);

  // The canvas uses a dedicated warm paper surface for Đại gia phả. SidePanel
  // content is portaled to body, so scope its colors while this route is mounted.
  useEffect(() => {
    document.body.classList.add("dgp-design-active");
    return () => document.body.classList.remove("dgp-design-active");
  }, []);

  const status = useQuery(communityStatusQuery(user?.id));
  // XEM: ai cũng được (kể cả khách chưa đăng nhập). GHI (thêm / sửa / xoá / báo cáo / bình luận): cần tài khoản đã được
  // mở, đã đồng ý luật và không bị giới hạn — server vẫn là nơi quyết định, đây chỉ là gợi ý cho giao diện.
  const ready = !!status.data;
  const signedIn = !!status.data?.signed_in;
  const mayWrite =
    signedIn &&
    !!status.data?.allowed &&
    !!status.data?.rules_accepted &&
    !status.data?.restricted_until;

  useEffect(() => {
    if (hash === "#dgp-write-notice" && ready && !mayWrite) {
      document.getElementById("dgp-write-notice")?.focus();
    }
  }, [hash, mayWrite, ready]);

  const openAddFromGuide = sp.get("them") === "1";
  useEffect(() => {
    if (!openAddFromGuide || status.isLoading) return;
    setAddMenuOpen(mayWrite);
    if (!mayWrite) document.getElementById("dgp-write-notice")?.focus();
    const params = new URLSearchParams(sp);
    params.delete("them");
    setSp(params, { replace: true });
  }, [mayWrite, openAddFromGuide, setSp, sp, status.isLoading]);

  // Dữ liệu cây: dùng CHUNG với trang chỉ xem (useCommunityTree) để hai nơi luôn vẽ giống nhau.
  const onRootView = !center && view === "cay" && !q.trim();
  const { claims, rootId, win, viewWin, legend, f3, rootData, expanded, toggleExpand } =
    useCommunityTree({ center, view, onRootView, tiers, enabled: ready });
  const selectedClaim = claims?.find((claim) => claim.clan_id === sp.get("dong-ho"));
  const closeClaim = () => {
    const next = new URLSearchParams(sp);
    next.delete("dong-ho");
    setSp(next, { replace: true });
  };
  const roles = useQuery({
    queryKey: ["community", "roles", user?.id ?? null],
    queryFn: getRoles,
    enabled: ready,
    ...COMMUNITY_QUERY,
    staleTime: 5 * 60_000,
  }).data;
  const centerPerson = win.data?.persons.find((p) => p.id === win.data?.center);
  // Người được chọn ở cây mặc định (đầu nhánh nối vào gốc) chưa nằm trong cửa sổ cây nào: tải riêng hồ sơ đó.
  const pickedId = [menuId, viewId, addAnchorId, editId].find(
    (id) => id && !viewWin?.persons.some((p) => p.id === id),
  );
  const loose = useQuery({
    queryKey: ["community", "window", pickedId, "solo"],
    queryFn: () => getWindow(pickedId!, 0, 0, 1),
    enabled: ready && !!pickedId,
    ...COMMUNITY_QUERY,
  });
  const byId = (id: string | null) =>
    id
      ? (viewWin?.persons.find((p) => p.id === id) ??
        loose.data?.persons.find((p) => p.id === id))
      : undefined;
  const menuPerson = byId(menuId);
  const viewPerson = byId(viewId);
  const addAnchor = byId(addAnchorId);
  // Có gì để mở rộng không: còn cha mẹ / con chưa hiện trên cây đang xem, hoặc đã mở rộng (để cho phép thu gọn).
  const canExpand = (p: CommunityPerson) =>
    expanded.includes(p.id) ||
    (viewWin
      ? hiddenChildren(viewWin, p) + hiddenParents(viewWin, p) > 0
      : p.children_count + p.parent_count > 0);
  const restricted = !mayWrite;
  const editPerson = byId(editId);
  const myTier = status.data?.tier ?? "new";
  const canSetRole =
    !restricted && (myTier === "trusted" || myTier === "moderator");

  // Mở thông tin một người từ bảng hoạt động / thông báo / hồ sơ: đặt người đó làm tâm rồi mở ngăn kéo xem khi cây tải xong (?ct).
  function openPerson(id: string) {
    const n = new URLSearchParams(sp);
    n.set("p", id);
    n.set("ct", id);
    n.delete("xem");
    for (const k of ["q", "gt", "xep", "tl", "trang", "hd", "loc"]) n.delete(k);
    setSp(n, { replace: false });
  }
  const ctId = sp.get("ct");
  useEffect(() => {
    if (!ctId || !win.data) return;
    if (win.data.persons.some((p) => p.id === ctId)) {
      setViewId(ctId);
      const n = new URLSearchParams(sp);
      n.delete("ct");
      setSp(n, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctId, win.data]);

  const refresh = () => qc.invalidateQueries({ queryKey: ["community"] });
  async function run(fn: () => Promise<unknown>, ok?: string) {
    try {
      await fn();
      if (ok) toast.success(ok);
      refresh();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    }
  }

  const accept = useMutation({
    mutationFn: acceptRules,
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["community", "status"] }),
    onError: (e) => toast.error(communityErrorText((e as Error).message)),
  });

  function go(next: { p?: string | null; xem?: ViewMode; q?: string | null }) {
    const n = new URLSearchParams(sp);
    if (next.p === null) n.delete("p");
    else if (next.p) n.set("p", next.p);
    if (next.q === null) n.delete("q");
    else if (next.q !== undefined) n.set("q", next.q);
    if (next.xem) {
      if (next.xem === "cay") n.delete("xem");
      else n.set("xem", next.xem);
      // Đổi cách xem thì bỏ lọc / sắp xếp / trang của cách xem cũ (giữ từ khoá tìm).
      for (const k of ["gt", "xep", "tl", "trang"]) n.delete(k);
    }
    setSp(n, { replace: false });
  }

  // Tiêu đề + mô tả theo cách xem (như các màn danh sách khác trong app: "Danh bạ" + một câu mô tả).
  const VIEW_ICON: Record<ViewMode, React.ReactNode> = {
    cay: <IconTree className="h-7 w-7" />,
    danhba: <IconUsers className="h-7 w-7" />,
    nhanh: <IconList className="h-7 w-7" />,
    hoatdong: <IconClock className="h-7 w-7" />,
    thongbao: <IconBell className="h-7 w-7" />,
    xuly: <IconShield className="h-7 w-7" />,
  };
  const VIEW_DESC: Record<ViewMode, string> = {
    cay: t`Một cây gia phả chung của người Việt, bắt đầu từ Lạc Long Quân – Âu Cơ. Ai cũng xem được; có tài khoản thì thêm nhánh của mình. Bản thử nghiệm.`,
    danhba: t`Danh sách mọi người trong Đại gia phả với tìm kiếm và lọc.`,
    nhanh: t`Người đầu nhánh (chưa rõ cha mẹ), treo dưới gốc chung bằng nét đứt.`,
    hoatdong: t`Ai vừa thêm hoặc sửa gì trong Đại gia phả.`,
    thongbao: t`Thông báo riêng của bạn và các đề xuất nối đang chờ duyệt.`,
    xuly: t`Nội dung bị báo cáo hoặc tự ẩn, chờ người điều hành xử lý.`,
  };
  const guideTabs = (Object.keys(VIEW_LABEL) as ViewMode[])
    .filter((id) =>
      id === "thongbao" ? signedIn :
      id === "xuly" ? !!status.data?.moderator : true,
    )
    .map((id) => ({ id, label: VIEW_LABEL[id] }));
  const guideTab = guideTabs.some(({ id }) => id === view) ? view : "cay";
  const header = (
    <PageHeader
      icon={VIEW_ICON[view]}
      title={view === "cay" ? t`Đại gia phả` : VIEW_LABEL[view]}
      description={view === "cay" ? t`Cây gia phả chung của các dòng họ.` : VIEW_DESC[view]}
      helpLink={
        <PageGuide
          page="community"
          tab={guideTab}
          tabs={guideTabs}
          options={{ canEdit: mayWrite }}
          related={<ReplayLink to={COMMUNITY_ONBOARDING_PATH} />}
        />
      }
    />
  );

  if (status.isLoading) {
    return (
      <div className="space-y-3">
        {header}
        {LOADING}
      </div>
    );
  }

  const hasCenter = !!(center && centerPerson);
  // Ô tìm chỉ có ở cách xem dùng được nó; tuỳ chọn chỉ có ở cách xem có tuỳ chọn (Cây không có gì để chỉnh).
  // Danh bạ, Các nhánh, Bảng hoạt động, Thông báo, Hàng chờ: một ô tìm, mọi thứ còn lại (lọc, thao tác, làm mới) nằm trong ngăn kéo.
  const searchable =
    view === "cay" ||
    view === "danhba" ||
    view === "nhanh" ||
    view === "hoatdong" ||
    (view === "thongbao" && signedIn) ||
    (view === "xuly" && !!status.data?.moderator);
  const hasOptions =
    view === "cay" ||
    view === "danhba" ||
    view === "nhanh" ||
    view === "hoatdong" ||
    (view === "thongbao" && signedIn) ||
    (view === "xuly" && !!status.data?.moderator);
  const optionsNode =
    view === "cay" ? (
      // Cùng bộ tuỳ chọn với cây 2D (số đời, hướng, nền, khung, kiểu thẻ, màu, ảnh, font, avatar); KHÔNG có phần xuất sổ / ảnh / PDF.
      <div className="flex flex-col gap-4">
        <ShareLinkButton personId={center || null} wide />
        <TreeOptionsPanel
          hideMode
          prefs={prefs}
          mode="2d"
          modes={["2d"]}
          onModeChange={() => {}}
          depth={depth}
          onDepthChange={(d) =>
            patch({ doi: d === DEFAULT_TREE_DEPTH ? null : String(d) })
          }
          orientation={orientation}
          onOrientationChange={setOrientation}
        />
        <EraLegendList legend={legend} onPick={(p) => go({ p })} />
      </div>
    ) : (
      <div className="flex flex-col gap-4">
        {(view === "danhba" || view === "nhanh") && (
          <>
            <OptionSelect<ListGender>
              id="ct-f-gender"
              label={t`Giới tính`}
              ariaLabel={t`Lọc theo giới tính`}
              icon={<IconUser className="h-4 w-4" />}
              value={gender}
              onChange={(v) => patch({ gt: v || null, trang: null })}
              options={[
                { value: "", label: t`Tất cả` },
                { value: "M", label: t`Nam` },
                { value: "F", label: t`Nữ` },
              ]}
            />
            <OptionSelect<ListSort>
              id="ct-f-sort"
              label={t`Sắp xếp`}
              ariaLabel={t`Sắp xếp danh sách`}
              icon={<IconSliders className="h-4 w-4" />}
              value={sort}
              onChange={(v) => patch({ xep: v, trang: null })}
              options={[
                { value: "ten", label: t`Theo tên` },
                { value: "moi", label: t`Mới thêm gần đây` },
              ]}
            />
          </>
        )}
        {view === "thongbao" && (
          <>
            <OptionSelect<string>
              id="ct-f-noti"
              label={t`Hiện`}
              ariaLabel={t`Lọc thông báo`}
              icon={<IconSliders className="h-4 w-4" />}
              value={filter || "tat"}
              onChange={(v) =>
                patch({ loc: v === "tat" ? null : v, trang: null })
              }
              options={[
                { value: "tat", label: t`Tất cả` },
                { value: "chuadoc", label: t`Chưa đọc` },
              ]}
            />
            <Button
              variant="outline"
              className="w-full justify-start text-left"
              onClick={() =>
                void run(markNotificationsRead, t`Đã đánh dấu đã đọc.`)
              }
            >
              <IconCheck className="mr-2 h-4 w-4" />
              <Trans>Đánh dấu tất cả đã đọc</Trans>
            </Button>
          </>
        )}
        {view === "xuly" && (
          <OptionSelect<string>
            id="ct-f-queue"
            label={t`Hiện`}
            ariaLabel={t`Lọc hàng chờ`}
            icon={<IconSliders className="h-4 w-4" />}
            value={filter || "tat"}
            onChange={(v) =>
              patch({ loc: v === "tat" ? null : v, trang: null })
            }
            options={[
              { value: "tat", label: t`Tất cả` },
              { value: "an", label: t`Đang ẩn` },
              { value: "hien", label: t`Đang hiện` },
            ]}
          />
        )}
        {view === "hoatdong" && (
          <OptionSelect<FeedFilter>
            id="ct-f-feed"
            label={t`Hiện hoạt động của`}
            ariaLabel={t`Lọc bảng hoạt động`}
            icon={<IconSliders className="h-4 w-4" />}
            value={feedFilter}
            onChange={(v) => patch({ hd: v === "tat" ? null : v, trang: null })}
            options={[
              { value: "tat", label: t`Tất cả mọi người` },
              { value: "nhanh", label: t`Nhánh đang xem` },
              { value: "toi", label: t`Chỉ của tôi` },
            ]}
          />
        )}
      </div>
    );
  const searchBox = (toggle: React.ReactNode) => (
    <SearchInput
      label={
        view === "thongbao"
          ? t`Tìm trong thông báo`
          : view === "xuly"
            ? t`Tìm trong hàng chờ`
            : t`Tìm và chọn người trong Đại gia phả`
      }
      placeholder={
        view === "cay" && hasCenter
          ? t`Đang xem quanh: ${personDisplayName(centerPerson!)}`
          : view === "thongbao"
            ? t`Tìm trong thông báo…`
            : t`Tìm theo tên…`
      }
      value={q}
      onChange={(e) => patch({ q: e.target.value, trang: null })}
      rightSlot={
        <span className="flex items-center gap-0.5">
          {view === "cay" && hasCenter && !q && (
            <button
              type="button"
              onClick={() => go({ p: null })}
              aria-label={t`Bỏ chọn người đang xem`}
              title={t`Bỏ chọn`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-hover"
            >
              <IconX className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={refresh}
            aria-label={t`Làm mới`}
            title={t`Làm mới`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-hover"
          >
            <IconRefresh className="h-4 w-4" />
          </button>
          {toggle}
        </span>
      }
    />
  );

  return (
    <div className="community-tree-page space-y-3">
      {header}
      <CommunityOnboardingInvite view={view} center={center} />
      {!signedIn && (
        <Callout
          tone="info"
          title={t`Bạn đang xem với tư cách khách`}
          action={
            <Button size="sm" asChild>
              <Link to="/login?next=/dai-gia-pha">
                <IconLogIn className="mr-1.5 h-4 w-4" />
                <Trans>Đăng nhập</Trans>
              </Link>
            </Button>
          }
        >
          <Trans>
            Ai cũng xem được cây. Muốn thêm, sửa hoặc xoá, bạn cần đăng nhập.
            Khách xem được cả hồ sơ người còn sống mà chủ dòng họ đã chọn công khai.
          </Trans>
        </Callout>
      )}
      {signedIn && !status.data?.allowed && (
        <Callout
          id="dgp-write-notice"
          tabIndex={-1}
          dismissible={false}
          tone="info"
          title={t`Tài khoản của bạn chỉ được xem`}
        >
          <Trans>
            Điều hành đã tạm ngừng quyền đóng góp của tài khoản này. Bạn vẫn xem
            được cây.
          </Trans>
        </Callout>
      )}
      {signedIn && !!status.data?.allowed && !status.data.rules_accepted && (
        <section
          id="dgp-write-notice"
          tabIndex={-1}
          className="space-y-3 rounded-xl border bg-card p-4 shadow-sm"
        >
          <h2 className="text-base font-semibold">
            <Trans>Luật của Đại gia phả</Trans>
          </h2>
          <div className="dgp-rules rounded-2xl border bg-card px-3">
            {RULES.map((r, index) => (
              <details key={r.id}>
                <summary>
                  <span aria-hidden="true" className="dgp-rule-number">{index + 1}</span>
                  <span className="min-w-0 flex-1">{i18n._(RULE_TITLES[index])}</span>
                  <IconChevronDown aria-hidden="true" className="dgp-rule-chevron size-4" />
                </summary>
                <p className="pb-3 pl-10 pr-2 text-sm leading-relaxed text-muted-foreground">
                  {i18n._(r)}
                </p>
              </details>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            <Trans>
              Nội dung bạn thêm thuộc về cộng đồng. Nội dung vi phạm luật có thể
              bị ẩn. Bạn đồng ý luật để bắt đầu thêm hoặc sửa; xem thì không
              cần.
            </Trans>
          </p>
          <Button
            size="sm"
            onClick={() => accept.mutate()}
            disabled={accept.isPending}
          >
            <IconCheck className="mr-1.5 h-4 w-4" />
            <Trans>Tôi đã đọc và đồng ý</Trans>
          </Button>
        </section>
      )}
      {/* Cách xem (Cây / Danh bạ / Các nhánh / …) đã chuyển ra menu trái, nhóm "Đại gia phả". Ngăn kéo "Tuỳ chọn" chỉ hiện
          tuỳ chọn của cách xem đang chọn; cách xem không có tuỳ chọn thì không có nút. */}
      {searchable && hasOptions && (
        <CollapsibleFilters
          title={t`Tuỳ chọn · ${VIEW_LABEL[view]}`}
          activeCount={view === "cay" ? 0 : activeCount + (filter ? 1 : 0)}
          onReset={() =>
            patch({ gt: null, xep: null, trang: null, hd: null, loc: null })
          }
          search={searchBox}
        >
          <FilterGroup>
          {optionsNode}
        
          </FilterGroup>
        </CollapsibleFilters>
      )}
      {searchable && !hasOptions && searchBox(null)}
      {!searchable && hasOptions && (
        <CollapsibleFilters
          title={t`Tuỳ chọn · ${VIEW_LABEL[view]}`}
          activeCount={activeCount}
          onReset={() => patch({ hd: null, trang: null })}
        >
          <FilterGroup>
          {optionsNode}
        
          </FilterGroup>
        </CollapsibleFilters>
      )}

      {/* Cách xem "Cây": đang gõ tìm thì hiện kết quả để chọn người làm tâm; chưa gõ thì hiện cây. */}
      {view === "cay" && q.trim() && (
        <CommunityPeople
          roles={roles}
          mode="all"
          onPick={(id) => {
            const n = new URLSearchParams(sp);
            n.set("p", id);
            for (const k of ["q", "trang"]) n.delete(k);
            setSp(n, { replace: false });
          }}
        />
      )}

      {view === "cay" && !q.trim() && (
        <div className="space-y-3">
          {!center && (
            <div className="space-y-2">
              <CommunityChart
                prefs={prefs}
                orientation={orientation}
                expanded={expanded}
                onExpand={toggleExpand}
                roles={roles}
                data={rootData}
                legend={legend}
                claims={claims}
                focal={rootId && viewWin ? rootId : VIRTUAL_ROOT_ID}
                onPick={(id) => {
                  // Nút thời đại là nút ảo (trục thời gian): không phải người, không có menu.
                  if (isEraId(id)) {
                    const claim = claims?.find((item) => id === ERA_PREFIX + item.clan_id);
                    if (claim) setSp(descentProfilePath(claim.clan_id).slice(1));
                    return;
                  }
                  if (isUnknownId(id)) return;
                  if (id === VIRTUAL_ROOT_ID) setRootMenu(true);
                  else setMenuId(id);
                }}
              />
            </div>
          )}
          {center && win.isLoading && LOADING}
          {center && win.isError && (
            <EmptyState
              icon={<IconInfo className="h-9 w-9" />}
              title={t`Không mở được người này`}
              description={communityErrorText((win.error as Error).message)}
              primary={{
                label: t`Về danh sách`,
                onClick: () => go({ p: null }),
              }}
            />
          )}
          {center && win.data && (
            <div className="space-y-2">
              <CommunityChart
                prefs={prefs}
                orientation={orientation}
                expanded={expanded}
                onExpand={toggleExpand}
                roles={roles}
                data={f3}
                focal={win.data.center}
                onPick={(id) => {
                  // Thẻ "Chưa rõ" và gốc chung là nút ảo: không phải người, không có menu.
                  if (isUnknownId(id) || id === VIRTUAL_ROOT_ID) return;
                  setMenuId(id);
                }}
              />
              {win.data.truncated && (
                <p className="text-xs text-muted-foreground">
                  <Trans>Cây rất lớn nên chỉ hiện một phần.</Trans>
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {view === "danhba" && (
        <CommunityPeople
          roles={roles}
          mode="all"
          onPick={(id) => go({ p: id, xem: "cay" })}
          onOpen={(id) => setViewId(id)}
        />
      )}
      {view === "nhanh" && (
        <CommunityPeople
          roles={roles}
          mode="heads"
          onPick={(id) => go({ p: id, xem: "cay" })}
          onOpen={(id) => setViewId(id)}
        />
      )}

      {view === "hoatdong" && (
        <ActivityFeed
          filter={feedFilter}
          branchId={center}
          actor={status.data?.public_id ?? null}
          onOpenPerson={openPerson}
          onOpenContributor={setContribId}
        />
      )}
      {view === "thongbao" && signedIn && (
        <div className="space-y-3">
          {/* Đề xuất nối đang chờ bạn duyệt nằm ngay đầu Thông báo (không còn cách xem riêng): chỉ hiện khi có. */}
          <LinkProposalsList onOpenPerson={openPerson} hideWhenEmpty q={q} />
          <NotificationsList onOpenPerson={openPerson} />
        </div>
      )}

      {view === "xuly" && status.data?.moderator && (
        <ModQueueList onPick={(item) => setModItem(item)} />
      )}

      {!!status.data?.restricted_until && (
        <Callout
          id={
            status.data?.allowed && status.data.rules_accepted
              ? "dgp-write-notice"
              : undefined
          }
          tabIndex={-1}
          tone="warning"
          title={t`Tài khoản của bạn đang bị giới hạn`}
        >
          {t`Bạn chỉ xem được cây, chưa thêm hoặc báo cáo được đến ${new Date(status.data!.restricted_until!).toLocaleDateString(currentIntlTag())}.`}
        </Callout>
      )}

      {!restricted && (
        <FabGroup
          label={t`Thêm vào cây`}
          open={addMenuOpen}
          onOpenChange={setAddMenuOpen}
          actions={[
            {
              label: hasCenter ? t`Thêm người` : t`Bắt đầu nhánh mới`,
              icon: <IconUserPlus />,
              onClick: () => {
                setAddAnchorId(hasCenter ? centerPerson!.id : null);
                setAdding(hasCenter ? "anchor" : "branch");
              },
            },
            {
              label: t`Thêm từ gia phả của tôi`,
              icon: <IconTree />,
              onClick: () => setImportOpen(true),
            },
            {
              label: t`Thêm từ file Excel / GEDCOM`,
              icon: <IconUpload />,
              onClick: () => setFileOpen(true),
            },
          ]}
        />
      )}

      <ImportFilePanel
        open={fileOpen}
        onClose={() => setFileOpen(false)}
        onDone={refresh}
      />

      <ImportClanPanel
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onDone={refresh}
      />

      <PersonActionDialog
        open={rootMenu}
        name={t`Gốc chung của cây`}
        subtitle={t`Mọi nhánh trong cây đều bắt đầu từ đây`}
        onClose={() => setRootMenu(false)}
        actions={[
          {
            key: "branches",
            icon: <IconTree className="h-5 w-5" />,
            title: t`Xem danh sách các nhánh`,
            desc: t`Mỗi nhánh bắt đầu từ một người chưa rõ cha mẹ. Tìm theo tên hoặc quê.`,
            onSelect: () => {
              setRootMenu(false);
              go({ xem: "nhanh" });
            },
          },
          ...(restricted
            ? []
            : [
                {
                  key: "import-clan",
                  icon: <IconTree className="h-5 w-5" />,
                  title: t`Thêm từ gia phả của tôi`,
                  desc: t`Sao chép dòng họ công khai có sẵn trong app vào Đại gia phả, vẫn gắn với danh bạ dòng họ.`,
                  onSelect: () => {
                    setRootMenu(false);
                    setImportOpen(true);
                  },
                },
                {
                  key: "import-file",
                  icon: <IconUpload className="h-5 w-5" />,
                  title: t`Thêm từ file Excel / GEDCOM`,
                  desc: t`Đưa cả một nhánh từ bảng tính hoặc file gia phả của phần mềm khác vào cây.`,
                  onSelect: () => {
                    setRootMenu(false);
                    setFileOpen(true);
                  },
                },
                {
                  key: "new-branch",
                  icon: <IconPlus className="h-5 w-5" />,
                  title: t`Bắt đầu nhánh mới`,
                  desc: t`Nhập bản thân và các tổ tiên bạn biết; nhánh sẽ nằm dưới gốc chung.`,
                  onSelect: () => {
                    setRootMenu(false);
                    setAddAnchorId(null);
                    setAdding("branch");
                  },
                },
              ]),
        ]}
      />

      <PersonActionDialog
        open={!!menuPerson}
        name={menuPerson ? personDisplayName(menuPerson) : ""}
        subtitle={
          menuPerson
            ? `${menuPerson.birth_year ?? "?"} – ${menuPerson.death_year ?? "?"}`
            : null
        }
        onClose={() => setMenuId(null)}
        actions={
          menuPerson
            ? [
                {
                  key: "focus",
                  icon: <IconTree className="h-5 w-5" />,
                  title: t`Xem cây quanh người này`,
                  desc: t`Đặt người này làm trung tâm và tải các đời quanh họ.`,
                  onSelect: () => {
                    setMenuId(null);
                    go({ p: menuPerson.id });
                  },
                },
                ...(canExpand(menuPerson)
                  ? [
                      {
                        key: "expand",
                        icon: <IconPlus className="h-5 w-5" />,
                        title: expanded.includes(menuPerson.id)
                          ? t`Thu gọn nhánh này`
                          : t`Mở rộng nhánh này`,
                        desc: expanded.includes(menuPerson.id)
                          ? t`Ẩn phần đã mở thêm của người này, giữ nguyên cây đang xem.`
                          : t`Hiện thêm cha mẹ và con cháu của người này ngay trên cây đang xem (không đổi người trung tâm).`,
                        onSelect: () => {
                          const id = menuPerson.id;
                          setMenuId(null);
                          toggleExpand(id);
                        },
                      },
                    ]
                  : []),
                {
                  key: "view",
                  icon: <IconInfo className="h-5 w-5" />,
                  title: t`Xem thông tin`,
                  desc: t`Họ tên, năm sinh – mất, nơi sinh và nguồn.`,
                  onSelect: () => {
                    setMenuId(null);
                    setViewId(menuPerson.id);
                  },
                },
                ...(restricted
                  ? []
                  : [
                      {
                        key: "add",
                        icon: <IconPlus className="h-5 w-5" />,
                        title: t`Thêm người`,
                        desc: t`Thêm con, cha, mẹ hoặc vợ / chồng cho người này.`,
                        onSelect: () => {
                          setMenuId(null);
                          setAddAnchorId(menuPerson.id);
                          setAdding("anchor");
                        },
                      },
                    ]),
                ...(!restricted && menuPerson.mine && menuPerson.is_living && !menuPerson.claimed
                  ? [
                      {
                        key: "claim-code",
                        icon: <IconUserPlus className="h-5 w-5" />,
                        title: t`Tạo mã nhận hồ sơ`,
                        desc: t`Gửi mã riêng để người này xác nhận và tự quản lý hồ sơ của mình.`,
                        onSelect: () => {
                          const person = menuPerson;
                          setMenuId(null);
                          void (async () => {
                            try {
                              const code = await createClaimCode(person.id);
                              setClaimCode({ code, name: person.full_name });
                            } catch (err) {
                              toast.error(communityErrorText((err as Error).message));
                            }
                          })();
                        },
                      },
                    ]
                  : []),
              ]
            : []
        }
      />

      <DescentClaimDetails claim={selectedClaim} onClose={closeClaim}
        ancestorPath={(id) => `/dai-gia-pha?p=${id}&ct=${id}`} />
      <PersonViewPanel
        descentClaims={viewPerson && !viewPerson.hidden ? (
          <DescentClaimList claims={claims?.filter((claim) => claim.ancestor_id === viewPerson.id) ?? []}
            treePath="/dai-gia-pha" onOpen={() => setViewId(null)} />
        ) : undefined}
        person={
          viewPerson ? { ...viewPerson, role: roles?.[viewPerson.id] } : null
        }
        onSetRole={async (id, role) => {
          await run(
            async () => {
              await setRole(id, role);
              await qc.invalidateQueries({ queryKey: ["community", "roles"] });
            },
            t`Đã cập nhật vai trò.`,
          );
        }}
        myTier={myTier}
        restricted={restricted}
        onClose={() => setViewId(null)}
        onFocus={(id) => {
          setViewId(null);
          go({ p: id });
        }}
        onAdd={(p) => {
          setViewId(null);
          setAddAnchorId(p.id);
          setAdding("anchor");
        }}
        onEdit={(p) => {
          setViewId(null);
          setEditId(p.id);
        }}
        onReport={(p) => {
          setViewId(null);
          setReportTarget({ kind: "person", id: p.id, name: p.full_name });
        }}
        moderator={!!status.data?.moderator}
        onReportComment={(c, person) => {
          setViewId(null);
          setReportTarget({
            kind: "comment",
            id: c.id,
            name: t`Bình luận về ${person.full_name}`,
          });
        }}
        onOpenContributor={(id) => setContribId(id)}
        onMerge={(a, b) => {
          setViewId(null);
          setMergeFor({ a, b });
        }}
        onLink={(p) => {
          setViewId(null);
          setLinkFor(p);
        }}
        onOpenPerson={openPerson}
        onToggleLock={(p: CommunityPerson) =>
          run(
            () => setLock(p.id, !p.locked),
            p.locked ? t`Đã mở khoá.` : t`Đã khoá dữ kiện.`,
          )
        }
        onClaimCode={async (p) => {
          try {
            const code = await createClaimCode(p.id);
            setViewId(null);
            setClaimCode({ code, name: p.full_name });
          } catch (err) {
            toast.error(communityErrorText((err as Error).message));
          }
        }}
        onOwnerHide={(p) =>
          run(
            () => ownerHide(p.id, !p.hidden),
            p.hidden ? t`Đã hiện lại hồ sơ.` : t`Đã ẩn hồ sơ khỏi người khác.`,
          )
        }
      />

      <EditPersonPanel
        person={editPerson ?? null}
        role={(editPerson && roles?.[editPerson.id]) ?? null}
        canSetRole={canSetRole}
        needReason={!!editPerson && editPerson.mine !== true}
        onClose={() => setEditId(null)}
        onSaved={refresh}
      />

      <RedeemClaimPanel
        open={claimOpen}
        onClose={() => setClaimOpen(false)}
        onClaimed={(id) => {
          refresh();
          go({ p: id, xem: "cay" });
        }}
      />

      <ClaimCodePanel
        code={claimCode?.code ?? null}
        name={claimCode?.name ?? ""}
        onClose={() => setClaimCode(null)}
      />

      <MergePanel
        a={mergeFor?.a ?? null}
        b={mergeFor?.b ?? null}
        onClose={() => setMergeFor(null)}
        onDone={(keepId) => {
          refresh();
          openPerson(keepId);
        }}
      />

      <LinkPanel
        person={linkFor}
        onClose={() => setLinkFor(null)}
        onDone={refresh}
      />

      <ReportPanel
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onDone={refresh}
      />

      <ContributorPanel
        publicId={contribId}
        onClose={() => setContribId(null)}
        onOpenPerson={(id) => {
          setContribId(null);
          openPerson(id);
        }}
      />

      <ModerationPanel item={modItem} onClose={() => setModItem(null)} />

      <AddPersonPanel
        open={adding !== null}
        canSetRole={canSetRole}
        canAddLiving={myTier !== "new"}
        anchor={
          adding === "anchor" && addAnchor
            ? { id: addAnchor.id, name: addAnchor.full_name }
            : null
        }
        onClose={() => setAdding(null)}
        onAdded={(id) => {
          qc.invalidateQueries({ queryKey: ["community"] });
          if (adding === "branch") go({ p: id, xem: "cay" });
        }}
      />
    </div>
  );
}

/** Khối "Tài khoản của bạn" trong ngăn kéo Tuỳ chọn: bậc, hạn mức hôm nay, còn thiếu gì để lên bậc, nhận hồ sơ. */
