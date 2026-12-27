import { ErrorState } from "@/components/ErrorState";
import { ClanListSkeleton } from "@/components/ClanListSkeleton";
import { currentIntlTag } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { EmptyState } from "@/components/EmptyState";
import { Pagination } from "@/components/Pagination";
import { RecordDates } from "@/components/RecordDates";
import { ClanRecord, ClanRecordList } from "@/components/ClanRecord";
import { IconSearch } from "@/components/icons";
import {
  HISTORICAL_CATEGORY_LABEL,
  listHistoricalClans,
  type HistoricalCategory,
  type HistoricalClanSummary,
} from "@/lib/queries/historical";
import { getClansLeaderboardStats, type ClanLeaderboardStat } from "@/lib/queries/clans";
import { unaccent } from "@/lib/unaccent";

import { t, msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const PAGE_SIZE = 12;

export type HistoricalSort =
  "era_asc" | "era_desc" | "updated_desc" | "name" | "name_desc" | "people_desc" | "people_asc";
export function readHistoricalSort(): HistoricalSort {
  try {
    const v = localStorage.getItem(HISTORICAL_SORT_KEY);
    return HISTORICAL_SORTS.some((o) => o.value === v)
      ? (v as HistoricalSort)
      : "era_asc";
  } catch {
    return "era_asc";
  }
}

/** Năm bắt đầu lấy từ tên dạng "Nhà Lý (1009–1225)"; không có thì xếp cuối. */
function startYear(name: string): number {
  const m = /\((\d{3,4})\s*[–-]/.exec(name);
  return m ? Number(m[1]) : Number.POSITIVE_INFINITY;
}

export const HISTORICAL_SORT_KEY = "family-tree:historical-sort";
export const HISTORICAL_SORTS: { value: HistoricalSort; label: string }[] =
  lazyMessages([
    { value: "era_asc", label: msg`Thời kỳ: cũ → mới` },
    { value: "era_desc", label: msg`Thời kỳ: mới → cũ` },
    { value: "updated_desc", label: msg`Cập nhật gần đây` },
    { value: "name", label: msg`Tên A → Z` },
    { value: "name_desc", label: msg`Tên Z → A` },
    { value: "people_desc", label: msg`Nhiều người nhất` },
    { value: "people_asc", label: msg`Ít người nhất` },
  ]) as unknown as { value: HistoricalSort; label: string }[];

/**
 * Tab "Gia phả lịch sử" ở trang Dòng họ: dòng họ lịch sử (hoàng tộc, quý tộc,
 * quan lại – khoa bảng, võ tướng), tách khỏi bảng xếp hạng dòng họ thường.
 * Hiển thị theo đúng chế độ danh sách / lưới của trang (cùng kiểu dòng/thẻ);
 * lọc theo ô tìm kiếm (gõ không dấu cũng được) và nhóm (ô chọn trong Tuỳ chọn của trang).
 */
export function HistoricalClansSection({
  view,
  search,
  sort,
  category,
}: {
  view: "list" | "grid";
  search: string;
  sort: HistoricalSort;
  category: HistoricalCategory | null;
}) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["historical-clans"],
    queryFn: () => listHistoricalClans(),
    staleTime: 10 * 60 * 1000,
  });
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [search, sort, category]);
  const needle = unaccent(search.trim());
  const rows = (data ?? [])
    .filter(
      (d) =>
        (!category || d.historical_category === category) &&
        (!needle || unaccent(d.name).includes(needle)),
    )
    .sort((a, b) =>
      sort === "updated_desc"
        ? (b.updated_at ?? "").localeCompare(a.updated_at ?? "") || a.name.localeCompare(b.name, "vi")
        : sort === "era_asc"
        ? startYear(a.name) - startYear(b.name) ||
          a.name.localeCompare(b.name, "vi")
        : sort === "era_desc"
          ? startYear(b.name) - startYear(a.name) ||
            a.name.localeCompare(b.name, "vi")
          : sort === "people_desc"
            ? b.person_count - a.person_count ||
              a.name.localeCompare(b.name, "vi")
            : sort === "people_asc"
              ? a.person_count - b.person_count ||
                a.name.localeCompare(b.name, "vi")
              : sort === "name_desc"
                ? b.name.localeCompare(a.name, "vi")
                : a.name.localeCompare(b.name, "vi"),
    );

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const paged = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  // Số đời + % đầy đủ của các dòng họ đang hiện trên trang (1 lượt gọi cho cả trang).
  const pageIds = paged.map((c) => c.id);
  const statsQ = useQuery({
    queryKey: ["clan-leaderboard-stats", pageIds],
    queryFn: () => getClansLeaderboardStats(pageIds),
    enabled: pageIds.length > 0,
    staleTime: 5 * 60_000,
  });
  const stats = statsQ.data;
  // Hook ở trên phải chạy ở MỌI lần vẽ, nên chỉ trả sớm sau khi đã gọi hết.
  if (isLoading) return <ClanListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  return (
    <section aria-label={t`Lịch sử`} className="space-y-3">
      {rows.length === 0 ? (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={
            search
              ? t`Không có mục lịch sử nào khớp`
              : category
                ? t`Không có mục lịch sử nào khớp bộ lọc`
                : t`Chưa có mục lịch sử`
          }
          query={search}
          description={search || category ? t`Thử bỏ bớt từ khoá hoặc chọn nhóm khác.` : undefined}
        />
      ) : (
        <ClanRecordList grid={view === "grid"}>
          {paged.map((c) => (
            <HistoricalClanItem key={c.id} clan={c} stat={stats?.get(c.id)} grid={view === "grid"} />
          ))}
        </ClanRecordList>
      )}
      {rows.length > 0 && (
        <Pagination
          page={current}
          totalPages={totalPages}
          total={rows.length}
          pageSize={PAGE_SIZE}
          unit={t`mục`}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}

function meta(clan: HistoricalClanSummary): string {
  return clan.historical_category
    ? HISTORICAL_CATEGORY_LABEL[clan.historical_category]
    : t`Lịch sử`;
}

/** Cùng kiểu dòng/thẻ với dòng họ thường; nhãn chỉ gồm số đời và nhóm. */
function HistoricalClanItem({ clan, stat, grid }: { clan: HistoricalClanSummary; stat?: ClanLeaderboardStat; grid: boolean }) {
  const doi = stat?.max_generation != null ? stat.max_generation - clan.generation_offset : null;
  const pct =
    stat && stat.persons_total > 0
      ? Math.round((stat.persons_with_birth / stat.persons_total) * 100)
      : null;
  const count = clan.person_count.toLocaleString(currentIntlTag());
  const chip = "whitespace-nowrap rounded-full bg-muted px-[9px] py-0.5 text-[13px] font-semibold leading-[1.4] text-muted-foreground";
  return (
    <ClanRecord
      grid={grid}
      to={`/clans/${clan.id}`}
      name={clan.name}
      description={clan.description}
      meta={t`${count} thành viên`}
      heading="h3"
      footnote={<RecordDates updatedAt={clan.updated_at} className="text-[13px] text-muted-foreground/80" />}
      chips={
        <div className="mt-[5px] flex flex-wrap gap-[5px]">
          {doi != null && doi > 0 && (
            <span title={t`Cây sâu ${doi} đời`} className={chip}>
              {t`${doi} đời`}
            </span>
          )}
          {pct != null && (
            <span title={t`${pct}% thành viên đã có năm sinh`} className={chip}>
              {t`Đầy đủ ${pct}%`}
            </span>
          )}
          <span className={chip}>{meta(clan)}</span>
        </div>
      }
    />
  );
}
