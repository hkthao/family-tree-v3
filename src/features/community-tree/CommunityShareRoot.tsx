import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { IconTree, IconUser } from "@/components/icons";
import { PersonRoleChip } from "@/components/PersonRoleChip";
import { ShareTree } from "@/components/share/ShareTree";
import { Button } from "@/components/ui/button";
import { currentLocale } from "@/lib/i18n";
import { SITE_PAGE_PATH, sitePagePath } from "@/lib/siteSections";
import { ClanSiteLayout } from "@/pages/site/ClanSiteLayout";
import { SiteProvider, type SiteCtx } from "@/pages/site/siteContext";

import {
  communityErrorText,
  getRoles,
  getRoot,
  getWindow,
  searchPeople,
} from "./api";
import { personDisplayName } from "./displayText";
import { COMMUNITY_QUERY } from "./queryOptions";
import { ShareLinkButton } from "./ShareLinkButton";
import { COMMUNITY_SHARE_PATH as BASE } from "./shareLink";
import { toSharePayload } from "./sharePayload";
import type { CommunityPerson, CommunityWindow } from "./types";

const NOTE = "p-8 text-center text-muted-foreground";
const EMPTY: CommunityWindow = {
  center: "",
  truncated: false,
  persons: [],
  parents: [],
  spouses: [],
};

/**
 * `/xem/dai-gia-pha/*`: bản CHỈ XEM của Đại gia phả, dùng đúng khung và khối cây của trang chia sẻ dòng họ. Không đăng
 * nhập, không thêm sửa; mở cho mọi người kể cả khi trang Đại gia phả còn giới hạn.
 */
export default function CommunityShareRoot() {
  const title = t`Đại gia phả`;
  const ctx: SiteCtx = {
    base: BASE,
    access: { clanId: "" },
    data: toSharePayload(EMPTY, {}, title),
    sections: [],
    canContribute: false,
    focus: "tree",
    pageTitle: title,
    tagline: t`Một cây gia phả chung của người Việt, bắt đầu từ Lạc Long Quân – Âu Cơ.`,
  };
  return (
    <SiteProvider value={ctx}>
      <ClanSiteLayout>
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
  const p = sp.get("p");
  const root = useQuery({
    queryKey: ["community", "root"],
    queryFn: getRoot,
    ...COMMUNITY_QUERY,
  });
  const center = p ?? root.data ?? null;
  const win = useQuery({
    queryKey: ["community", "window", center, "share"],
    queryFn: () => getWindow(center!, 5, 5, 300),
    enabled: !!center,
    // Giữ cây cũ trong lúc tải quanh người mới → khối cây không bị dựng lại từ đầu, giữ tuỳ chọn người xem.
    placeholderData: keepPreviousData,
    ...COMMUNITY_QUERY,
  });
  const roles = useQuery({
    queryKey: ["community", "roles"],
    queryFn: getRoles,
    ...COMMUNITY_QUERY,
  });

  const [query, setQuery] = useState("");
  const found = useQuery({
    queryKey: ["community", "list", "share", query],
    queryFn: () =>
      searchPeople({ query, limit: 20, offset: 0, gender: "", sort: "ten" }),
    enabled: query.trim().length > 0,
    placeholderData: keepPreviousData,
    ...COMMUNITY_QUERY,
  });

  const locale = currentLocale();
  const data = useMemo(
    () =>
      win.data
        ? toSharePayload(win.data, roles.data ?? {}, t`Đại gia phả`)
        : null,
    [win.data, roles.data, locale],
  );

  // ShareTree gọi lại mỗi khi hàm này đổi → giữ cố định, đọc URL hiện tại qua ref.
  const nav = useRef({ p, setSp });
  nav.current = { p, setSp };
  const onFocalChange = useCallback((id: string) => {
    if (nav.current.p === id) return;
    const next = new URLSearchParams(window.location.search);
    next.set("p", id);
    nav.current.setSp(next, { replace: true });
  }, []);

  if (win.isError || root.isError)
    return <Failed message={((win.error ?? root.error) as Error).message} />;
  if (!data) return <p className={NOTE}>{t`Đang tải…`}</p>;

  const options = (query.trim() ? (found.data?.items ?? []) : []).map((x) => ({
    value: x.id,
    label: [personDisplayName(x), x.birth_year ? t`sinh ${x.birth_year}` : null]
      .filter(Boolean)
      .join(" · "),
  }));
  const focal = data.persons.find((x) => x.id === center);

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-[34rem] flex-col">
      <ShareTree
        data={data}
        initialFocal={center}
        onFocalChange={onFocalChange}
        onOpenProfile={(id) => navigate(sitePagePath(BASE, "person", id))}
        personSearch={{
          options,
          current: focal ? { value: focal.id, label: focal.full_name } : null,
          onQueryChange: setQuery,
          onPick: (id) => {
            const next = new URLSearchParams(sp);
            next.set("p", id);
            setSp(next, { replace: true });
          },
        }}
        toolbarExtra={
          focal ? (
            <>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="shrink-0 px-3 text-sm"
              >
                <Link to={sitePagePath(BASE, "person", focal.id)}>
                  <IconUser className="mr-1.5 h-4 w-4" />
                  <span className="hidden sm:inline">{t`Xem hồ sơ`}</span>
                  <span className="sm:hidden">{t`Hồ sơ`}</span>
                </Link>
              </Button>
              <ShareLinkButton personId={focal.id} name={focal.full_name} compact />
            </>
          ) : null
        }
      />
    </div>
  );
}

function SharePersonPage() {
  const { personId = "" } = useParams();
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
    <div className="container max-w-3xl space-y-5 py-6">
      <div className="space-y-2">
        <h1 className="clan-name break-words text-2xl font-bold">{name}</h1>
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
                    className="flex min-h-12 items-center gap-2 px-4 py-2 hover:bg-muted/40"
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
