import { PageHeader } from "@/components/PageHeader";
import { FilterGroup } from "@/components/form/FilterGroup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { AnnouncementPanel } from "@/components/AnnouncementPanel";
import { AppHeader } from "@/components/AppHeader";
import { announcementGuideTabs } from "@/lib/pageGuide/general";
import { PAGE_GUIDE_FRAME, PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import { AccountAnnouncementRow } from "@/components/AccountAnnouncementRow";
import { DividedList } from "@/components/DividedList";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { CheckRow } from "@/components/form/CheckRow";
import { EmptyState } from "@/components/EmptyState";
import {
  IconBell,
  IconCheck,
  IconSearch,
  IconTag,
} from "@/components/icons";
import { RouteTabs } from "@/components/RouteTabs";
import { PageGuide } from "@/components/PageGuide";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
} from "@/hooks/useClientPaging";
import {
  announcementsMarkAllRead,
  listAnnouncements,
  listMyAnnouncementReads,
  type Announcement,
  type AnnouncementLevel,
} from "@/lib/queries/announcements";
import { LEVEL_LABEL } from "@/lib/announcementFormat";
import { queryKeys } from "@/lib/queries/keys";
import { unaccent } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";
import "@/pages/account-feedback.css";
const LEVELS = Object.keys(LEVEL_LABEL) as AnnouncementLevel[];

/**
 * `/announcements` — danh sách thông báo hệ thống cho mọi user đã
 * đăng nhập. Anon vào sẽ thấy danh sách rỗng (RLS lọc).
 *
 * Trang admin riêng (CRUD) ở §32.7 — trong tab Admin.tsx (xem
 * AnnouncementsAdminTab).
 */
export default function Announcements() {
  const { user } = useAuth();
  const qc = useQueryClient();

  // Khi user vào trang thông báo, luôn fetch fresh — list ngắn nên
  // tốn ít. staleTime ngắn để tránh persisted cache cũ.
  const listQ = useQuery({
    queryKey: queryKeys.announcements(),
    queryFn: () => listAnnouncements(),
    staleTime: 10_000,
    refetchOnMount: "always",
  });

  const readsQ = useQuery({
    queryKey: queryKeys.announcementReads(),
    queryFn: () => listMyAnnouncementReads(),
    enabled: !!user,
    staleTime: 10_000,
    refetchOnMount: "always",
  });

  const markAllM = useMutation({
    mutationFn: () => announcementsMarkAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.announcementReads() });
      qc.invalidateQueries({
        queryKey: queryKeys.announcementsUnreadCount(),
      });
    },
  });

  const reads = readsQ.data ?? new Set<string>();
  const rows = listQ.data ?? [];
  const unreadCount = rows.filter((r) => !reads.has(r.id)).length;

  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState<AnnouncementLevel | "">("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [viewing, setViewing] = useState<Announcement | null>(null);
  const filtered = useMemo(() => {
    const q = unaccent(search.trim()).toLowerCase();
    return rows.filter(
      (r) =>
        (!levelFilter || r.level === levelFilter) &&
        (!unreadOnly || !reads.has(r.id)) &&
        (!q || unaccent(`${r.title} ${r.body}`).toLowerCase().includes(q)),
    );
  }, [rows, search, levelFilter, unreadOnly, reads]);
  const paging = useClientPaging(filtered);
  const filtering = !!search.trim() || !!levelFilter || unreadOnly;

  const tabs = announcementGuideTabs();

  return (
    <div className={`min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72 ${PAGE_GUIDE_SPACE}`}>
      <AppHeader pageGuide />
      <main className={`account-feed app-frame container max-w-none px-4 pb-4 pt-2 space-y-3 lg:pb-6 ${PAGE_GUIDE_FRAME}`}>
        <PageHeader icon={<IconBell className="h-7 w-7" />} title={t`Thông báo`} description={t`Tin từ ban quản trị gửi tới mọi người.`} helpLink={<PageGuide page="thong-bao-cap-nhat" tab="announcements" tabs={tabs} options={{ isMember: !!user }} />} />

        <RouteTabs
          ariaLabel={t`Thông báo và cập nhật`}
          tabs={tabs}
        >

        {/* Mức độ, "chỉ chưa đọc" và Đánh dấu tất cả nằm trong ngăn kéo Tuỳ chọn — đầu trang chỉ còn tiêu đề (hết rớt dòng). */}
        <CollapsibleFilters
          activeCount={(levelFilter ? 1 : 0) + (unreadOnly ? 1 : 0)}
          onReset={() => {
            setLevelFilter("");
            setUnreadOnly(false);
            paging.patchAndResetPage({});
          }}
          title={t`Lọc thông báo`}
          search={(toggle) => (
            <SearchInput
              label={t`Tìm thông báo`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                paging.patchAndResetPage({});
              }}
              placeholder={t`Tìm theo tiêu đề / nội dung…`}
              rightSlot={toggle}
            />
          )}
        >
          <FilterGroup>
          <div>
            <Select
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value as AnnouncementLevel | "");
                paging.patchAndResetPage({});
              }}
              aria-label={t`Lọc theo mức độ`}
              icon={<IconTag />}
              className="w-full"
            >
              <option value="">{t`Mọi mức độ`}</option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {LEVEL_LABEL[l]}
                </option>
              ))}
            </Select>
            {user && (
              <CheckRow icon={<IconBell />}
                  label={t`Chỉ chưa đọc`}
                  note={t`Ẩn các thông báo bạn đã đọc.`}
                  checked={unreadOnly}
                  onChange={(e) => {
                    setUnreadOnly(e.target.checked);
                    paging.patchAndResetPage({});
                  }}
                />
            )}
          </div>
          </FilterGroup>
          {user && unreadCount > 0 && (
            <div className="mt-2 border-t pt-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => markAllM.mutate()}
                disabled={markAllM.isPending}
              >
                <IconCheck className="mr-1.5 h-4 w-4" />
                {markAllM.isPending
                  ? t`Đang lưu…`
                  : t`Đánh dấu tất cả đã đọc (${unreadCount})`}
              </Button>
            </div>
          )}
        </CollapsibleFilters>

        {listQ.isLoading && (
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <p className="text-muted-foreground">{t`Đang tải…`}</p>
          </div>
        )}
        {listQ.error && (
          <Alert variant="destructive">
            <AlertDescription>
              {(listQ.error as Error).message}
            </AlertDescription>
          </Alert>
        )}
        {!listQ.isLoading && filtered.length === 0 && (
          <EmptyState
            icon={
              filtering ? (
                <IconSearch className="h-10 w-10" />
              ) : (
                <IconBell className="h-10 w-10" />
              )
            }
            title={
              filtering
                ? t`Không có thông báo nào khớp`
                : t`Chưa có thông báo nào`
            }
            description={
              filtering ? t`Thử bỏ bớt bộ lọc hoặc từ khoá.` : undefined
            }
          />
        )}

        {filtered.length > 0 && (
          <DividedList as="ul" inset="icon" className="account-feed-list rounded-2xl border shadow-sm">
            {paging.paged.map((row) => (
              <AccountAnnouncementRow
                key={row.id}
                row={row}
                unread={!reads.has(row.id)}
                onOpen={() => setViewing(row)}
              />
            ))}
          </DividedList>
        )}

        <AnnouncementPanel row={viewing} onClose={() => setViewing(null)} />

        {filtered.length > 0 && (
          <Pagination
            page={paging.page}
            totalPages={paging.totalPages}
            total={paging.total}
            pageSize={paging.pageSize}
            unit={t`thông báo`}
            onPageChange={paging.setPage}
            pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
            onPageSizeChange={paging.setPageSize}
          />
        )}
</RouteTabs>
      </main>
    </div>
  );
}

