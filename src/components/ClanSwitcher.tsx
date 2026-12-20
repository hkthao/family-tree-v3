import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { IconChevronDown, IconSearch } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clanSwitchPath } from "@/lib/clanSwitchPath";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import { listCommunityClans, listMyClans, type ClanSummary } from "@/lib/queries/clans";
import { queryKeys } from "@/lib/queries/keys";
import { unaccent } from "@/lib/unaccent";
import { cn } from "@/lib/utils";

const firstPage = { page: 1, pageSize: 20, sort: "name" } as const;
const publicFirstPage = { page: 1, pageSize: 20, sort: "name", visibility: "public" } as const;

export function ClanSwitcher({ clan, userId }: { clan: ClanDetail; userId: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const searchTerm = search.trim();

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(timer);
  }, [open, searchTerm]);

  const myQuery = useQuery({
    queryKey: queryKeys.myClans(userId, { ...firstPage, switcher: true }),
    queryFn: async () => {
      let result = await listMyClans(userId, firstPage);
      const rows = [...result.rows];
      while (result.rows.length === firstPage.pageSize && rows.length < result.total) {
        result = await listMyClans(userId, { ...firstPage, page: result.page + 1 });
        rows.push(...result.rows);
      }
      return rows;
    },
    enabled: open && !!userId,
    // Được mời vào họ mới thì sớm thấy trong danh sách (mặc định cả app lưu đệm 4 tiếng).
    staleTime: 60_000,
  });

  const publicParams = { ...publicFirstPage, search: debouncedSearch };
  const publicQuery = useQuery({
    queryKey: queryKeys.communityClans(userId, publicParams),
    queryFn: () => listCommunityClans(userId, publicParams),
    enabled: open && searchTerm === debouncedSearch,
  });

  const otherClans = (myQuery.data ?? []).filter((other) => other.id !== clan.id);
  const needle = unaccent(searchTerm);
  const myMatches = otherClans.filter((other) => unaccent(other.name).includes(needle));
  const publicMatches = publicQuery.data?.rows.filter((other) => other.id !== clan.id) ?? [];
  const hasMore = publicQuery.data && publicQuery.data.total > publicQuery.data.rows.length;
  const communitySearch = new URLSearchParams({
    tab: "community",
    vis: "public",
    sort: publicFirstPage.sort,
    ...(searchTerm ? { q: searchTerm } : {}),
  });
  const publicLoading = searchTerm !== debouncedSearch || publicQuery.isPending;
  // Đại gia phả đứng đầu danh sách như một dòng họ, lọc theo tên cùng các dòng khác.
  const dgpName = t`Đại gia phả`;
  const showDgp = unaccent(dgpName).includes(needle);
  const dgpCount = showDgp ? 1 : 0;
  const options = [...(showDgp ? [{ id: "dai-gia-pha" } as const] : []), ...myMatches, ...(publicLoading || publicQuery.isError ? [] : publicMatches)];
  const active = options[Math.min(activeIndex, options.length - 1)];
  const optionId = (id: string) => `${listId}-${id}`;
  const switchPath = (other: ClanSummary | { id: "dai-gia-pha" }) =>
    !("role" in other) ? "/dai-gia-pha" : clanSwitchPath(location, clan.id, other, other.role !== null && clan.isPlatformAdmin);

  useLayoutEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    const place = () => {
      const anchor = triggerRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportWidth = viewport?.width ?? document.documentElement.clientWidth;
      const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight);
      const width = Math.min(viewportWidth - 16, 24 * parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      ));
      const left = Math.max(
        viewportLeft + 8,
        Math.min((anchor.left + anchor.right - width) / 2, viewportLeft + viewportWidth - width - 8),
      );
      const top = Math.max(viewportTop + 8, anchor.bottom + 4);
      const bottom = Math.min(viewportBottom - 8, anchor.top - 4);
      const below = viewportBottom - 8 - top;
      const above = bottom - viewportTop - 8;
      const up = below < 224 && above > below;
      setPosition({
        left,
        width,
        ...(up ? { bottom: window.innerHeight - bottom } : { top }),
        maxHeight: Math.max(0, Math.min(448, up ? above : below)),
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [open]);

  const close = useCallback(() => {
    setOpen(false);
    setPosition(null);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (popupRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, close]);

  const activeOptionId = active ? optionId(active.id) : undefined;
  useEffect(() => {
    if (open && activeOptionId) {
      document.getElementById(activeOptionId)?.scrollIntoView({ block: "nearest" });
    }
  }, [open, activeOptionId]);

  const roleLabels = { admin: t`Quản trị`, editor: t`Biên tập`, viewer: t`Xem` };
  const renderOptions = (rows: ClanSummary[], offset = 0) => rows.map((other, index) => {
    const count = other.person_count.toLocaleString("vi-VN");
    return (
      <Link
        key={other.id}
        id={optionId(other.id)}
        role="option"
        aria-selected={other.id === active?.id}
        tabIndex={-1}
        to={switchPath(other)}
        onClick={close}
        onMouseMove={() => setActiveIndex(offset + index)}
        className={cn("block border-b px-3 py-2 last:border-b-0", other.id === active?.id && "bg-muted")}
      >
        <span className="block truncate font-semibold">{other.name}</span>
        {other.description && (
          <span className="block truncate text-sm text-muted-foreground">{other.description}</span>
        )}
        <span className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">
            {t`${count} thành viên`} · {other.role ? roleLabels[other.role] : t`Công khai`}
          </span>
          <span className="shrink-0 font-mono">{other.id.slice(0, 8)}</span>
        </span>
      </Link>
    );
  });

  return (
    <>
      <h1 className="clan-name text-lg sm:text-xl font-semibold">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-label={t`Đổi dòng họ (đang xem ${clan.name})`}
          className="mx-auto flex min-h-11 min-w-11 max-w-full items-center gap-1 rounded-md px-1 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => {
            if (open) {
              close();
              return;
            }
            setSearch("");
            setDebouncedSearch("");
            setActiveIndex(0);
            setOpen(true);
          }}
        >
          <span className="truncate">{clan.name}</span>
          <IconChevronDown
            aria-hidden="true"
            className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
          />
        </button>
      </h1>
      {open && position && createPortal(
        <div
          ref={popupRef}
          style={position}
          className="fixed z-[100] flex flex-col overflow-hidden rounded-xl border bg-popover text-left text-popover-foreground shadow-lg"
          onKeyDown={(event) => {
            if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.stopPropagation();
            close();
          }}
        >
          <div className="shrink-0 border-b p-2">
            <Input
              autoFocus
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-autocomplete="list"
              aria-controls={listId}
              aria-activedescendant={activeOptionId}
              autoComplete="off"
              icon={<IconSearch />}
              aria-label={t`Tìm dòng họ`}
              placeholder={t`Gõ tên dòng họ…`}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  const step = event.key === "ArrowDown" ? 1 : -1;
                  const index = Math.min(activeIndex, options.length - 1);
                  setActiveIndex(Math.max(0, Math.min(options.length - 1, index + step)));
                } else if (event.key === "Enter" && active) {
                  event.preventDefault();
                  close();
                  navigate(switchPath(active));
                }
              }}
            />
          </div>
          <div
            id={listId}
            role="listbox"
            aria-label={t`Đổi dòng họ`}
            className="min-h-0 divide-y overflow-y-auto overscroll-contain"
          >
            {showDgp && (
              <Link
                id={optionId("dai-gia-pha")}
                role="option"
                aria-selected={active?.id === "dai-gia-pha"}
                tabIndex={-1}
                to="/dai-gia-pha"
                onClick={close}
                onMouseMove={() => setActiveIndex(0)}
                className={cn("block px-3 py-2", active?.id === "dai-gia-pha" && "bg-muted")}
              >
                <span className="block truncate font-semibold">{dgpName}</span>
                <span className="block truncate text-sm text-muted-foreground">{t`Cây gia phả chung của người Việt`}</span>
                <span className="block text-xs text-muted-foreground">{t`Công khai`}</span>
              </Link>
            )}
            {/* Không chia nhóm: mỗi dòng đã ghi vai trò hoặc "Công khai". Họ của tôi đứng trước. */}
            {renderOptions(myMatches, dgpCount)}
            {!publicLoading && !publicQuery.isError && renderOptions(publicMatches, dgpCount + myMatches.length)}
            {myQuery.isError && (
              <p role="alert" className="px-3 py-2 text-sm text-muted-foreground">{t`Không tải được dòng họ của tôi.`}</p>
            )}
            {publicLoading || myQuery.isPending ? (
              <p role="status" className="px-3 py-2 text-sm text-muted-foreground">{t`Đang tìm…`}</p>
            ) : publicQuery.isError ? (
              <p role="alert" className="px-3 py-2 text-sm text-muted-foreground">{t`Không tải được dòng họ công khai.`}</p>
            ) : hasMore ? (
              <p className="px-3 py-2 text-sm text-muted-foreground">
                {t`Còn dòng họ công khai khác. Chọn “Tất cả dòng họ” để xem tiếp.`}
              </p>
            ) : options.length === 0 && (
              <p role="status" className="px-3 py-2 text-sm text-muted-foreground">{t`Không có dòng họ nào khớp.`}</p>
            )}
          </div>
          <div className="shrink-0 border-t p-2">
            <Button asChild variant="ghost" size="default" className="w-full">
              <Link to={{ pathname: "/clans", search: communitySearch.toString() }} onClick={close}>
                {t`Tất cả dòng họ`}
              </Link>
            </Button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
