import { FilterGroup } from "@/components/form/FilterGroup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Chip } from "@/components/Chip";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import {
  IconBuildings,
  IconGlobe,
  IconLock,
  IconScroll,
  IconSearch,
  IconTag,
  IconUser,
  IconUsers,
} from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { RecordDates } from "@/components/RecordDates";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ViewEditActions } from "@/components/ui/view-edit-actions";
import { LIST_PAGE_SIZE_OPTIONS, useClientPaging, useSearchBox } from "@/hooks/useClientPaging";
import {
  listAllClans,
  listClanManagers,
  updateClanLimits,
  type AdminClanRow,
  type ClanManager,
} from "@/lib/queries/admin";
import { queryKeys } from "@/lib/queries/keys";
import { unaccent } from "@/lib/unaccent";
import { RefreshIconButton } from "@/pages/admin/shared";

import { t } from "@lingui/core/macro";
type VisibilityFilter = "" | "public" | "private";

/** Trạng thái ngăn kéo: xem (chỉ đọc) hoặc sửa hạn mức một dòng họ. */
type PanelState = { mode: "view" | "edit"; clan: AdminClanRow } | null;

export function ClansTab() {
  const qc = useQueryClient();
  const { q, text, setText } = useSearchBox();
  const [visibility, setVisibility] = useState<VisibilityFilter>("");
  const [panel, setPanel] = useState<PanelState>(null);
  const closePanel = () => setPanel(null);

  const { data: clans, isLoading, refetch, isFetching } = useQuery({
    queryKey: queryKeys.adminClans(),
    queryFn: () => listAllClans(),
    // Xem ghi chú ở UsersTab: dữ liệu mới nhất + nút Tải lại cho PWA.
    staleTime: 0,
    refetchOnMount: "always",
  });

  const filtered = useMemo(() => {
    const needle = unaccent(q.trim());
    return (clans ?? []).filter(
      (c) =>
        (!visibility || c.visibility === visibility) && (!needle || unaccent(c.name).includes(needle)),
    );
  }, [clans, q, visibility]);
  const paging = useClientPaging(filtered);
  const pageIds = paging.paged.map((c) => c.id);
  const { data: managers } = useQuery({
    queryKey: [...queryKeys.adminClans(), "managers", pageIds],
    queryFn: () => listClanManagers(pageIds),
    enabled: pageIds.length > 0,
  });

  return (
    <div className="space-y-3">
      <CollapsibleFilters
        activeCount={visibility ? 1 : 0}
        onReset={() => {
          setVisibility("");
          paging.patchAndResetPage({});
        }}
        title={t`Lọc dòng họ`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm dòng họ theo tên`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t`Tìm dòng họ theo tên — gõ không dấu cũng được`}
            rightSlot={
              <>
                <RefreshIconButton onClick={() => refetch()} busy={isFetching} compact />
                {toggle}
              </>
            }
          />
        )}
      >
          <FilterGroup>
        
          <Select
            value={visibility}
            onChange={(e) => {
              setVisibility(e.target.value as VisibilityFilter);
              paging.patchAndResetPage({});
            }}
            aria-label={t`Lọc theo chế độ hiển thị`}
            icon={<IconTag />}
            className="w-full"
          >
            <option value="">{t`Mọi dòng họ`}</option>
            <option value="public">{t`Công khai`}</option>
            <option value="private">{t`Riêng tư`}</option>
          </Select>
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {isLoading && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      )}

      {!isLoading && filtered.length === 0 && (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={q || visibility ? t`Không có dòng họ nào khớp` : t`Chưa có dòng họ nào`}
          description={q || visibility ? t`Thử bỏ bớt bộ lọc hoặc từ khoá.` : undefined}
        />
      )}

      {filtered.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {paging.paged.map((c) => (
            <ClanRow key={c.id} clan={c} managers={managers ? (managers[c.id] ?? []) : undefined} onOpen={() => setPanel({ mode: "view", clan: c })} />
          ))}
        </ul>
      )}

      {filtered.length > 0 && (
        <Pagination
          page={paging.page}
          totalPages={paging.totalPages}
          total={paging.total}
          pageSize={paging.pageSize}
          unit={t`dòng họ`}
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}

      <SidePanel
        open={panel !== null}
        title={panel?.mode === "edit" ? t`Sửa hạn mức dòng họ` : t`Dòng họ`}
        subtitle={panel?.clan.name}
        onClose={closePanel}
        guard={panel?.mode === "edit"}
      >
        {panel && (
          <ClanForm
            key={`${panel.mode}-${panel.clan.id}`}
            clan={panel.clan}
            managers={managers ? (managers[panel.clan.id] ?? []) : undefined}
            readOnly={panel.mode === "view"}
            onEdit={() => setPanel({ mode: "edit", clan: panel.clan })}
            onCancel={() =>
              setPanel(panel.mode === "edit" ? { mode: "view", clan: panel.clan } : null)
            }
            onSaved={() => {
              closePanel();
              qc.invalidateQueries({ queryKey: queryKeys.adminClans() });
            }}
          />
        )}
      </SidePanel>
    </div>
  );
}

const managerLabel = (m: ClanManager) =>
  [m.name, m.email].filter(Boolean).join(" · ") || t`(chưa có tên)`;

/** Số → ô nhập. `null` (chưa đặt) và `undefined` (dữ liệu cũ) đều thành rỗng. */
function ClanRow({
  clan,
  managers,
  onOpen,
}: {
  clan: AdminClanRow;
  /** undefined = đang tải. */
  managers?: ClanManager[];
  onOpen: () => void;
}) {
  const isPublic = clan.visibility === "public";
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="block w-full p-3 text-left transition-colors hover:bg-soft"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{clan.name}</p>
          {clan.description && (
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{clan.description}</p>
          )}
          {managers && (
            <p className="mt-0.5 flex items-start gap-1.5 text-sm">
              <IconUser className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-words">
                {managers.length === 0
                  ? t`Chưa có người quản trị`
                  : managers.length === 1
                    ? managerLabel(managers[0])
                    : t`${managerLabel(managers[0])} và ${managers.length - 1} người nữa`}
              </span>
            </p>
          )}
          <RecordDates
            createdAt={clan.created_at}
            updatedAt={clan.updated_at}
            className="mt-0.5 truncate text-xs text-muted-foreground/80"
          />
          <div className="mt-2 flex flex-wrap justify-end gap-1.5">
            <Chip tone={isPublic ? "info" : "neutral"} icon={isPublic ? <IconGlobe /> : <IconLock />}>
              {isPublic ? t`Công khai` : t`Riêng tư`}
            </Chip>
            <Chip tone="success" icon={<IconUsers />}>
              {t`${clan.person_count} người`}
            </Chip>
          </div>
        </div>
      </button>
    </li>
  );
}

function ClanForm({
  clan,
  managers,
  readOnly,
  onEdit,
  onCancel,
  onSaved,
}: {
  clan: AdminClanRow;
  managers?: ClanManager[];
  readOnly: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [maxPersons, setMaxPersons] = useState(String(clan.max_persons));
  const [maxUsers, setMaxUsers] = useState(String(clan.max_users));
  const changed =
    String(clan.max_persons) !== maxPersons ||
    String(clan.max_users) !== maxUsers;

  const m = useMutation({
    mutationFn: () =>
      updateClanLimits(clan.id, {
        max_persons: Number(maxPersons),
        max_users: Number(maxUsers),
      }),
    onSuccess: () => {
      toast.success(t`Đã cập nhật giới hạn dòng họ`);
      onSaved();
    },
    onError: (e) => toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed) m.mutate();
      }}
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        <div className="space-y-1.5">
          <Label htmlFor="c-name">{t`Tên dòng họ`}</Label>
          <Input id="c-name" icon={<IconBuildings />} value={clan.name} readOnly />
          <Link to={`/clans/${clan.id}`} className="inline-block text-sm text-primary hover:underline">
            {t`Mở dòng họ →`}
          </Link>
        </div>
        {clan.description && (
          <div className="space-y-1.5">
            <Label htmlFor="c-desc">{t`Mô tả`}</Label>
            <Textarea id="c-desc" value={clan.description} readOnly />
          </div>
        )}

        {managers && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">{t`Người quản trị`}</p>
            {managers.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t`Chưa có người quản trị`}</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {managers.map((m) => (
                  <li key={m.user_id} className="break-words">{managerLabel(m)}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="mp">{t`Giới hạn người`}</Label>
            <Input
              id="mp"
              icon={<IconUsers />}
              type="number"
              min={1}
              value={maxPersons}
              onChange={(e) => setMaxPersons(e.target.value)}
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="mu">{t`Giới hạn tài khoản`}</Label>
            <Input
              id="mu"
              icon={<IconUser />}
              type="number"
              min={1}
              value={maxUsers}
              onChange={(e) => setMaxUsers(e.target.value)}
            />
          </div>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <IconScroll className="h-3.5 w-3.5 shrink-0" />
          {clan.person_count} người hiện có.
        </p>
      </ReadOnlyFieldset>

      {m.error && (
        <Alert variant="destructive">
          <AlertDescription>{(m.error as Error).message}</AlertDescription>
        </Alert>
      )}

      <ViewEditActions
        readOnly={readOnly}
        onEdit={onEdit}
        onCancel={onCancel}
        saving={m.isPending}
        canSave={changed}
      />
    </form>
  );
}
