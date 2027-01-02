import { PAGE_GUIDE_FRAME } from "@/components/pageGuideLayout";
import { PageHeader } from "@/components/PageHeader";
import { PageGuide } from "@/components/PageGuide";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { FilterDrawer } from "@/components/FilterDrawer";
import { PersonAvatar } from "@/components/PersonAvatar";
import { FilterableSelect } from "@/components/FilterableSelect";
import { IconPlus, IconSliders, IconTree, IconUser } from "@/components/icons";
import { PersonRoleChip } from "@/components/PersonRoleChip";
import { PersonActionDialog } from "@/components/tree/PersonActionDialog";
import { TreeOptionsPanel } from "@/components/tree/TreeOptionsPanel";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { SITE_PAGE_PATH, sitePagePath } from "@/lib/siteSections";
import { ClanSiteLayout } from "@/pages/site/ClanSiteLayout";
import { SiteProvider, type SiteCtx } from "@/pages/site/siteContext";
import { useTreeOrientation } from "@/lib/tree/useTreeOrientation";
import { useTreeViewPrefs } from "@/lib/tree/viewPrefs";

import { communityErrorText, getRoles, getWindow, searchPeople } from "./api";
import { DescentClaimDetails, DescentClaimList } from "./DescentClaimDetails";
import { descentProfilePath } from "./descentClaims";
import { CommunityChart } from "./CommunityChart";
import { personDisplayName } from "./displayText";
import { EraLegendList } from "./EraLegendList";
import { DEFAULT_TREE_DEPTH, useCommunityState } from "./listState";
import { COMMUNITY_QUERY, descentClaimsQuery } from "./queryOptions";
import { ShareLinkButton } from "./ShareLinkButton";
import { COMMUNITY_SHARE_PATH as BASE } from "./shareLink";
import {
  ERA_PREFIX,
  hiddenChildren,
  hiddenParents,
  isEraId,
  VIRTUAL_ROOT_ID,
} from "./toF3";
import type { CommunityPerson } from "./types";
import { useCommunityTree } from "./useCommunityTree";

const NOTE = "p-8 text-center text-muted-foreground";

/**
 * `/xem/dai-gia-pha/*`: bản CHỈ XEM của Đại gia phả, dùng khung của trang chia sẻ dòng họ, còn cây vẽ y như trong app. Không đăng
 * nhập, không thêm sửa; mở cho mọi người kể cả khi trang Đại gia phả còn giới hạn.
 */
export default function CommunityShareRoot() {
  const title = t`Đại gia phả`;
  const ctx: SiteCtx = {
    base: BASE,
    access: { clanId: "" },
    // Khung trang chỉ cần tên; cây và hồ sơ tự tải dữ liệu riêng của Đại gia phả.
    data: {
      clan_id: "",
      clan_name: title,
      root_person_id: null,
      scope: "tree_view",
      generation_offset: 0,
      persons: [],
      families: [],
    },
    sections: [],
    canContribute: false,
    focus: "tree",
    pageTitle: title,
    tagline: t`Một cây gia phả chung của người Việt, bắt đầu từ Lạc Long Quân – Âu Cơ.`,
  };
  return (
    <SiteProvider value={ctx}>
      <ClanSiteLayout pageGuide>
        <Routes>
          <Route index element={<ShareTreePage />} />
          <Route path={SITE_PAGE_PATH.tree} element={<ShareTreePage />} />
          <Route
            path={`${SITE_PAGE_PATH.person}/:personId`}
            element={<SharePersonPage />}
          />
          <Route path="*" element={<Navigate to={BASE} replace />} />
        </Routes>
      </ClanSiteLayout>
    </SiteProvider>
  );
}

function Failed({ message }: { message: string }) {
  return (
    <div className="space-y-3 p-8 text-center">
      <p className="text-muted-foreground">{communityErrorText(message)}</p>
      <Button asChild variant="outline">
        <Link to={BASE} reloadDocument>
          <Trans>Về đầu cây</Trans>
        </Link>
      </Button>
    </div>
  );
}

function ShareTreePage() {
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const { center, depth, patch } = useCommunityState();
  const prefs = useTreeViewPrefs();
  const [orientation, setOrientation] = useTreeOrientation();
  const tiers = depth === 0 ? 8 : Math.min(8, depth - 1);
  const {
    claims,
    rootQ,
    rootId,
    rootWin,
    win,
    viewWin,
    legend,
    f3,
    rootData,
    expanded,
    toggleExpand,
  } = useCommunityTree({
    center,
    view: "cay",
    onRootView: !center,
    tiers,
    enabled: true,
  });
  const roles = useQuery({
    queryKey: ["community", "roles"],
    queryFn: getRoles,
    ...COMMUNITY_QUERY,
  }).data;

  const [query, setQuery] = useState("");
  const found = useQuery({
    queryKey: ["community", "list", "share", query],
    queryFn: () =>
      searchPeople({ query, limit: 20, offset: 0, gender: "", sort: "ten" }),
    enabled: query.trim().length > 0,
    placeholderData: keepPreviousData,
    ...COMMUNITY_QUERY,
  });

  const [showOpts, setShowOpts] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  const failed = center ? win : rootQ.isError ? rootQ : rootWin;
  if (failed.isError)
    return <Failed message={(failed.error as Error).message} />;
  if (center ? !win.data : rootQ.isLoading || (!!rootId && !viewWin))
    return <p className={NOTE}>{t`Đang tải…`}</p>;

  const go = (id: string) => {
    const next = new URLSearchParams(sp);
    next.set("p", id);
    setSp(next);
  };
  const options = (query.trim() ? (found.data?.items ?? []) : []).map((x) => ({
    value: x.id,
    label: personDisplayName(x),
    description: x.birth_year ? t`sinh ${x.birth_year}` : undefined,
    leading: (size: number) => <PersonAvatar gender={x.gender} size={size} />,
  }));
  const focalId = center ?? rootId;
  const focal = viewWin?.persons.find((x) => x.id === focalId);
  const current = focal
    ? { value: focal.id, label: personDisplayName(focal), leading: (size: number) => <PersonAvatar gender={focal.gender} size={size} /> }
    : null;
  const menuPerson = viewWin?.persons.find((x) => x.id === menuId);
  const canExpand =
    !!menuPerson &&
    !!viewWin &&
    (expanded.includes(menuPerson.id) ||
      hiddenChildren(viewWin, menuPerson) + hiddenParents(viewWin, menuPerson) >
        0);
  const profile = (id: string) => navigate(sitePagePath(BASE, "person", id));
  // Thẻ không có trên cây đang tải (đầu nhánh treo dưới gốc) thì không có việc mở rộng: đi thẳng tới cây quanh họ.
  const pick = (id: string) => {
    if (isEraId(id) || id === VIRTUAL_ROOT_ID) return;
    if (viewWin?.persons.some((x) => x.id === id)) setMenuId(id);
    else go(id);
  };

  return (
    <div className="flex flex-col">
      <div className={`container max-w-6xl pt-3 ${PAGE_GUIDE_FRAME}`}>
        <PageHeader
          icon={<IconTree />}
          title={t`Đại gia phả`}
          description={t`Xem cây gia phả chung và các hồ sơ được chia sẻ.`}
          helpLink={<PageGuide page="community-share" />}
        />
      </div>
      <div className={`container flex max-w-6xl items-center gap-2 py-3 ${PAGE_GUIDE_FRAME}`}>
        <div className="min-w-0 flex-1">
          <FilterableSelect
            id="share-focal"
            required
            icon={<IconUser />}
            value={current?.value ?? ""}
            onChange={(v) => v && go(v)}
            options={
              current && !options.some((o) => o.value === current.value)
                ? [current, ...options]
                : options
            }
            onQueryChange={setQuery}
            emptyLabel={t`Chọn người làm trung tâm`}
            filterPlaceholder={t`Gõ tên để tìm (không cần dấu)`}
            filterLabel={t`Tìm người làm trung tâm`}
            className="h-10 pr-[4.25rem] text-sm"
            rightSlot={
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-hover"
                onClick={() => setShowOpts(true)}
                aria-haspopup="dialog"
                aria-expanded={showOpts}
                aria-label={t`Tuỳ chọn cây`}
                title={t`Tuỳ chọn`}
              >
                <IconSliders className="h-4 w-4" />
              </button>
            }
          />
        </div>
        {center && (
          <Button asChild size="sm" variant="outline" className="shrink-0 px-3">
            <Link to={BASE} aria-label={t`Về đầu cây`} title={t`Về đầu cây`}>
              <IconTree className="h-4 w-4 sm:mr-1.5" />
              <span className="hidden sm:inline">
                <Trans>Về đầu cây</Trans>
              </span>
            </Link>
          </Button>
        )}
        <ShareLinkButton
          personId={center}
          name={center && focal ? personDisplayName(focal) : undefined}
          compact
        />
      </div>

      <div className={`container max-w-6xl pb-3 ${PAGE_GUIDE_FRAME}`}>
        <CommunityChart
          prefs={prefs}
          orientation={orientation}
          roles={roles}
          data={center ? f3 : rootData}
          legend={center ? undefined : legend}
          claims={center ? undefined : claims}
          focal={center ?? (rootId && viewWin ? rootId : VIRTUAL_ROOT_ID)}
          onPick={(id) => {
            const claim = claims?.find((item) => id === ERA_PREFIX + item.clan_id);
            if (claim) setSp(descentProfilePath(claim.clan_id).slice(1));
            else pick(id);
          }}
          expanded={expanded}
          onExpand={toggleExpand}
          heightClass="h-[calc(100dvh-9.5rem)] min-h-[28rem]"
        />
        {center && win.data?.truncated && (
          <p className="pt-2 text-xs text-muted-foreground">
            <Trans>Cây rất lớn nên chỉ hiện một phần.</Trans>
          </p>
        )}
      </div>

      <DescentClaimDetails
        claim={claims?.find((claim) => claim.clan_id === sp.get("dong-ho"))}
        ancestorPath={(id) => sitePagePath(BASE, "person", id)}
        onClose={() => {
          const next = new URLSearchParams(sp);
          next.delete("dong-ho");
          setSp(next, { replace: true });
        }}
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
                  key: "profile",
                  icon: <IconUser />,
                  title: t`Xem hồ sơ`,
                  desc: t`Họ tên, năm sinh – mất, nơi sinh và nguồn.`,
                  onSelect: () => profile(menuPerson.id),
                },
                {
                  key: "focus",
                  icon: <IconTree />,
                  title: t`Xem cây quanh người này`,
                  desc: t`Đặt người này làm trung tâm và tải các đời quanh họ.`,
                  onSelect: () => go(menuPerson.id),
                },
                ...(canExpand
                  ? [
                      {
                        key: "expand",
                        icon: <IconPlus />,
                        title: expanded.includes(menuPerson.id)
                          ? t`Thu gọn nhánh này`
                          : t`Mở rộng nhánh này`,
                        desc: expanded.includes(menuPerson.id)
                          ? t`Ẩn phần đã mở thêm của người này, giữ nguyên cây đang xem.`
                          : t`Hiện thêm cha mẹ và con cháu của người này ngay trên cây đang xem (không đổi người trung tâm).`,
                        onSelect: () => toggleExpand(menuPerson.id),
                      },
                    ]
                  : []),
              ]
            : []
        }
      />

      <FilterDrawer
        open={showOpts}
        onClose={() => setShowOpts(false)}
        title={t`Tuỳ chọn cây`} subtitle={t`Chỉnh cách xem cây.`}
        presentation="popover"
      >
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
          <EraLegendList
            legend={center ? undefined : legend}
            onPick={(id) => {
              setShowOpts(false);
              go(id);
            }}
          />
        </div>
      </FilterDrawer>
    </div>
  );
}

function SharePersonPage() {
  const { personId = "" } = useParams();
  const { user } = useAuth();
  const claims = useQuery(descentClaimsQuery(user?.id));
  const win = useQuery({
    queryKey: ["community", "window", personId, "share-person"],
    queryFn: () => getWindow(personId, 1, 1, 300),
    ...COMMUNITY_QUERY,
  });
  const roles = useQuery({
    queryKey: ["community", "roles"],
    queryFn: getRoles,
    ...COMMUNITY_QUERY,
  });

  if (win.isError) return <Failed message={(win.error as Error).message} />;
  if (!win.data) return <p className={NOTE}>{t`Đang tải…`}</p>;
  const w = win.data;
  const person = w.persons.find((x) => x.id === personId);
  if (!person) return <Failed message="community_person_missing" />;

  const pick = (ids: string[]) =>
    ids
      .map((id) => w.persons.find((x) => x.id === id))
      .filter((x): x is CommunityPerson => !!x);
  const groups = [
    {
      label: t`Cha mẹ`,
      people: pick(
        w.parents
          .filter((l) => l.child_id === personId)
          .map((l) => l.parent_id),
      ),
    },
    {
      label: t`Vợ / chồng`,
      people: pick(
        w.spouses
          .filter((s) => s.a_id === personId || s.b_id === personId)
          .map((s) => (s.a_id === personId ? s.b_id : s.a_id)),
      ),
    },
    {
      label: t`Con`,
      people: pick(
        w.parents
          .filter((l) => l.parent_id === personId)
          .map((l) => l.child_id),
      ),
    },
  ];
  const name = personDisplayName(person);
  const facts = [
    { label: t`Giới tính`, value: person.gender === "M" ? t`Nam` : t`Nữ` },
    { label: t`Năm sinh`, value: person.birth_year },
    { label: t`Năm mất`, value: person.death_year },
    { label: t`Nơi sinh`, value: person.birth_place },
    { label: t`Nguồn`, value: person.source },
  ].filter((f) => f.value != null && f.value !== "");

  return (
    <div className={`container max-w-3xl space-y-5 py-6 ${PAGE_GUIDE_FRAME}`}>
      <div className="space-y-2">
        <PageHeader
          icon={<IconUser />}
          title={name}
          description={t`Hồ sơ trong Đại gia phả.`}
          helpLink={<PageGuide page="community-person" />}
        />
        <PersonRoleChip role={roles.data?.[personId] ?? person.role} />
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link to={`${BASE}?p=${personId}`}>
              <IconTree className="mr-1.5 h-4 w-4" />
              <Trans>Xem trên cây</Trans>
            </Link>
          </Button>
          <ShareLinkButton personId={personId} name={name} />
        </div>
      </div>
      <dl className="divide-y rounded-lg border bg-card">
        {facts.map((f) => (
          <div
            key={f.label}
            className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 px-4 py-3"
          >
            <dt className="text-sm text-muted-foreground">{f.label}</dt>
            <dd className="whitespace-pre-line break-words">{f.value}</dd>
          </div>
        ))}
      </dl>
      {!person.hidden && (
        <DescentClaimList claims={claims.data?.filter((claim) => claim.ancestor_id === personId) ?? []} treePath={BASE} />
      )}
      {groups
        .filter((g) => g.people.length > 0)
        .map((g) => (
          <section key={g.label} className="space-y-2">
            <h2 className="font-semibold">{g.label}</h2>
            <ul className="divide-y rounded-lg border bg-card">
              {g.people.map((x) => (
                <li key={x.id}>
                  <Link
                    to={sitePagePath(BASE, "person", x.id)}
                    className="flex min-h-12 items-center gap-2 px-4 py-2 hover:bg-hover"
                  >
                    <IconUser className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 break-words">
                      {personDisplayName(x)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
