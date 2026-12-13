import { useAuth } from "@/hooks/useAuth";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { COMMUNITY_QUERY } from "./queryOptions";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { EmptyState } from "@/components/EmptyState";
import { FabGroup } from "@/components/FabGroup";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { ReplayLink } from "@/components/onboarding/ReplayLink";
import { COMMUNITY_REPLAY_PARAM } from "@/lib/daiGiaPhaAccess";
import { useOnboarding } from "@/lib/onboarding/useOnboarding";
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
  IconUser,
  IconUserPlus,
  IconUsers,
  IconX,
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
  getStatus,
  getWindow,
  ownerHide,
  setLock,
  getRoles,
  setRole,
  getBranchHeads,
  getEras,
  getRoot,
  importClan,
} from "./api";
import { CommunityChart } from "./CommunityChart";
import { CommunityPeople } from "./CommunityPeople";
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
import { communityOnboarding } from "./onboarding";
import { LinkPanel } from "./LinkPanel";
import { LinkProposalsList } from "./LinkProposalsList";
import { MergePanel } from "./MergePanel";
import { NotificationsList } from "./NotificationsList";
import { ReportPanel, type ReportTarget } from "./ReportPanel";
import {
  hiddenChildren,
  hiddenParents,
  mergeF3,
  isEraId,
  mergeWindows,
  rootEraData,
  eraLegend,
  eraColor,
  rootViewData,
  toF3,
  VIRTUAL_ROOT_ID,
  virtualRootData,
} from "./toF3";
import {
  type CommunityPerson,
  type CommunityWindow,
  type DuplicateCandidate,
  type FeedFilter,
  type ListGender,
  type ListSort,
  type ModQueueItem,
} from "./types";

const VIEW_LABEL: Record<ViewMode, string> = {
  cay: "Cây",
  danhba: "Danh bạ",
  nhanh: "Các nhánh",
  hoatdong: "Bảng hoạt động",
  thongbao: "Thông báo",
  xuly: "Hàng chờ xử lý",
};

const RULES = [
  "Chỉ ghi điều mình biết hoặc có nguồn. Không bịa quan hệ, không tự nhận dòng dõi để nổi.",
  "Ngày sinh / mất và quan hệ cha mẹ – con nên có nguồn (gia phả giấy, bia mộ, lời kể của ai). Không có nguồn sẽ hiện “chưa kiểm chứng”.",
  "Người còn sống: chỉ thêm khi bạn là người thân và có thể liên lạc để họ nhận hồ sơ của mình. Không đăng thông tin hay ảnh của trẻ em.",
  "Không nội dung xúc phạm, quảng cáo, liên kết rác, thông tin liên lạc cá nhân.",
  "Không phá: không xoá hàng loạt, không sửa ngược đi sửa lại, không gộp bừa.",
];

const LOADING = (
  <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
    Đang tải…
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
  const { view, center, q, gender, sort, activeCount, depth, patch } =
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

  const status = useQuery({
    queryKey: ["community", "status"],
    queryFn: getStatus,
    ...COMMUNITY_QUERY,
  });
  // XEM: ai cũng được (kể cả khách chưa đăng nhập). GHI (thêm / sửa / xoá / báo cáo / bình luận): cần tài khoản đã được
  // mở, đã đồng ý luật và không bị giới hạn — server vẫn là nơi quyết định, đây chỉ là gợi ý cho giao diện.
  const ready = !!status.data;
  const signedIn = !!status.data?.signed_in;
  const mayWrite =
    signedIn &&
    !!status.data?.allowed &&
    !!status.data?.rules_accepted &&
    !status.data?.restricted_until;

  const onboarding = useOnboarding(communityOnboarding);
  const { start, shouldAutoOpen } = onboarding;
  const prompted = useRef(false);
  const replay = sp.get(COMMUNITY_REPLAY_PARAM) === "1";

  useEffect(() => {
    if (status.isLoading) return;
    if (replay) {
      prompted.current = true;
      start();
      const params = new URLSearchParams(sp);
      params.delete(COMMUNITY_REPLAY_PARAM);
      setSp(params, { replace: true });
    } else if (
      shouldAutoOpen &&
      !prompted.current &&
      !center &&
      view === "cay"
    ) {
      prompted.current = true;
      start();
    }
  }, [
    center,
    replay,
    setSp,
    shouldAutoOpen,
    sp,
    start,
    status.isLoading,
    view,
  ]);

  function startOnboarding() {
    prompted.current = true;
    start();
  }

  // Cây mặc định: gốc chung + các nhánh nối vào gốc (một trang đầu; còn lại xem ở danh sách).
  const heads = useQuery({
    queryKey: ["community", "root-heads"],
    queryFn: () =>
      getBranchHeads({
        query: "",
        limit: 24,
        offset: 0,
        gender: "",
        sort: "moi",
      }),
    enabled: ready && !center && view === "cay" && !q.trim(),
    ...COMMUNITY_QUERY,
  });

  // Gốc thật của cây (cặp Lạc Long Quân + Âu Cơ): chưa đặt thì dùng nút "Gốc chung" ảo như trước.
  const rootQ = useQuery({
    queryKey: ["community", "root"],
    queryFn: getRoot,
    enabled: ready,
    ...COMMUNITY_QUERY,
  });
  const rootId = rootQ.data ?? null;
  const onRootView = !center && view === "cay" && !q.trim();
  const rootWin = useQuery({
    queryKey: ["community", "window", rootId, "root", tiers],
    queryFn: () => getWindow(rootId!, 1, tiers, 300),
    enabled: ready && !!rootId && onRootView,
    ...COMMUNITY_QUERY,
  });

  // Trục thời đại của cây mặc định: mỗi triều / dòng họ một hàng, theo thứ tự thời gian.
  const eras = useQuery({
    queryKey: ["community", "eras"],
    queryFn: () => getEras(12),
    enabled: ready && !!rootId && onRootView,
    ...COMMUNITY_QUERY,
  });

  const roles = useQuery({
    queryKey: ["community", "roles", user?.id ?? null],
    queryFn: getRoles,
    enabled: ready,
    ...COMMUNITY_QUERY,
    staleTime: 5 * 60_000,
  }).data;

  const win = useQuery({
    queryKey: ["community", "window", center, tiers],
    queryFn: () => getWindow(center!, tiers, tiers, 300),
    enabled: ready && !!center,
    ...COMMUNITY_QUERY,
  });
  // "Mở rộng nhánh": các nút đã mở rộng tại chỗ trên cây đang xem (không đổi tâm). Mỗi nút tải thêm một cửa sổ nhỏ rồi gộp vào.
  const [expanded, setExpanded] = useState<string[]>([]);
  useEffect(() => setExpanded([]), [center, view]);
  const expandQs = useQueries({
    queries: expanded.map((id) => ({
      queryKey: ["community", "window", id, "expand"],
      queryFn: () => getWindow(id, 1, 2, 300),
      enabled: ready,
      ...COMMUNITY_QUERY,
    })),
  });
  const expandKey = expandQs.map((x) => x.dataUpdatedAt).join(",");
  const extraWins = useMemo(
    () => expandQs.map((x) => x.data).filter((d): d is CommunityWindow => !!d),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expandKey],
  );
  const viewWin = useMemo(() => {
    if (win.data)
      return mergeWindows([win.data, ...extraWins], win.data.center);
    if (rootWin.data)
      return mergeWindows([rootWin.data, ...extraWins], rootWin.data.center);
    return extraWins.length ? mergeWindows(extraWins) : undefined;
  }, [win.data, rootWin.data, extraWins]);
  const f3 = useMemo(
    () => (viewWin && win.data ? toF3(viewWin) : []),
    [viewWin, win.data],
  );
  const legend = useMemo(
    () => (eras.data && !win.data ? eraLegend(eras.data) : undefined),
    [eras.data, win.data],
  );
  const rootData = useMemo(() => {
    if (rootId && viewWin && !win.data) {
      // Có người gốc + dữ liệu thời đại: các nhánh độc lập xếp theo trục thời gian (không còn cùng hàng với Hùng Vương).
      if (eras.data && eras.data.length > 0)
        return rootEraData(viewWin, rootId, eras.data);
      if (eras.isLoading) return toF3(viewWin);
      return rootViewData(
        viewWin,
        rootId,
        heads.data?.items ?? [],
        heads.data?.total ?? 0,
      );
    }
    const base = virtualRootData(
      heads.data?.items ?? [],
      heads.data?.total ?? 0,
    );
    return viewWin && !win.data ? mergeF3(base, toF3(viewWin)) : base;
  }, [rootId, heads.data, eras.data, eras.isLoading, viewWin, win.data]);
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
    for (const k of ["q", "gt", "xep", "tl", "trang", "hd"]) n.delete(k);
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

  function go(
    next: { p?: string | null; xem?: ViewMode; q?: string | null },
    { explicitTreeView = false } = {},
  ) {
    const n = new URLSearchParams(sp);
    if (next.p === null) n.delete("p");
    else if (next.p) n.set("p", next.p);
    if (next.q === null) n.delete("q");
    else if (next.q !== undefined) n.set("q", next.q);
    if (next.xem) {
      if (next.xem === "cay" && !explicitTreeView) n.delete("xem");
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
    cay: "Một cây gia phả chung của người Việt, bắt đầu từ Lạc Long Quân – Âu Cơ. Ai cũng xem được; có tài khoản thì thêm nhánh của mình. Bản thử nghiệm.",
    danhba: "Danh sách mọi người trong Đại gia phả với tìm kiếm và lọc.",
    nhanh:
      "Người đầu nhánh (chưa rõ cha mẹ), treo dưới gốc chung bằng nét đứt.",
    hoatdong: "Ai vừa thêm hoặc sửa gì trong Đại gia phả.",
    thongbao: "Thông báo riêng của bạn và các đề xuất nối đang chờ duyệt.",
    xuly: "Nội dung bị báo cáo hoặc tự ẩn, chờ người điều hành xử lý.",
  };
  const header = (
    <PageHeader
      icon={VIEW_ICON[view]}
      title={view === "cay" ? "Đại gia phả" : VIEW_LABEL[view]}
      description={VIEW_DESC[view]}
      actions={
        !status.isLoading && <ReplayLink iconOnly start={startOnboarding} />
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
  const searchable = view === "cay" || view === "danhba" || view === "nhanh";
  const hasOptions =
    view === "cay" ||
    view === "danhba" ||
    view === "nhanh" ||
    view === "hoatdong";
  const optionsNode =
    view === "cay" ? (
      // Cùng bộ tuỳ chọn với cây 2D (số đời, hướng, nền, khung, kiểu thẻ, màu, ảnh, font, avatar); KHÔNG có phần xuất sổ / ảnh / PDF.
      <div className="flex flex-col gap-4">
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
        {legend && legend.length > 0 && (
          <section className="space-y-2" aria-label="Thời đại">
            <h3 className="text-sm font-medium">Thời đại</h3>
            <p className="text-xs text-muted-foreground">
              Màu góc thẻ = thời đại. Bấm để nhảy tới nhánh đầu của thời đó.
            </p>
            <div className="flex flex-col gap-1">
              {legend.map((e) => (
                <button
                  key={e.idx}
                  type="button"
                  onClick={() => go({ p: e.headId })}
                  className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-sm hover:border-primary hover:bg-muted/40"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ background: eraColor(e.idx) }}
                  />
                  <span className="min-w-0 flex-1 truncate">{e.name}</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    ) : (
      <div className="flex flex-col gap-4">
        {(view === "danhba" || view === "nhanh") && (
          <>
            <OptionSelect<ListGender>
              id="ct-f-gender"
              label="Giới tính"
              ariaLabel="Lọc theo giới tính"
              icon={<IconUser className="h-4 w-4" />}
              value={gender}
              onChange={(v) => patch({ gt: v || null, trang: null })}
              options={[
                { value: "", label: "Tất cả" },
                { value: "M", label: "Nam" },
                { value: "F", label: "Nữ" },
              ]}
            />
            <OptionSelect<ListSort>
              id="ct-f-sort"
              label="Sắp xếp"
              ariaLabel="Sắp xếp danh sách"
              icon={<IconSliders className="h-4 w-4" />}
              value={sort}
              onChange={(v) => patch({ xep: v, trang: null })}
              options={[
                { value: "ten", label: "Theo tên" },
                { value: "moi", label: "Mới thêm gần đây" },
              ]}
            />
          </>
        )}
        {view === "hoatdong" && (
          <OptionSelect<FeedFilter>
            id="ct-f-feed"
            label="Hiện hoạt động của"
            ariaLabel="Lọc bảng hoạt động"
            icon={<IconSliders className="h-4 w-4" />}
            value={feedFilter}
            onChange={(v) => patch({ hd: v === "tat" ? null : v })}
            options={[
              { value: "tat", label: "Tất cả mọi người" },
              { value: "nhanh", label: "Nhánh đang xem" },
              { value: "toi", label: "Chỉ của tôi" },
            ]}
          />
        )}
      </div>
    );
  const searchBox = (toggle: React.ReactNode) => (
    <SearchInput
      label="Tìm và chọn người trong Đại gia phả"
      placeholder={
        view === "cay" && hasCenter
          ? `Đang xem quanh: ${centerPerson!.full_name}`
          : "Tìm theo tên…"
      }
      value={q}
      onChange={(e) => patch({ q: e.target.value, trang: null })}
      className={view === "cay" && hasCenter ? "pr-20" : undefined}
      rightSlot={
        <span className="flex items-center gap-0.5">
          {view === "cay" && hasCenter && !q && (
            <button
              type="button"
              onClick={() => go({ p: null })}
              aria-label="Bỏ chọn người đang xem"
              title="Bỏ chọn"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
            >
              <IconX className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={refresh}
            aria-label="Làm mới"
            title="Làm mới"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
          >
            <IconRefresh className="h-4 w-4" />
          </button>
          {toggle}
        </span>
      }
    />
  );

  return (
    <div className="space-y-3">
      {header}
      <OnboardingFlow
        flow={communityOnboarding}
        controller={onboarding}
        context={{
          ownerId: user?.id,
          signedIn: signedIn || !!user,
          mayWrite,
          go: (next) => go(next, { explicitTreeView: true }),
          openAdd: () => {
            go({ p: null, xem: "cay", q: null }, { explicitTreeView: true });
            setAddMenuOpen(mayWrite);
            if (!mayWrite)
              requestAnimationFrame(() =>
                document.getElementById("dgp-write-notice")?.focus(),
              );
          },
          importClan: async (id) => {
            try {
              const result = await importClan(id);
              toast.success(
                result.imported > 0
                  ? `Đã thêm ${result.imported} người vào Đại gia phả.`
                  : "Không có người mới để thêm.",
              );
              void refresh();
            } catch (err) {
              throw new Error(communityErrorText((err as Error).message));
            }
          },
        }}
      />
      {!signedIn && (
        <Callout
          tone="info"
          title="Bạn đang xem với tư cách khách"
          action={
            <Button size="sm" asChild>
              <Link to="/login?next=/dai-gia-pha">
                <IconLogIn className="mr-1.5 h-4 w-4" />
                Đăng nhập
              </Link>
            </Button>
          }
        >
          Ai cũng xem được cây. Muốn thêm, sửa hoặc xoá, bạn cần đăng nhập.
          Người còn sống và nội dung bị ẩn không hiện với khách.
        </Callout>
      )}
      {signedIn && !status.data?.allowed && (
        <Callout
          id="dgp-write-notice"
          tabIndex={-1}
          tone="info"
          title="Đại gia phả đang thử nghiệm kín"
        >
          Bạn xem được cây, nhưng tài khoản chưa nằm trong nhóm thử nên chưa
          thêm hoặc sửa được.
        </Callout>
      )}
      {signedIn && !!status.data?.allowed && !status.data.rules_accepted && (
        <section
          id="dgp-write-notice"
          tabIndex={-1}
          className="space-y-3 rounded-xl border bg-card p-4 shadow-sm"
        >
          <h2 className="text-base font-semibold">Luật của Đại gia phả</h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm">
            {RULES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
          <p className="text-xs text-muted-foreground">
            Nội dung bạn thêm thuộc về cộng đồng. Nội dung vi phạm luật có thể
            bị ẩn. Bạn đồng ý luật để bắt đầu thêm hoặc sửa; xem thì không cần.
          </p>
          <Button
            size="sm"
            onClick={() => accept.mutate()}
            disabled={accept.isPending}
          >
            <IconCheck className="mr-1.5 h-4 w-4" />
            Tôi đã đọc và đồng ý
          </Button>
        </section>
      )}
      {/* Cách xem (Cây / Danh bạ / Các nhánh / …) đã chuyển ra menu trái, nhóm "Đại gia phả". Ngăn kéo "Tuỳ chọn" chỉ hiện
          tuỳ chọn của cách xem đang chọn; cách xem không có tuỳ chọn thì không có nút. */}
      {searchable && hasOptions && (
        <CollapsibleFilters
          title={`Tuỳ chọn · ${VIEW_LABEL[view]}`}
          activeCount={view === "cay" ? 0 : activeCount}
          onReset={() => patch({ gt: null, xep: null, trang: null, hd: null })}
          search={searchBox}
        >
          {optionsNode}
        </CollapsibleFilters>
      )}
      {searchable && !hasOptions && searchBox(null)}
      {!searchable && hasOptions && (
        <CollapsibleFilters
          title={`Tuỳ chọn · ${VIEW_LABEL[view]}`}
          activeCount={activeCount}
          onReset={() => patch({ hd: null })}
        >
          {optionsNode}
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
                roles={roles}
                data={rootData}
                legend={legend}
                focal={rootId && viewWin ? rootId : VIRTUAL_ROOT_ID}
                onPick={(id) => {
                  // Nút thời đại là nút ảo (trục thời gian): không phải người, không có menu.
                  if (isEraId(id)) return;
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
              title="Không mở được người này"
              description={communityErrorText((win.error as Error).message)}
              primary={{
                label: "Về danh sách",
                onClick: () => go({ p: null }),
              }}
            />
          )}
          {center && win.data && (
            <div className="space-y-2">
              <CommunityChart
                prefs={prefs}
                orientation={orientation}
                roles={roles}
                data={f3}
                focal={win.data.center}
                onPick={(id) => setMenuId(id)}
              />
              {win.data.truncated && (
                <p className="text-xs text-muted-foreground">
                  Cây rất lớn nên chỉ hiện một phần.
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
          <LinkProposalsList onOpenPerson={openPerson} hideWhenEmpty />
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
          title="Tài khoản của bạn đang bị giới hạn"
        >
          Bạn chỉ xem được cây, chưa thêm hoặc báo cáo được đến{" "}
          {new Date(status.data!.restricted_until!).toLocaleDateString("vi-VN")}
          .
        </Callout>
      )}

      {!restricted && (
        <FabGroup
          label="Thêm vào Đại gia phả"
          open={addMenuOpen}
          onOpenChange={setAddMenuOpen}
          actions={[
            {
              label: hasCenter ? "Thêm người" : "Bắt đầu nhánh mới",
              icon: <IconUserPlus />,
              onClick: () => {
                setAddAnchorId(hasCenter ? centerPerson!.id : null);
                setAdding(hasCenter ? "anchor" : "branch");
              },
            },
            {
              label: "Thêm từ gia phả của tôi",
              icon: <IconTree />,
              onClick: () => setImportOpen(true),
            },
          ]}
        />
      )}

      <ImportClanPanel
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onDone={refresh}
      />

      <PersonActionDialog
        open={rootMenu}
        name="Gốc chung của cây"
        subtitle="Mọi nhánh trong cây đều bắt đầu từ đây"
        onClose={() => setRootMenu(false)}
        actions={[
          {
            key: "branches",
            icon: <IconTree className="h-5 w-5" />,
            title: "Xem danh sách các nhánh",
            desc: "Mỗi nhánh bắt đầu từ một người chưa rõ cha mẹ. Tìm theo tên hoặc quê.",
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
                  title: "Thêm từ gia phả của tôi",
                  desc: "Sao chép dòng họ công khai có sẵn trong app vào Đại gia phả, vẫn gắn với danh bạ dòng họ.",
                  onSelect: () => {
                    setRootMenu(false);
                    setImportOpen(true);
                  },
                },
                {
                  key: "new-branch",
                  icon: <IconPlus className="h-5 w-5" />,
                  title: "Bắt đầu nhánh mới",
                  desc: "Nhập bản thân và các tổ tiên bạn biết; nhánh sẽ nằm dưới gốc chung.",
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
        name={menuPerson?.full_name ?? ""}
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
                  title: "Xem cây quanh người này",
                  desc: "Đặt người này làm trung tâm và tải các đời quanh họ.",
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
                          ? "Thu gọn nhánh này"
                          : "Mở rộng nhánh này",
                        desc: expanded.includes(menuPerson.id)
                          ? "Ẩn phần đã mở thêm của người này, giữ nguyên cây đang xem."
                          : "Hiện thêm cha mẹ và con cháu của người này ngay trên cây đang xem (không đổi người trung tâm).",
                        onSelect: () => {
                          const id = menuPerson.id;
                          setMenuId(null);
                          setExpanded((cur) =>
                            cur.includes(id)
                              ? cur.filter((x) => x !== id)
                              : [...cur, id],
                          );
                        },
                      },
                    ]
                  : []),
                {
                  key: "view",
                  icon: <IconInfo className="h-5 w-5" />,
                  title: "Xem thông tin",
                  desc: "Họ tên, năm sinh – mất, nơi sinh và nguồn.",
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
                        title: "Thêm người",
                        desc: "Thêm con, cha, mẹ hoặc vợ / chồng cho người này.",
                        onSelect: () => {
                          setMenuId(null);
                          setAddAnchorId(menuPerson.id);
                          setAdding("anchor");
                        },
                      },
                    ]),
              ]
            : []
        }
      />

      <PersonViewPanel
        person={
          viewPerson ? { ...viewPerson, role: roles?.[viewPerson.id] } : null
        }
        onSetRole={async (id, role) => {
          await run(async () => {
            await setRole(id, role);
            await qc.invalidateQueries({ queryKey: ["community", "roles"] });
          }, "Đã cập nhật vai trò.");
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
            name: `Bình luận về ${person.full_name}`,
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
            p.locked ? "Đã mở khoá." : "Đã khoá dữ kiện.",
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
            p.hidden ? "Đã hiện lại hồ sơ." : "Đã ẩn hồ sơ khỏi người khác.",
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
