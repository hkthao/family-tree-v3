import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Link, Navigate } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import {
  IconCheck,
  IconClock,
  IconHelp,
  IconPencil,
  IconScroll,
  IconSearch,
  IconUserPlus,
  IconX,
} from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RichSelect } from "@/components/ui/rich-select";
import { FormSection } from "@/components/form/FormSection";
import { HeritageHubRow } from "@/components/HeritageHubRow";
import { useHubEmbedded } from "@/components/hubEmbed.ts";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
  useUrlFilter,
} from "@/hooks/useClientPaging";
import {
  listContributions,
  type ContributionRow,
  type ContributionStatus,
} from "@/lib/queries/contributions";
import { queryKeys } from "@/lib/queries/keys";
import { unaccent } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
type Icon = React.ComponentType<{ className?: string }>;

const STATUS_FILTERS: Array<{
  value: ContributionStatus | "all";
  label: string;
}> = [
  { value: "pending", label: "Chờ duyệt" },
  { value: "approved", label: "Đã duyệt" },
  { value: "rejected", label: "Đã từ chối" },
  { value: "needs_info", label: "Cần thêm" },
  { value: "all", label: "Tất cả" },
];

const TYPE_LABEL: Record<ContributionRow["contribution_type"], string> =
  lazyMessages({
    edit_person: msg`Sửa`,
    add_note: msg`Bổ sung tiểu sử`,
    add_person: msg`Thêm người`,
  }) as Record<ContributionRow["contribution_type"], string>;

const TYPE_ICON: Record<ContributionRow["contribution_type"], Icon> = {
  edit_person: IconPencil,
  add_note: IconScroll,
  add_person: IconUserPlus,
};

const TYPE_TONE = { edit_person: "rose", add_note: "green", add_person: "amber" } as const;

/** Chờ duyệt = vàng (cần xử lý); đã duyệt = xanh; từ chối = đỏ; cần thêm = xanh dương. */
const STATUS_STYLE: Record<
  ContributionStatus,
  { label: string; icon: Icon }
> = {
  pending: { label: t`Chờ duyệt`, icon: IconClock },
  approved: { label: t`Đã duyệt`, icon: IconCheck },
  rejected: { label: t`Đã từ chối`, icon: IconX },
  needs_info: { label: t`Cần thêm`, icon: IconHelp },
};

/**
 * /clans/:id/contributions — admin/editor review queue.
 *
 * RLS already filters out viewers from this list (they only see their
 * own submissions, never anyone else's), and the apply/reject RPCs
 * enforce admin-only at the SQL layer. We still gate the navigation
 * client-side so viewers don't accidentally land here.
 *
 * Bấm một dòng đi tới trang duyệt (có so sánh trước/sau và nút duyệt/từ chối) — đó là quy trình
 * làm việc chứ không phải form xem/sửa nên không dùng ngăn kéo.
 */
export default function Contributions() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const canEdit = canEditClan(clan);
  const embedded = useHubEmbedded();

  const [status, setStatus] = useUrlFilter<ContributionStatus | "all">(
    "tt",
    "pending",
  );
  // Từ khoá tìm nằm trên URL (?q=) nên bấm Back vẫn giữ nguyên.
  const {
    q: search,
    text: searchText,
    setText: setSearchText,
  } = useSearchBox();
  const {
    data: rows,
    isLoading,
    error,
  } = useQuery({
    queryKey: queryKeys.contributions(clan.id, userId, { status }),
    queryFn: () => listContributions(clan.id, { status }),
    enabled: !!userId && canEdit,
  });

  const filtered = useMemo(() => {
    const q = unaccent(search.trim()).toLowerCase();
    return (rows ?? []).filter(
      (c) =>
        !q ||
        unaccent(`${c.submitter_name ?? ""} ${c.submitter_relation ?? ""}`)
          .toLowerCase()
          .includes(q),
    );
  }, [rows, search]);
  const paging = useClientPaging(filtered, 20);

  if (!canEdit) {
    return <Navigate to={`/clans/${clan.id}`} replace />;
  }

  return (
    <div className="space-y-3">
      {!embedded && (
        <>
          <Breadcrumb
            items={[
              { label: clan.name, to: `/clans/${clan.id}` },
              { label: t`Đóng góp` },
            ]}
          />
          <PageHeader
            icon={<IconScroll className="h-7 w-7" />}
            title={t`Đóng góp từ cộng đồng`}
            description={t`Người xem đề xuất sửa hoặc thêm thông tin — admin duyệt trước khi áp dụng vào gia phả.`}
          />
        </>
      )}

      {/* Trạng thái nằm trong ngăn kéo của phễu (mặc định "Chờ duyệt") — như Danh bạ. */}
      <CollapsibleFilters
        activeCount={status !== "pending" ? 1 : 0}
        title={t`Lọc đóng góp`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm đóng góp`}
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
            }}
            placeholder={t`Tìm theo tên người gửi…`}
            rightSlot={toggle}
          />
        )}
      >
        <FormSection>
          <RichSelect
            id="contribution-status"
            variant="row"
            label={t`Trạng thái`}
            ariaLabel={t`Lọc theo trạng thái`}
            icon={<IconClock />}
            value={status}
            onChange={(value) => setStatus(value)}
            options={STATUS_FILTERS}
          />
        </FormSection>
      </CollapsibleFilters>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}

      {isLoading && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      )}

      {!isLoading && filtered.length === 0 && (
        <EmptyState
          icon={
            search.trim() ? (
              <IconSearch className="h-10 w-10" />
            ) : (
              <IconScroll className="h-10 w-10" />
            )
          }
          title={
            search.trim()
              ? t`Không có đóng góp nào khớp`
              : t`Chưa có đóng góp nào`
          }
          description={
            search.trim()
              ? t`Thử bỏ bớt từ khoá hoặc đổi trạng thái.`
              : t`Khi có người gửi đề xuất, danh sách sẽ xuất hiện ở đây.`
          }
        />
      )}

      {filtered.length > 0 && (
        <ul className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          {paging.paged.map((c) => (
            <ContributionRowItem key={c.id} c={c} clanId={clan.id} />
          ))}
        </ul>
      )}

      {filtered.length > 0 && (
        <Pagination
          page={paging.page}
          totalPages={paging.totalPages}
          total={paging.total}
          pageSize={paging.pageSize}
          unit={t`đóng góp`}
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}
    </div>
  );
}

function ContributionRowItem({
  c,
  clanId,
}: {
  c: ContributionRow;
  clanId: string;
}) {
  const st = STATUS_STYLE[c.status];
  const TypeIcon = TYPE_ICON[c.contribution_type];
  const submitterDisplay =
    c.submitter_name ?? (c.submitter_user_id ? t`Thành viên` : t`Khách`);
  const via = c.submitter_user_id === null ? t`Qua link` : "";
  return (
    <li className="relative before:absolute before:left-[68px] before:right-3 before:top-0 before:border-t before:border-border first:before:hidden">
      <Link
        to={`/clans/${clanId}/contributions/${c.id}`}
        className="block transition-colors hover:bg-soft"
      >
        <HeritageHubRow
          icon={<TypeIcon className="size-5" />}
          tone={TYPE_TONE[c.contribution_type]}
          title={submitterDisplay}
          lines={[
            [TYPE_LABEL[c.contribution_type], c.submitter_relation].filter(Boolean).join(" · "),
            [st.label, via || new Date(c.created_at).toLocaleDateString("vi-VN")].join(" · "),
          ]}
        />
      </Link>
    </li>
  );
}
