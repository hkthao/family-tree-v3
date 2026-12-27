import { HDR_BTN } from "@/components/headerStyles";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";

import { FieldRow } from "@/components/form/FieldRow";
import { FormSection } from "@/components/form/FormSection";
import {
  IconBook, IconBuildings, IconCalendar, IconChevronRight, IconFile, IconGrave,
  IconHeart, IconList, IconScroll, IconSearch, IconShield, IconTree, IconUser, IconUsers,
} from "@/components/icons";
import { useAuth } from "@/hooks/useAuth";
import {
  PAGE_ENTRIES,
  POLICY_ENTRIES,
  STATIC_GROUP_LABEL,
  filterEntries,
  guideEntries,
  type StaticEntry,
} from "@/lib/globalSearchStatic";
import { clanActionEntries, menuSearchEntries } from "@/lib/globalSearchStatic";
import { buildSections, menuHubPath } from "@/lib/navModel";
import { getClanDetail } from "@/lib/queries/clan-detail";
import {
  SEARCH_KIND_ORDER,
  globalSearch,
  hitPath,
  type SearchHit,
  type SearchKind,
} from "@/lib/queries/global-search";
import { queryKeys } from "@/lib/queries/keys";
import { getMyProfile } from "@/lib/queries/profile";
import { lockBodyScroll } from "@/lib/scrollLock";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
interface Row {
  key: string;
  group: string;
  groupKey: string;
  title: string;
  subtitle?: string | null;
  tag?: string | null;
  to: string;
  Icon: typeof IconSearch;
}

const HIT_ICONS: Record<SearchKind, Row["Icon"]> = {
  person: IconUser,
  clan: IconBuildings,
  grave: IconGrave,
  heritage: IconScroll,
  event: IconCalendar,
  post: IconFile,
  contribution: IconHeart,
  inlaw: IconUsers,
  branch: IconTree,
  custom: IconBook,
};

const STATIC_ICONS: Record<StaticEntry["group"], Row["Icon"]> = {
  menu: IconList,
  guide: IconBook,
  policy: IconShield,
  page: IconFile,
};

type IndexedResult = { row: Row; index: number };

function SearchResultGroup({ title, items, focus, onFocus, onPick }: {
  title: string;
  items: IndexedResult[];
  focus: number;
  onFocus: (index: number) => void;
  onPick: (row: Row) => void;
}) {
  return (
    <FormSection title={title} className="mx-3 pt-3.5 [&_.field-group]:rounded-[14px] [&_h2]:px-3 [&_h2]:text-[15px] lg:[&_h2]:text-[12px]">
      {items.map(({ row, index }) => (
        <button
          key={row.key}
          type="button"
          data-idx={index}
          onMouseEnter={() => onFocus(index)}
          onClick={() => onPick(row)}
          className={`relative grid min-h-[52px] w-full grid-cols-[20px_minmax(0,1fr)] gap-x-2.5 py-[9px] pl-4 pr-[38px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:grid-cols-[20px_minmax(0,1fr)_auto] ${index === focus ? "bg-soft" : ""}`}
        >
          <row.Icon aria-hidden="true" className={`size-5 ${row.subtitle || row.tag ? "mt-0.5" : "self-center"}`} />
          <span className={`min-w-0 break-words ${row.subtitle || row.tag ? "" : "self-center"}`}>
            <strong className="font-bold">{row.title}</strong>
            {row.subtitle && <small className="block text-[15px] text-muted-foreground">{row.subtitle}</small>}
          </span>
          {row.tag && (
            <small className="col-start-2 max-w-full break-words text-[15px] text-muted-foreground lg:col-start-3 lg:max-w-[190px] lg:text-right">
              {row.tag}
            </small>
          )}
          <IconChevronRight aria-hidden="true" className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        </button>
      ))}
    </FormSection>
  );
}

const hitRow = (h: SearchHit, label: string): Row => ({
  key: `${h.kind}:${h.id}`,
  group: label,
  groupKey: `hit:${h.kind}`,
  title: h.title,
  subtitle: h.subtitle,
  tag: h.kind === "clan" ? null : h.clanName,
  to: hitPath(h),
  Icon: HIT_ICONS[h.kind],
});

const staticRow = (e: StaticEntry): Row => ({
  key: `${e.group}:${e.to}:${e.title}`,
  group: STATIC_GROUP_LABEL[e.group],
  groupKey: `static:${e.group}`,
  title: e.title,
  subtitle: e.subtitle,
  to: e.to,
  Icon: STATIC_ICONS[e.group],
});

/**
 * Tìm kiếm toàn cục (Cmd/Ctrl+K hoặc nút kính lúp ở thanh trên).
 * Gộp: trang trong app (theo quyền ở dòng họ đang mở), dữ liệu của MỌI dòng họ người dùng được xem
 * (người, dòng họ, mộ phần, di sản, sự kiện, bảng tin, đóng góp, thông gia, Sổ tay — qua RPC global_search,
 * RLS quyết định), hướng dẫn sử dụng và các trang quy định / quyền riêng tư.
 */
export function GlobalSearch({
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: {
  /** Điều khiển từ ngoài (vd. mục "Tìm kiếm" trong menu ba chấm trên điện thoại). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Ẩn nút kính lúp khi có nơi khác mở ô tìm kiếm. */
  hideTrigger?: boolean;
} = {}) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const navigate = useNavigate();
  const { clanId } = useParams<{ clanId?: string }>();

  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  // Ref để phím tắt (effect đăng ký một lần) luôn thấy trạng thái mới nhất.
  const openRef = useRef(open);
  openRef.current = open;
  const returnFocus = useRef<HTMLElement | null>(null);
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => {
    const next = typeof v === "function" ? v(openRef.current) : v;
    if (next && !openRef.current && document.activeElement instanceof HTMLElement) {
      returnFocus.current = document.activeElement;
    }
    openRef.current = next;
    onOpenChange?.(next);
    if (openProp === undefined) setOpenState(next);
  };
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [focus, setFocus] = useState(0);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userId) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [userId]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setDebounced("");
    setFocus(0);
    // Dự phòng khi autoFocus không ăn (vd mở bằng phím tắt trong lúc trang đang bận).
    const timer = setTimeout(() => inputRef.current?.focus(), 30);
    const releaseScroll = lockBodyScroll();
    return () => {
      clearTimeout(timer);
      releaseScroll();
      returnFocus.current?.focus();
      returnFocus.current = null;
    };
  }, [open]);

  useEffect(() => {
    const h = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(h);
  }, [query]);

  const { data: profile } = useQuery({
    queryKey: queryKeys.myProfile(userId),
    queryFn: () => getMyProfile(userId),
    enabled: open && !!userId,
  });
  const { data: clan } = useQuery({
    queryKey: queryKeys.clan(clanId ?? "", userId),
    queryFn: () => getClanDetail(clanId!, userId),
    enabled: open && !!userId && !!clanId,
  });

  const {
    data: hits,
    isFetching,
    error,
  } = useQuery({
    queryKey: ["global-search", userId, debounced],
    queryFn: () => globalSearch(debounced),
    enabled: open && !!userId && debounced.length >= 2,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  const menuEntries = useMemo<StaticEntry[]>(() => {
    if (!open) return [];
    const out = menuSearchEntries(
      buildSections(clanId, clan ?? null, profile ?? null, 0, 0, 0),
    );
    if (clan) out.push(...clanActionEntries(clan));
    // Lối vào trang hub + các mục hệ thống không nằm trong buildSections.
    if (clanId)
      out.push({
        group: "menu",
        title: "Tất cả tính năng",
        subtitle: "Mọi tính năng của dòng họ, chia nhóm",
        to: menuHubPath(clanId),
        keywords: "menu danh sach tinh nang cong cu",
      });
    if (profile?.is_platform_admin)
      out.push({
        group: "menu",
        title: "Cập nhật token Facebook (Podcast)",
        subtitle: "Quản trị hệ thống › Podcast › Kết nối Facebook",
        to: "/admin/podcast",
        keywords: "fb facebook token dong bo podcast ket noi trang",
      });
    out.push(
      {
        group: "menu",
        title: "Ngôn ngữ",
        subtitle: "Đổi giao diện Việt / Anh",
        to: "/account",
        keywords: "language english tieng anh tieng viet",
      },
      {
        group: "menu",
        title: "Giao diện sáng / tối",
        subtitle: "Đổi chế độ màu",
        to: "/account",
        keywords: "theme dark light che do mau sang toi",
      },
    );
    return out;
  }, [open, clanId, clan, profile]);
  const guides = useMemo(() => (open ? guideEntries() : []), [open]);

  const rows = useMemo<Row[]>(() => {
    if (debounced.length < 2) return [];
    const out: Row[] = filterEntries(menuEntries, debounced, 10).map(staticRow);
    const byKind = new Map<string, SearchHit[]>();
    for (const h of hits ?? [])
      byKind.set(h.kind, [...(byKind.get(h.kind) ?? []), h]);
    for (const { kind, label } of SEARCH_KIND_ORDER) {
      for (const h of byKind.get(kind) ?? []) out.push(hitRow(h, label));
    }
    out.push(...filterEntries(guides, debounced).map(staticRow));
    out.push(...filterEntries(POLICY_ENTRIES, debounced, 5).map(staticRow));
    out.push(...filterEntries(PAGE_ENTRIES, debounced, 3).map(staticRow));
    return out;
  }, [debounced, hits, menuEntries, guides]);

  useEffect(() => {
    if (focus >= rows.length) setFocus(Math.max(0, rows.length - 1));
  }, [rows.length, focus]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-idx="${focus}"]`)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [focus]);

  function pick(r: Row | undefined) {
    if (!r) return;
    returnFocus.current = null;
    setOpen(false);
    navigate(r.to);
  }

  if (!userId) return null;

  const trigger = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={t`Tìm kiếm`}
      title={t`Tìm kiếm (Ctrl/⌘ + K)`}
      className={`${HDR_BTN} inline-flex`}
    >
      <IconSearch className="h-5 w-5" />
    </button>
  );
  if (!open || typeof document === "undefined")
    return hideTrigger ? null : trigger;

  const searching = debounced.length >= 2;
  const groups = new Map<string, { title: string; items: IndexedResult[] }>();
  rows.forEach((row, index) => {
    const group = groups.get(row.groupKey) ?? { title: row.group, items: [] };
    group.items.push({ row, index });
    groups.set(row.groupKey, group);
  });
  return (
    <>
      {!hideTrigger && trigger}
      {createPortal(
        <div
          className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] items-start justify-center bg-black/40 px-4 pt-[calc(62px+env(safe-area-inset-top))] lg:pt-24"
          onClick={() => setOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t`Tìm kiếm`}
            className="flex max-h-[calc(100%-16px)] w-full max-w-[576px] flex-col overflow-hidden rounded-2xl border bg-background text-[17px] shadow-[0_8px_24px_rgba(0,0,0,.2)] lg:text-[15px]"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              if (e.key !== "Tab") return;
              const first = inputRef.current;
              const buttons = listRef.current?.querySelectorAll("button");
              const end = buttons?.[buttons.length - 1] ?? first;
              if (e.shiftKey ? e.target === first : e.target === end) {
                e.preventDefault();
                (e.shiftKey ? end : first)?.focus();
              }
            }}
          >
            <FormSection className="mx-3 mt-3 shrink-0 [&_.field-group]:rounded-[14px] [&_.field-row]:p-0 [&_.field-row]:hover:bg-card [&_.field-row]:focus-within:bg-card [&_.field-row]:focus-within:outline [&_.field-row]:focus-within:outline-2 [&_.field-row]:focus-within:-outline-offset-2 [&_.field-row]:focus-within:outline-ring [&_.field-row-label]:sr-only [&_.field-row-icon]:top-1/2 [&_.field-row-icon]:-translate-y-1/2 [&_.field-row-control]:min-h-[70px] [&_.field-row-control>input]:h-11 lg:[&_.field-row-control]:min-h-14 lg:[&_.field-row-control>input]:text-[15px]">
              <FieldRow id={inputId} label={t`Từ khoá tìm kiếm`} icon={<IconSearch />}>
                <input
                  id={inputId}
                  ref={inputRef}
                  autoFocus
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setFocus(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setFocus((i) => Math.min(i + 1, Math.max(0, rows.length - 1)));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setFocus((i) => Math.max(i - 1, 0));
                    } else if (e.key === "Enter") pick(rows[focus]);
                  }}
                  placeholder={t`Tìm người, dòng họ…`}
                />
                <kbd className="hidden rounded border px-1.5 py-0.5 text-[12px] text-muted-foreground lg:inline">
                  Esc
                </kbd>
              </FieldRow>
            </FormSection>
            {!searching && (
              <SearchHint><Trans>Gõ ít nhất 2 ký tự để tìm.</Trans></SearchHint>
            )}
            {searching && (
              <div ref={listRef} className="min-h-0 overflow-y-auto pb-2.5 [scrollbar-width:none]">
                {rows.length === 0 && !isFetching && (
                  <SearchHint>
                    {error
                      ? t`Không tìm được lúc này, thử lại sau.`
                      : t`Không có kết quả cho "${debounced}".`}
                  </SearchHint>
                )}
                {Array.from(groups, ([key, { title, items }]) => (
                  <SearchResultGroup key={key} title={title} items={items} focus={focus} onFocus={setFocus} onPick={pick} />
                ))}
                {isFetching && (
                  <p role="status" className="px-6 pt-2 text-[15px] text-muted-foreground">{t`Đang tìm…`}</p>
                )}
              </div>
            )}
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}

function SearchHint({ children }: { children: React.ReactNode }) {
  return (
    <p className="m-3 rounded-[14px] bg-card p-3.5 text-[15px] leading-[1.45] text-muted-foreground lg:text-[14px]">
      {children}
    </p>
  );
}
