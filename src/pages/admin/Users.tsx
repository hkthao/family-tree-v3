import { ADMIN_ROW_CLASS, AdminRowContent } from "@/pages/admin/AdminRowContent";
import { FilterGroup } from "@/components/form/FilterGroup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Chip } from "@/components/Chip";
import { DividedList } from "@/components/DividedList";
import { ListItemRow } from "@/components/ListItemRow";
import { IconPencil, IconTrash, IconUsers } from "@/components/icons";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import {
  IconBuildings,
  IconChevronRight,
  IconCalendar,
  IconLock,
  IconMail,
  IconSearch,
  IconShield,
  IconTag,
  IconUser,
} from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { CheckRow } from "@/components/form/CheckRow";
import { AdminDrawerActions } from "@/pages/admin/AdminDrawerActions";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { Select } from "@/components/ui/select";
import { LIST_PAGE_SIZE_OPTIONS, useClientPaging, useSearchBox } from "@/hooks/useClientPaging";
import { formatDate, formatDateTime } from "@/lib/formatDate";
import {
  adminAction,
  listAllProfiles,
  listClansForUser,
  updateProfileMaxClans,
  type AdminProfileRow,
} from "@/lib/queries/admin";
import { queryKeys } from "@/lib/queries/keys";
import { unaccent } from "@/lib/unaccent";
import { RefreshIconButton } from "@/pages/admin/shared";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
type StatusFilter = "" | "admin" | "suspended";

/** Trạng thái ngăn kéo: xem (chỉ đọc) hoặc sửa một tài khoản. */
type PanelState = { mode: "view" | "edit"; profile: AdminProfileRow } | null;

export function UsersTab({ callerId }: { callerId: string }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();
  const { q, text, setText } = useSearchBox();
  const [status, setStatus] = useState<StatusFilter>("");
  const [panel, setPanel] = useState<PanelState>(null);
  const closePanel = () => setPanel(null);

  const { data: profiles, isLoading, refetch, isFetching } = useQuery({
    queryKey: queryKeys.adminProfiles(),
    queryFn: () => listAllProfiles(),
    // Admin cần dữ liệu mới nhất; ghi đè staleTime dài toàn cục để PWA
    // không hiển thị danh sách cũ (kéo theo tìm kiếm sai vì lọc trên
    // tập dữ liệu cũ). Vẫn có nút Tải lại để chủ động fetch.
    staleTime: 0,
    refetchOnMount: "always",
  });

  const filtered = useMemo(() => {
    const needle = unaccent(q.trim());
    return (profiles ?? []).filter((p) => {
      if (status === "admin" && !p.is_platform_admin) return false;
      if (status === "suspended" && !p.is_suspended) return false;
      if (!needle) return true;
      return (
        unaccent(p.display_name ?? "").includes(needle) || unaccent(p.email ?? "").includes(needle)
      );
    });
  }, [profiles, q, status]);
  const paging = useClientPaging(filtered);

  const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.adminProfiles() });

  const deleteM = useMutation({
    mutationFn: (id: string) => adminAction({ action: "delete", target_user_id: id }),
    onSuccess: () => {
      invalidate();
      closePanel();
      toast.success(t`Đã xoá tài khoản`);
    },
    onError: (e) => toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });
  const deleteProfile = async (profile: AdminProfileRow) => {
    const ok = await confirm({
      title: t`Bạn có chắc muốn xoá vĩnh viễn ${profile.display_name ?? profile.email ?? t`user này`}?`,
      description: t`Mọi clan họ sở hữu sẽ thành owner_id = null. Không khôi phục được.`,
      confirmLabel: t`Xoá tài khoản`,
      destructive: true,
    });
    if (ok) deleteM.mutate(profile.id);
  };

  return (
    <div className="space-y-3">
      {/* Trạng thái nằm trong ngăn kéo của phễu — như Danh bạ. */}
      <CollapsibleFilters
        activeCount={status ? 1 : 0}
        onReset={() => {
          setStatus("");
          paging.patchAndResetPage({});
        }}
        title={t`Lọc người dùng`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm người dùng theo tên hoặc email`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t`Tìm theo tên hoặc email`}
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
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as StatusFilter);
              paging.patchAndResetPage({});
            }}
            aria-label={t`Lọc theo trạng thái`}
            icon={<IconTag />}
            className="w-full"
          >
            <option value="">{t`Mọi tài khoản`}</option>
            <option value="admin">Platform admin</option>
            <option value="suspended">{t`Đã khoá`}</option>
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
          title={q || status ? t`Không có tài khoản nào khớp` : t`Chưa có tài khoản nào`}
          description={q || status ? t`Thử bỏ bớt bộ lọc hoặc từ khoá.` : undefined}
        />
      )}

      {filtered.length > 0 && (
        <DividedList as="ul" inset="icon" className="border shadow-sm">
          {paging.paged.map((p) => (
            <UserRow
              key={p.id}
              profile={p}
              isSelf={p.id === callerId}
              onOpen={() => setPanel({ mode: "view", profile: p })}
              onEdit={() => setPanel({ mode: "edit", profile: p })}
              onDelete={() => void deleteProfile(p)}
            />
          ))}
        </DividedList>
      )}

      {filtered.length > 0 && (
        <Pagination
          page={paging.page}
          totalPages={paging.totalPages}
          total={paging.total}
          pageSize={paging.pageSize}
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}

      <SidePanel
        open={panel !== null}
        title={panel?.mode === "edit" ? t`Sửa người dùng` : t`Người dùng`}
        subtitle={(panel?.profile.display_name ?? panel?.profile.email ?? undefined) ?? t`Quyền và trạng thái.`}
        onClose={closePanel}
        guard={panel?.mode === "edit"}
      >
        {panel && (
          <UserForm
            key={`${panel.mode}-${panel.profile.id}`}
            profile={panel.profile}
            isSelf={panel.profile.id === callerId}
            readOnly={panel.mode === "view"}
            onEdit={() => setPanel({ mode: "edit", profile: panel.profile })}
            onCancel={() =>
              setPanel(panel.mode === "edit" ? { mode: "view", profile: panel.profile } : null)
            }
            onSaved={() => {
              closePanel();
              invalidate();
            }}
            onDelete={() => deleteProfile(panel.profile)}
          />
        )}
      </SidePanel>
    </div>
  );
}

function UserRow({
  profile,
  isSelf,
  onOpen,
  onEdit,
  onDelete,
}: {
  profile: AdminProfileRow;
  isSelf: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const registered = formatDate(profile.created_at);
  const name = profile.display_name ?? profile.email ?? profile.id;
  return (
    <ListItemRow onClick={onOpen} multiline={!!profile.email && profile.email !== name} chevron label={t`Thao tác với ${name}`} actions={[
      { label: t`Sửa`, icon: <IconPencil />, onSelect: onEdit },
      ...(!isSelf ? [{ label: t`Xoá`, icon: <IconTrash />, onSelect: onDelete }] : []),
    ]} tapClassName={ADMIN_ROW_CLASS}>
        <AdminRowContent
          icon={<IconUser />}
          aside={
            <span className="block truncate text-xs text-muted-foreground" title={formatDateTime(profile.created_at) ?? undefined}>
              {[registered, t`tối đa ${profile.max_clans} họ`].filter(Boolean).join(" · ")}
            </span>
          }
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-medium">{name}</span>
            {profile.is_platform_admin && <span role="img" aria-label="Platform admin" title="Platform admin" className="shrink-0 text-primary"><IconShield className="size-4" /></span>}
            {profile.is_suspended && <Chip tone="danger" icon={<IconLock />}>{t`Đã khoá`}</Chip>}
            {isSelf && <Chip tone="neutral">{t`Bạn`}</Chip>}
          </span>
          {/* Tên đã là email thì không lặp lại. */}
          {profile.email && profile.email !== name && <span className="block truncate text-sm text-muted-foreground">{profile.email}</span>}
        </AdminRowContent>
    </ListItemRow>
  );
}

function UserForm({
  profile,
  isSelf,
  readOnly,
  onEdit,
  onCancel,
  onSaved,
  onDelete,
}: {
  profile: AdminProfileRow;
  isSelf: boolean;
  readOnly: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: () => void;
  onDelete: () => void;
}) {
  const toast = useToast();
  const [maxClans, setMaxClans] = useState(String(profile.max_clans));
  const [isAdmin, setIsAdmin] = useState(profile.is_platform_admin);
  const [suspended, setSuspended] = useState(profile.is_suspended);

  const { data: clans } = useQuery({
    queryKey: queryKeys.adminUserClans(profile.id),
    queryFn: () => listClansForUser(profile.id),
  });

  const changed =
    String(profile.max_clans) !== maxClans ||
    isAdmin !== profile.is_platform_admin ||
    suspended !== profile.is_suspended;

  const saveM = useMutation({
    // Chỉ gọi những thao tác thật sự đổi; dừng ở lỗi đầu tiên để không ghi dở dang âm thầm.
    mutationFn: async () => {
      if (String(profile.max_clans) !== maxClans) {
        await updateProfileMaxClans(profile.id, Number(maxClans));
      }
      if (isAdmin !== profile.is_platform_admin) {
        await adminAction({
          action: "grant_platform_admin",
          target_user_id: profile.id,
          grant: isAdmin,
        });
      }
      if (suspended !== profile.is_suspended) {
        await adminAction({
          action: suspended ? "suspend" : "unsuspend",
          target_user_id: profile.id,
        });
      }
    },
    onSuccess: () => {
      toast.success(t`Đã cập nhật tài khoản`);
      onSaved();
    },
    onError: (e) => toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed) saveM.mutate();
      }}
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        <FormSection title={t`Thông tin tài khoản`} icon={<IconUser />} subtitle={t`Tên, quyền và trạng thái.`} footer={t`Platform admin và khoá tài khoản không thể tự thay đổi trên tài khoản đang đăng nhập.`}>
          <TextField placeholder={t`Vd: Nguyễn Văn A`} id="u-name" label={t`Tên hiển thị`} icon={<IconUser />} value={profile.display_name ?? ""} readOnly />
          <TextField id="u-email" label="Email" icon={<IconMail />} value={profile.email ?? ""} readOnly />
          <TextField
            id="u-created"
            label={t`Ngày đăng ký`}
            icon={<IconCalendar />}
            value={formatDateTime(profile.created_at) ?? ""}
            readOnly
          />
          <TextField placeholder={t`Vd: 3`}
            id="u-max"
            label={t`Giới hạn số dòng họ`}
            icon={<IconBuildings />}
            type="number"
            min={0}
            max={100}
            value={maxClans}
            onChange={(e) => setMaxClans(e.target.value)}
          />
          <CheckRow icon={<IconShield />} checked={isAdmin} disabled={isSelf} onChange={(e) => setIsAdmin(e.target.checked)} label="Platform admin" note={<Trans>Toàn quyền quản trị nền tảng.{isSelf && " Không tự đổi quyền của chính mình."}</Trans>} />
          <CheckRow icon={<IconLock />} checked={suspended} disabled={isSelf} onChange={(e) => setSuspended(e.target.checked)} label={t`Khoá tài khoản`} note={<Trans>Tài khoản bị khoá không đăng nhập được.{isSelf && " Không tự khoá chính mình."}</Trans>} />
        </FormSection>
      </ReadOnlyFieldset>

      <FormSection title={t`Thuộc dòng họ`} icon={<IconUsers />} subtitle={t`Các dòng họ tài khoản này tham gia.`}>
        {clans === undefined ? (
          <p className="px-4 py-3 text-muted-foreground">{t`Đang tải…`}</p>
        ) : clans.length === 0 ? (
          <p className="px-4 py-3 text-muted-foreground">{t`Không thuộc dòng họ nào.`}</p>
        ) : (
          clans.map((c) => (
            <Link key={c.clan_id} to={`/clans/${c.clan_id}`} className="flex min-h-[52px] items-center gap-2.5 px-4 py-2 hover:bg-hover">
              <IconBuildings className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base">{c.clan_name}</span>
                <span className="block text-[13px] text-muted-foreground">{c.role}</span>
              </span>
              <IconChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          ))
        )}
      </FormSection>

      {saveM.error && (
        <Alert variant="destructive">
          <AlertDescription>{(saveM.error as Error).message}</AlertDescription>
        </Alert>
      )}

      <AdminDrawerActions
        readOnly={readOnly}
        onEdit={onEdit}
        onCancel={onCancel}
        onDelete={onDelete}
        deleteDisabled={isSelf}
        saving={saveM.isPending}
        canSave={changed}
      />
    </form>
  );
}
