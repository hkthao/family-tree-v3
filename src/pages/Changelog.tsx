import { PageHeader } from "@/components/PageHeader";
import { FilterGroup } from "@/components/form/FilterGroup";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { AnnouncementPanel } from "@/components/AnnouncementPanel";
import { AccountAnnouncementRow } from "@/components/AccountAnnouncementRow";
import { DividedList } from "@/components/DividedList";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import { FilterableSelect } from "@/components/FilterableSelect";
import {
  IconSearch,
  IconSparkles,
  IconTag,
} from "@/components/icons";
import { PageGuide } from "@/components/PageGuide";
import { announcementGuideTabs } from "@/lib/pageGuide/general";
import { RouteTabs } from "@/components/RouteTabs";
import { PlatformShell } from "@/components/PlatformShell";
import { useAuth } from "@/hooks/useAuth";
import { SearchInput } from "@/components/SearchInput";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LEVEL_LABEL } from "@/lib/announcementFormat";
import {
  listPublicAnnouncements,
  type Announcement,
  type AnnouncementLevel,
} from "@/lib/queries/announcements";
import { queryKeys } from "@/lib/queries/keys";
import { unaccent } from "@/lib/unaccent";
import { markChangelogSeen } from "@/lib/whatsNew";

import { t } from "@lingui/core/macro";
import "@/pages/account-feedback.css";
/**
 * `/changelog` — public, không cần đăng nhập. Đọc các tin
 * `is_public=true`. Plan §32.9 O4: đây là single source of truth cho
 * changelog public, không maintain MD song song.
 *
 * Trình bày giống ngăn kéo Thông báo: ô tìm + icon Tuỳ chọn (lọc mức độ), mỗi tin một dòng (icon thuần, vài ý đầu),
 * bấm mở ngăn kéo xem trọn tin.
 */
const LEVELS = Object.keys(LEVEL_LABEL) as AnnouncementLevel[];

export default function Changelog() {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.publicAnnouncements(),
    queryFn: () => listPublicAnnouncements(),
    staleTime: 60_000,
  });

  const rows = useMemo(() => data ?? [], [data]);
  const latest = rows[0]?.published_at;
  useEffect(() => {
    markChangelogSeen(latest);
  }, [latest]);

  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [viewing, setViewing] = useState<Announcement | null>(null);
  const filtered = useMemo(() => {
    const q = unaccent(search.trim());
    return rows.filter(
      (r) =>
        (!level || r.level === level) &&
        (!q || unaccent(`${r.title} ${r.body}`).includes(q)),
    );
  }, [rows, search, level]);
  const filtering = !!search.trim() || !!level;

  const tabs = announcementGuideTabs();

  return (
    <PlatformShell pageGuide>
      <PageHeader icon={<IconSparkles className="h-7 w-7" />} title={t`Có gì mới`} description={t`Những thay đổi mới nhất của app.`} helpLink={<PageGuide page="thong-bao-cap-nhat" tab="changelog" tabs={user ? tabs : tabs.slice(1)} />} />
      <RouteTabs
          ariaLabel={t`Thông báo và cập nhật`}
          tabs={tabs}
         hidden={!user}>
        <div className="account-feed account-changelog space-y-3">

      <CollapsibleFilters
        activeCount={level ? 1 : 0}
        onReset={() => setLevel("")}
        title={t`Lọc cập nhật`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm cập nhật`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t`Tìm theo tiêu đề / nội dung…`}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        <FilterableSelect
          value={level}
          onChange={setLevel}
          icon={<IconTag />}
          options={LEVELS.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))}
          emptyLabel={t`Mọi mức độ`}
          filterLabel={t`Lọc theo mức độ`}
          className="h-11 text-base"
        />
      
          </FilterGroup>
        </CollapsibleFilters>

      {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}
      {!isLoading && filtered.length === 0 && (
        <EmptyState
          icon={
            filtering ? (
              <IconSearch className="h-10 w-10" />
            ) : (
              <IconSparkles className="h-10 w-10" />
            )
          }
          title={
            filtering
              ? t`Không có cập nhật nào khớp`
              : t`Chưa có cập nhật nào được công bố. Quay lại sau.`
          }
          description={
            filtering ? t`Thử bỏ bớt bộ lọc hoặc từ khoá.` : undefined
          }
        />
      )}

      {filtered.length > 0 && (
        <DividedList as="ul" inset="icon" className="account-feed-list rounded-2xl border shadow-sm">
          {filtered.map((row) => (
            <AccountAnnouncementRow
              key={row.id}
              row={row}
              onOpen={() => setViewing(row)}
              unread={false}
            />
          ))}
        </DividedList>
      )}

      <AnnouncementPanel
        row={viewing}
        onClose={() => setViewing(null)}
        heading={t`Cập nhật mới`}
      />
        </div>
</RouteTabs>
    </PlatformShell>
  );
}
