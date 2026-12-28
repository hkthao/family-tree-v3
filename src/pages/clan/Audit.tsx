import { FilterGroup } from "@/components/form/FilterGroup";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";

import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { DividedList } from "@/components/DividedList";
import { useToast } from "@/components/Toast";
import {
  IconArrowRight,
  IconChevronUp,
  IconMore,
  IconPencil,
  IconRefresh,
  IconUndo,
  IconUsers,
} from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useUrlPatch } from "@/hooks/useUrlState";
import {
  canEditClan,
  effectiveRole,
  useClanContext,
} from "@/hooks/useClanContext";
import { invalidateClanData } from "@/lib/cache";
import {
  isRestorableEntity,
  listAudit,
  restoreAuditEntry,
  type AuditAction,
  type AuditEntity,
  type AuditRow,
} from "@/lib/queries/audit";
import { queryKeys } from "@/lib/queries/keys";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const PAGE_SIZE = 15;

const ENTITY_LABEL: Record<AuditEntity, string> = lazyMessages({
  person: msg`Người`,
  family: msg`Gia đình`,
  branch: "Chi",
  person_link: msg`Liên kết dòng họ`,
}) as Record<AuditEntity, string>;

const ACTION_LABEL: Record<AuditAction, string> = lazyMessages({
  insert: msg`Thêm mới`,
  update: msg`Sửa`,
  delete: msg`Xoá`,
}) as Record<AuditAction, string>;

export default function Audit({
  onRestoreAvailabilityChange,
}: {
  onRestoreAvailabilityChange?: (available: boolean) => void;
}) {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const qc = useQueryClient();

  const canEdit = canEditClan(clan);
  if (effectiveRole(clan) === null)
    return <Navigate to={`/clans/${clan.id}`} replace />;

  // Filters live in the URL so Back from a restore / detail keeps the
  // page + filters. See useUrlState.ts. Each select also resets the
  // page, written in one patch() to avoid clobbering.
  const [sp] = useSearchParams();
  const patch = useUrlPatch();
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const entityType = (sp.get("type") ?? "") as AuditEntity | "";
  const action = (sp.get("act") ?? "") as AuditAction | "";
  const setPage = (n: number) => patch({ page: n <= 1 ? null : String(n) });
  // Ô tìm: gõ xong 300ms mới ghi URL (?q=) và về trang đầu.
  const search = sp.get("q") ?? "";
  const [searchText, setSearchText] = useState(search);
  useEffect(() => {
    const h = setTimeout(() => {
      if (searchText !== search)
        patch({ q: searchText.trim() || null, page: null });
    }, 300);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const params = {
    page,
    pageSize: PAGE_SIZE,
    entityType: entityType || null,
    action: action || null,
    search: search || null,
  };

  const { data, isFetching } = useQuery({
    queryKey: queryKeys.audit(clan.id, userId, params),
    queryFn: () => listAudit(clan.id, params),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  });

  const canRestore =
    canEdit && Boolean(data?.rows.some((row) => isRestorableEntity(row.entity_type)));
  useEffect(() => {
    onRestoreAvailabilityChange?.(canRestore);
    return () => onRestoreAvailabilityChange?.(false);
  }, [canRestore, onRestoreAvailabilityChange]);

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-3">
      {/* Tìm theo tên + icon Tuỳ chọn trong ô; lọc đối tượng / hành động nằm trong ngăn kéo (kiểu chung của app). */}
      <CollapsibleFilters
        activeCount={(entityType ? 1 : 0) + (action ? 1 : 0)}
        onReset={() => patch({ type: null, act: null, page: null })}
        title={t`Lọc nhật ký`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm trong nhật ký`}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t`Tìm theo tên người, gia đình, chi…`}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        
          <Select
            aria-label={t`Lọc theo đối tượng`}
            value={entityType}
            onChange={(e) =>
              patch({ type: e.target.value || null, page: null })
            }
            icon={<IconUsers />}
            className="w-full"
          >
            <option value="">{t`Mọi đối tượng`}</option>
            <option value="person">{t`Người`}</option>
            <option value="family">{t`Gia đình`}</option>
            <option value="branch">{t`Chi`}</option>
            <option value="person_link">{t`Liên kết dòng họ`}</option>
          </Select>
          <Select
            aria-label={t`Lọc theo hành động`}
            value={action}
            onChange={(e) => patch({ act: e.target.value || null, page: null })}
            icon={<IconPencil />}
            className="w-full"
          >
            <option value="">{t`Mọi hành động`}</option>
            <option value="insert">{t`Thêm mới`}</option>
            <option value="update">{t`Sửa`}</option>
            <option value="delete">{t`Xoá`}</option>
          </Select>
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {!data ? (
        <p className="text-muted-foreground">{t`Đang tải…`}</p>
      ) : data.rows.length === 0 ? (
        <EmptyState
          icon={<IconRefresh className="h-10 w-10" />}
          title={t`Chưa có thay đổi nào`}
          description={t`Mỗi lần thêm / sửa / xoá người, gia đình hay chi sẽ xuất hiện ở đây. Editor có thể khôi phục bằng một nút bấm.`}
        />
      ) : (
        <DividedList as="ul" inset="icon" className="border shadow-sm">
          {data.rows.map((r) => (
            <AuditItem
              key={r.id}
              row={r}
              canRestore={canEdit}
              onRestored={async () => {
                await qc.invalidateQueries({
                  queryKey: queryKeys.audit(clan.id, userId, params),
                });
                await invalidateClanData(qc, clan.id);
              }}
            />
          ))}
        </DividedList>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        total={data?.total ?? 0}
        pageSize={PAGE_SIZE}
        unit={t`thay đổi`}
        isFetching={isFetching}
        onPageChange={setPage}
      />
    </div>
  );
}

function AuditItem({
  row,
  canRestore,
  onRestored,
}: {
  row: AuditRow;
  canRestore: boolean;
  onRestored: () => Promise<void> | void;
}) {
  const confirm = useConfirm();
  const toast = useToast();
  const [expanded, setExpanded] = useState(false);

  const restoreM = useMutation({
    mutationFn: () => restoreAuditEntry(row.id),
    onSuccess: () => {
      onRestored();
      toast.success(t`Đã khôi phục`);
    },
    onError: (e) =>
      toast.error(t`Không khôi phục được`, {
        description: (e as Error).message,
      }),
  });

  const name =
    (row.before as Record<string, unknown> | null)?.full_name ??
    (row.after as Record<string, unknown> | null)?.full_name ??
    (row.before as Record<string, unknown> | null)?.name ??
    (row.after as Record<string, unknown> | null)?.name ??
    null;

  const dateFull = new Date(row.changed_at).toLocaleString("vi-VN");
  const dateShort = formatAuditRelative(row.changed_at);
  const canRestoreEntry = canRestore && isRestorableEntity(row.entity_type);
  const canViewDetail = row.entity_type === "person";

  return (
    <li className="hover:bg-soft transition-colors">
      {/* Compact row — 1 dòng cho mọi info chính */}
      <div className="flex items-center gap-3 px-3 sm:px-4 py-2.5">
        {/* Action badge */}
        <span
          className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium shrink-0 ${ACTION_BADGE[row.action]}`}
          title={t`Hành động: ${ACTION_LABEL[row.action]}`}
        >
          {ACTION_LABEL[row.action]}
        </span>

        {/* Entity + name */}
        <div className="flex-1 min-w-0 flex items-baseline gap-1.5 truncate">
          <span className="text-xs text-muted-foreground shrink-0">
            {ENTITY_LABEL[row.entity_type]}
          </span>
          {name !== null && (
            <span className="text-sm font-medium truncate">{String(name)}</span>
          )}
        </div>

        {/* Date */}
        <time
          className="hidden sm:block text-xs text-muted-foreground tabular-nums shrink-0"
          dateTime={row.changed_at}
          title={dateFull}
        >
          {dateShort}
        </time>

        {/* Gộp các thao tác vào menu để hàng nhật ký dễ đọc trên điện thoại. */}
        <details className="group relative shrink-0">
          <summary className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-md text-muted-foreground hover:bg-soft hover:text-foreground [&::-webkit-details-marker]:hidden" aria-label={t`Thao tác nhật ký`}>
            <IconMore className="h-5 w-5" />
          </summary>
          <div className="absolute right-0 top-full z-20 mt-1 min-w-48 rounded-xl border bg-card p-1 shadow-lg">
          {canViewDetail && (
            <Button size="sm"
              asChild
              variant="ghost"
              className="min-h-11 w-full justify-start whitespace-nowrap text-muted-foreground hover:text-foreground"
            >
              <Link
                to={`/clans/${row.clan_id}/people/${row.entity_id}`}
                aria-label={t`Xem trang chi tiết`}
                title={t`Xem trang chi tiết`}
              >
                <IconArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
          {canRestoreEntry && (
            <Button size="sm"
              variant="ghost"
              data-testid="audit-restore-button"
              disabled={restoreM.isPending}
              onClick={async () => {
                const ok = await confirm({
                  title:
                    row.action === "delete"
                      ? t`Khôi phục về trạng thái trước khi xoá?`
                      : t`Khôi phục về trạng thái trước khi sửa?`,
                  confirmLabel: t`Khôi phục`,
                });
                if (ok) restoreM.mutate();
              }}
              aria-label={t`Khôi phục`}
              title={
                restoreM.isPending
                  ? t`Đang khôi phục…`
                  : t`Khôi phục về trạng thái trước`
              }
              className="min-h-11 w-full justify-start whitespace-nowrap text-primary disabled:opacity-50"
            >
              <IconUndo className="h-4 w-4" />
              {t`Khôi phục`}
            </Button>
          )}
          <Button size="sm"
            variant="ghost"
            onClick={() => setExpanded((x) => !x)}
            aria-label={expanded ? t`Thu gọn` : "Xem JSON diff"}
            title={expanded ? t`Thu gọn` : t`Xem JSON diff trước/sau`}
            aria-expanded={expanded}
            className="min-h-11 w-full justify-start whitespace-nowrap text-muted-foreground hover:text-foreground"
          >
            <IconChevronUp
              className={`h-4 w-4 transition-transform ${
                expanded ? "" : "rotate-180"
              }`}
            />
            {expanded ? t`Thu gọn` : t`Xem chi tiết`}
          </Button>
          </div>
        </details>
      </div>

      {restoreM.isSuccess && (
        <p className="px-4 pb-2 text-xs text-accent">{t`✓ Đã khôi phục`}</p>
      )}
      {restoreM.error && (
        <Alert variant="destructive" className="mx-3 mb-2">
          <AlertDescription>
            {(restoreM.error as Error).message}
          </AlertDescription>
        </Alert>
      )}

      {expanded && (
        <div className="border-t bg-muted/10 px-3 sm:px-4 py-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {row.before && (
              <div>
                <p className="font-medium mb-1 text-muted-foreground">
                  {t`Trước`}
                </p>
                <pre className="bg-card rounded p-2 overflow-x-auto max-h-64 border">
                  {JSON.stringify(row.before, null, 2)}
                </pre>
              </div>
            )}
            {row.after && (
              <div>
                <p className="font-medium mb-1 text-muted-foreground">{t`Sau`}</p>
                <pre className="bg-card rounded p-2 overflow-x-auto max-h-64 border">
                  {JSON.stringify(row.after, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

const ACTION_BADGE: Record<AuditAction, string> = {
  insert:
    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
  update:
    "bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/30",
  delete: "bg-destructive/10 text-destructive border border-destructive/30",
};

/**
 * "vừa xong" / "10 phút" / "Hôm qua" / "5 ngày" / dd/MM/yyyy — khớp
 * format relative dùng ở Board + Announcements.
 */
function formatAuditRelative(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diffMs = now - then;
  const diffMin = Math.round(diffMs / 60_000);
  const diffHr = Math.round(diffMs / 3_600_000);
  const diffDay = Math.round(diffMs / 86_400_000);
  if (diffMin < 1) return t`vừa xong`;
  if (diffMin < 60) return t`${diffMin} phút`;
  if (diffHr < 24) return t`${diffHr} giờ`;
  if (diffDay === 1) return t`Hôm qua`;
  if (diffDay < 7) return t`${diffDay} ngày`;
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}
