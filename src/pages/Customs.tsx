import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";
import { FilterGroup } from "@/components/form/FilterGroup";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { PanelLink } from "@/components/panel/PanelLink";

import { FilterableSelect } from "@/components/FilterableSelect";
import { CustomsShell } from "@/components/CustomsShell";
import { EmptyState } from "@/components/EmptyState";
import {
  IconBook,
  IconHelp,
  IconMapPin,
  IconSearch,
  IconTag,
} from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { SearchInput } from "@/components/SearchInput";
import { useUrlState } from "@/hooks/useUrlState";
import {
  CUSTOM_CATEGORY_LABEL,
  CUSTOM_MANDATORY_LABEL,
  CUSTOM_REGIONS,
  listCustomEntries,
  type CustomCategory,
  type CustomEntry,
} from "@/lib/queries/customs";

import { t } from "@lingui/core/macro";
const CATEGORIES = Object.keys(CUSTOM_CATEGORY_LABEL) as CustomCategory[];

export default function Customs() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useUrlState("q", "");
  const [catRaw, setCat] = useUrlState("loai", "");
  const [regionRaw, setRegion] = useUrlState("vung", "");
  const category = (
    CATEGORIES.includes(catRaw as CustomCategory) ? catRaw : ""
  ) as CustomCategory | "";
  const region = CUSTOM_REGIONS.includes(
    regionRaw as (typeof CUSTOM_REGIONS)[number],
  )
    ? regionRaw
    : "";

  useEffect(() => setSearch(debounced), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = setTimeout(() => {
      if (search !== debounced) setDebounced(search);
    }, 300);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data: entries, isLoading } = useQuery({
    queryKey: ["customs", { debounced, category, region }],
    queryFn: () =>
      listCustomEntries({
        search: debounced || undefined,
        category: category || null,
        region: region || null,
      }),
    // Nguồn là tệp tĩnh (so-tay-data), không cần đăng nhập.
    staleTime: 5 * 60 * 1000,
  });

  // Phân trang (lọc + tìm đã ở client nên cắt trang ở client luôn).
  const PAGE_SIZE = 12;
  const [pageRaw, setPage] = useUrlState("trang", "");
  const all = entries ?? [];
  const totalPages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(pageRaw) || 1), totalPages);
  const paged = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <CustomsShell pageGuide>
      <PageHeader icon={<IconBook className="h-7 w-7" />} title={t`Sổ tay Văn hoá`} description={t`Phong tục, nghi lễ và ngày lễ của người Việt.`} helpLink={<PageGuide page="so-tay" />} />
      {/* Chủ đề + vùng nằm trong ngăn kéo bên phải (phễu trong ô tìm kiếm). */}
      <div className="space-y-2">
        <CollapsibleFilters
          activeCount={(category ? 1 : 0) + (region ? 1 : 0)}
          onReset={() => {
            setCat("");
            setRegion("");
          }}
          search={(toggle) => (
            <SearchInput
              label={t`Tìm phong tục`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t`Gõ tình huống cũng được — vd "nhà mới", "có em bé"…`}
              rightSlot={toggle}
            />
          )}
        >
          <FilterGroup>
          
            <FilterableSelect
              value={category}
              onChange={setCat}
              aria-label={t`Lọc theo chủ đề`}
              icon={<IconTag />}
              options={CATEGORIES.map((c) => ({
                value: c,
                label: CUSTOM_CATEGORY_LABEL[c],
              }))}
              emptyLabel={t`Mọi chủ đề`}
              filterLabel={t`Lọc theo chủ đề`}
              className="h-11 text-base"
            />
            <FilterableSelect
              value={region}
              onChange={setRegion}
              aria-label={t`Lọc theo vùng`}
              icon={<IconMapPin />}
              options={CUSTOM_REGIONS.map((r) => ({ value: r, label: r }))}
              emptyLabel={t`Mọi vùng`}
              filterLabel={t`Lọc theo vùng`}
              className="h-11 text-base"
            />
          
        
          </FilterGroup>
        </CollapsibleFilters>
      </div>

      {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}

      {entries && entries.length === 0 && (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={
            debounced || category || region
              ? t`Không có bài nào khớp`
              : t`Chưa có nội dung`
          }
          description={
            debounced || category || region
              ? t`Thử bỏ bớt bộ lọc hoặc từ khoá.`
              : t`Sổ tay đang được biên soạn.`
          }
        />
      )}

      {all.length > 0 && (
        <ul className="overflow-hidden rounded-xl border bg-card shadow-sm">
          {paged.map((e) => (
            <CustomCard key={e.id} entry={e} />
          ))}
        </ul>
      )}

      {all.length > PAGE_SIZE && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={all.length}
          pageSize={PAGE_SIZE}
          unit={t`bài`}
          onPageChange={(p) => setPage(p <= 1 ? "" : String(p))}
        />
      )}

      <p className="flex items-center gap-1.5 pt-2 text-xs text-muted-foreground">
        <IconHelp className="h-3.5 w-3.5 shrink-0" />
        {t`Nội dung mang tính tham khảo; phong tục có thể khác nhau theo vùng.`}
      </p>
    </CustomsShell>
  );
}

export function CustomCard({ entry }: { entry: CustomEntry }) {
  const created = entry.updated_at ? new Date(entry.updated_at).toLocaleDateString("vi-VN") : "";
  return (
    <li>
      <PanelLink
        to={`/so-tay/${entry.id}`}
        panel="custom-view"
        panelParams={{ pid: entry.id }}
        className="group flex min-h-[88px] min-w-0 items-start gap-3 border-b px-3 py-3 transition-colors hover:bg-soft sm:px-4"
      >
        <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-sm bg-primary/10 text-primary">
            {entry.cover_image_url ? (
              <img
                src={entry.cover_image_url}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <IconBook className="h-5 w-5" />
            )}
        </div>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-medium leading-snug group-hover:text-primary">{entry.title}</span>
          <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{entry.short_description || CUSTOM_CATEGORY_LABEL[entry.category]}</span>
          <span className="mt-0.5 block break-words text-xs text-muted-foreground">
            <span className="font-medium text-primary/80">{CUSTOM_CATEGORY_LABEL[entry.category]}</span>
            {entry.regions.length > 0 ? ` · ${entry.regions.join(", ")}` : ""}
            {entry.reliability != null ? ` · ${"★".repeat(entry.reliability)}` : ""}
            {entry.mandatory_level ? ` · ${CUSTOM_MANDATORY_LABEL[entry.mandatory_level]}` : ""}
            {created ? ` · ${created}` : ""}
          </span>
        </span>
        <span aria-hidden="true" className="shrink-0 self-center text-xl text-muted-foreground">›</span>
      </PanelLink>
    </li>
  );
}
