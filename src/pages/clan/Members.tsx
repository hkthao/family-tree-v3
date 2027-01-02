import { FilterGroup } from "@/components/form/FilterGroup";
import { useUrlState } from "@/hooks/useUrlState";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";

import { Chip, type ChipTone } from "@/components/Chip";
import { ListItemRow } from "@/components/ListItemRow";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { useConfirm } from "@/components/ConfirmDialog";
import { InviteLinkCard } from "@/components/InviteLinkCard";
import { useToast } from "@/components/Toast";
import {
  IconCalendar,
  IconCheck,
  IconLink,
  IconMail,
  IconPencil,
  IconTrash,
  IconSearch,
  IconShield,
  IconTag,
  IconUser,
  IconUserPlus, IconX } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Select } from "@/components/ui/select";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { ViewEditActions } from "@/components/ui/view-edit-actions";
import { useAuth } from "@/hooks/useAuth";
import { useClanContext } from "@/hooks/useClanContext";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
  useUrlFilter,
} from "@/hooks/useClientPaging";
import { unaccent } from "@/lib/unaccent";
import { queryKeys } from "@/lib/queries/keys";
import { getKinshipIndex } from "@/lib/queries/kinship";
import {
  adminSetMemberDisplayName,
  adminSetMemberSelfPerson,
  changeMemberRole,
  inviteMemberByEmail,
  listClanMembers,
  removeMember,
  setMemberSelfVerified,
  type ClanMember,
  type ClanRole,
} from "@/lib/queries/members";

import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { SelectRow } from "@/components/form/SelectRow";
import { CheckRow } from "@/components/form/CheckRow";
import { RichSelect } from "@/components/ui/rich-select";
import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
export default function Members() {
  const { clanId } = useParams<{ clanId: string }>();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();

  const { clan } = useClanContext();

  const { data: members, isLoading } = useQuery({
    queryKey: queryKeys.clanMembers(clanId ?? "", userId),
    queryFn: () => listClanMembers(clanId!),
    enabled: !!clanId && !!userId,
  });

  const [inviteEmail, setInviteEmail] = useState("");
  const [invite, setInvite] = useUrlState("moi", "");
  const [inviteTab, setInviteTab] = useState<"link" | "email">("link");
  const [inviteRole, setInviteRole] = useState<ClanRole>("viewer");
  const [inviteMessage, setInviteMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const inviteMutation = useMutation({
    mutationFn: () =>
      inviteMemberByEmail(clanId!, inviteEmail.trim(), inviteRole),
    onSuccess: async (res) => {
      if (res.ok) {
        setInviteMessage({
          kind: "success",
          text: t`Đã thêm ${inviteEmail} với vai trò ${ROLE_LABEL[inviteRole]}.`,
        });
        toast.success(t`Đã thêm thành viên`, {
          description: `${inviteEmail} — ${ROLE_LABEL[inviteRole]}`,
        });
        setInviteEmail("");
        await queryClient.invalidateQueries({
          queryKey: queryKeys.clanMembers(clanId!, userId),
        });
      } else {
        setInviteMessage({
          kind: "error",
          text:
            res.error === "user_not_found"
              ? t`Không tìm thấy tài khoản có email ${inviteEmail}. Họ cần đăng ký trước.`
              : t`${inviteEmail} đã là thành viên.`,
        });
      }
    },
    onError: (e) => {
      setInviteMessage({ kind: "error", text: (e as Error).message });
      toast.error(t`Không thêm được`, { description: (e as Error).message });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (uid: string) => removeMember(clanId!, uid),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.clanMembers(clanId!, userId),
      });
      setPanel(null);
      toast.success(t`Đã xoá thành viên`);
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });
  const askRemove = async (member: ClanMember) => {
    const ok = await confirm({
      title: t`Bạn có chắc muốn xoá ${member.display_name ?? t`thành viên`} khỏi clan?`,
      description: t`Tài khoản người đó vẫn tồn tại trên hệ thống, chỉ bị gỡ khỏi dòng họ này.`,
      confirmLabel: t`Xoá`,
      destructive: true,
    });
    if (ok) removeMutation.mutate(member.user_id);
  };

  const [panel, setPanel] = useState<PanelState>(null);
  // Từ khoá + vai trò nằm trên URL nên bấm Back vẫn giữ nguyên.
  const {
    q: memberSearch,
    text: memberSearchText,
    setText: setMemberSearchText,
  } = useSearchBox();
  const [roleFilter, setRoleFilter] = useUrlFilter<ClanRole | "">("vai", "");
  const filteredMembers = useMemo(() => {
    const q = unaccent(memberSearch.trim()).toLowerCase();
    return (members ?? []).filter(
      (m) =>
        (!roleFilter || m.role === roleFilter) &&
        (!q ||
          unaccent(m.display_name ?? "")
            .toLowerCase()
            .includes(q)),
    );
  }, [members, memberSearch, roleFilter]);
  const paging = useClientPaging(filteredMembers);

  if (!clanId) return null;
  // Treat platform admin as clan admin everywhere.
  if (clan.myRole !== "admin" && !clan.isPlatformAdmin) {
    return <Navigate to={`/clans/${clanId}/people`} replace />;
  }

  const inviteMethodRow = (
    <SelectRow
      id="invite-method"
      label={t`Cách mời`}
      aria-label={t`Cách mời`}
      icon={<IconLink />}
      value={inviteTab}
      onChange={(e) => setInviteTab(e.target.value as "link" | "email")}
    >
      <option value="link">{t`Bằng link`}</option>
      <option value="email">{t`Bằng email`}</option>
    </SelectRow>
  );

  return (
    <div className="space-y-3">
      <Fab onClick={() => setInvite("1")} label={t`Mời thành viên`} />

      {/* Mời người: nút "+" nổi mở ngăn kéo có hai tab (link / email) thay cho hai thẻ dài trên trang. */}
      <SidePanel
        open={invite === "1"}
        title={t`Mời thành viên`}
        subtitle={clan.name}
        onClose={() => setInvite("")}
        size="lg"
      >
        <div className="flex flex-1 flex-col space-y-4">
          {inviteTab === "link" ? (
            <InviteLinkCard clanId={clanId} clanName={clan.name} lead={inviteMethodRow} onCancel={() => setInvite("")} />
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (inviteEmail.trim()) {
                  setInviteMessage(null);
                  inviteMutation.mutate();
                }
              }}
            >
              <FormSection>
                {inviteMethodRow}
                <p className="field-row-hint">{t`Người được mời cần có sẵn tài khoản (đã đăng ký bằng email tương ứng). Chưa có cơ chế gửi mail mời tự động.`}</p>
                <TextField
                  id="invite_email"
                  label={t`Email`}
                  icon={<IconMail />}
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="vd: anh@example.com"
                />
                <SelectRow id="invite-role" label={t`Vai trò`} icon={<IconShield />} value={inviteRole} onChange={(e) => setInviteRole(e.target.value as ClanRole)}>
                  {(["viewer", "editor", "admin"] as ClanRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </SelectRow>
              </FormSection>
              {inviteMessage && (
                <Alert variant={inviteMessage.kind === "error" ? "destructive" : "default"}>
                  <AlertDescription>{inviteMessage.text}</AlertDescription>
                </Alert>
              )}
              <FormActions>
                <Button type="button" variant="outline" onClick={() => setInvite("")}><IconX />{t`Huỷ`}</Button>
                <Button
                  type="submit"
                  disabled={inviteMutation.isPending || !inviteEmail.trim()}
                >
                  {inviteMutation.isPending ? (
                    t`Đang mời…`
                  ) : (
                    <>
                      <IconUserPlus className="h-4 w-4 mr-1.5" />
                      {t`Mời`}
                    </>
                  )}
                </Button>
              </FormActions>
            </form>
          )}
        </div>
      </SidePanel>

      {/* Vai trò nằm trong ngăn kéo của phễu — như Danh bạ. */}
      <CollapsibleFilters
        activeCount={roleFilter ? 1 : 0}
        onReset={() => {
          paging.patchAndResetPage({ vai: null });
        }}
        title={t`Lọc thành viên`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm thành viên`}
            value={memberSearchText}
            onChange={(e) => {
              setMemberSearchText(e.target.value);
            }}
            placeholder={t`Tìm theo tên…`}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        
          <Select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as ClanRole | "");
            }}
            aria-label={t`Lọc theo vai trò`}
            icon={<IconTag />}
            className="w-full"
          >
            <option value="">{t`Mọi vai trò`}</option>
            {(Object.keys(ROLE_LABEL) as ClanRole[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {isLoading && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      )}

      {!isLoading && filteredMembers.length === 0 && (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={
            memberSearch.trim() || roleFilter
              ? t`Không có thành viên nào khớp`
              : t`Chưa có ai khác`
          }
          description={
            memberSearch.trim() || roleFilter
              ? t`Thử bỏ bớt bộ lọc hoặc từ khoá.`
              : t`Dùng ô email phía trên để mời thành viên — họ cần đăng ký tài khoản trước.`
          }
        />
      )}

      {filteredMembers.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {paging.paged.map((m) => (
            <MemberRow
              key={m.user_id}
              member={m}
              isSelf={m.user_id === userId}
              inviterName={members?.find((x) => x.user_id === m.invited_by && x.user_id !== m.user_id)?.display_name ?? undefined}
              onOpen={() => setPanel({ mode: "view", member: m })}
              actions={! (m.user_id === userId) ? [
                { label: t`Sửa`, icon: <IconPencil />, onSelect: () => setPanel({ mode: "edit", member: m }) },
                { label: t`Xoá`, icon: <IconTrash />, disabled: removeMutation.isPending, onSelect: () => void askRemove(m) },
              ] : [{ label: t`Sửa`, icon: <IconPencil />, onSelect: () => setPanel({ mode: "edit", member: m }) }]}
            />
          ))}
        </ul>
      )}

      {filteredMembers.length > 0 && (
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
        title={panel?.mode === "edit" ? t`Sửa thành viên` : t`Thành viên`}
        subtitle={(panel?.member.display_name ?? undefined) ?? t`Quyền trong dòng họ.`}
        onClose={() => setPanel(null)}
        guard={panel?.mode === "edit"}
      >
        {panel && (
          <MemberForm
            key={`${panel.mode}-${panel.member.user_id}`}
            clanId={clanId}
            member={panel.member}
            isSelf={panel.member.user_id === userId}
            readOnly={panel.mode === "view"}
            onEdit={() => setPanel({ mode: "edit", member: panel.member })}
            onCancel={() =>
              setPanel(
                panel.mode === "edit"
                  ? { mode: "view", member: panel.member }
                  : null,
              )
            }
            onSaved={() => {
              setPanel(null);
              queryClient.invalidateQueries({
                queryKey: queryKeys.clanMembers(clanId, userId),
              });
            }}
            onRemove={async () => {
              await askRemove(panel.member);
            }}
          />
        )}
      </SidePanel>
    </div>
  );
}

/** Trạng thái ngăn kéo: xem (chỉ đọc) hoặc sửa vai trò / xác nhận tự xưng của một thành viên. */
type PanelState = { mode: "view" | "edit"; member: ClanMember } | null;

/** Vai trò: quản trị = chính; biên tập = xanh dương; xem = xám. */
const ROLE_STYLE: Record<
  ClanRole,
  { tone: ChipTone; icon: React.ComponentType<{ className?: string }> }
> = {
  admin: { tone: "primary", icon: IconShield },
  editor: { tone: "info", icon: IconPencil },
  viewer: { tone: "neutral", icon: IconUser },
};

function MemberRow({
  member: m,
  isSelf,
  inviterName,
  onOpen,
  actions,
}: {
  member: ClanMember;
  isSelf: boolean;
  inviterName?: string;
  onOpen: () => void;
  actions?: import("@/components/ui/row-menu").RowAction[];
}) {
  const role = ROLE_STYLE[m.role];
  const RoleIcon = role.icon;
  return (
    <ListItemRow onClick={onOpen} multiline tapClassName="gap-3 px-3.5 py-2.5" label={t`Thao tác với ${m.display_name ?? t`thành viên`}`} actions={actions}>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><IconUser className="size-[22px]" /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            {m.display_name ?? t`(chưa đặt tên)`}
          </p>
          <p className="text-xs text-muted-foreground/80">
            {t`Tham gia`} {new Date(m.created_at).toLocaleDateString("vi-VN")}
            {inviterName && <> · {t`Mời bởi ${inviterName}`}</>}
          </p>
          {m.self_person_id && (
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              {t`Gia phả:`} {m.self_person_full_name ?? t`(người đã xoá)`}
            </p>
          )}
          </div>
        <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-1.5">
            {isSelf && (
              <Chip tone="neutral" icon={<IconUser />}>
                {t`Bạn`}
              </Chip>
            )}
            {m.self_person_id && (
              <Chip
                tone={m.self_person_verified ? "success" : "warning"}
                icon={<IconCheck />}
              >
                {m.self_person_verified ? t`Đã xác nhận` : t`Chờ xác nhận`}
              </Chip>
            )}
            <Chip tone={role.tone} icon={<RoleIcon />}>
              {ROLE_LABEL[m.role]}
            </Chip>
        </div>
    </ListItemRow>
  );
}

function MemberForm({
  clanId,
  member: m,
  isSelf,
  readOnly,
  onEdit,
  onCancel,
  onSaved,
  onRemove,
}: {
  clanId: string;
  member: ClanMember;
  isSelf: boolean;
  readOnly: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: () => void;
  onRemove: () => void;
}) {
  const toast = useToast();
  const [role, setRole] = useState<ClanRole>(m.role);
  const [verified, setVerified] = useState(m.self_person_verified);
  const [name, setName] = useState(m.display_name ?? "");
  const [selfId, setSelfId] = useState(m.self_person_id ?? "");
  const nameChanged = name.trim() !== (m.display_name ?? "");
  const selfChanged = selfId !== (m.self_person_id ?? "");
  const changed =
    role !== m.role ||
    verified !== m.self_person_verified ||
    nameChanged ||
    selfChanged;

  // Danh sách người trong cây để chọn "Tự xưng là" — chỉ tải khi đang sửa.
  const { data: kin } = useQuery({
    queryKey: ["kinship-index", clanId, "member-form"],
    queryFn: () => getKinshipIndex(clanId),
    enabled: !readOnly,
    staleTime: 5 * 60_000,
  });
  const personOptions = useMemo(
    () =>
      (kin?.ordered ?? []).map((p) => ({
        value: p.id,
        label: p.birth_year ? `${p.full_name} (${p.birth_year})` : p.full_name,
      })),
    [kin],
  );

  const saveM = useMutation({
    // Chỉ gọi những thao tác thật sự đổi; dừng ở lỗi đầu tiên.
    mutationFn: async () => {
      if (nameChanged) await adminSetMemberDisplayName(clanId, m.user_id, name);
      if (role !== m.role) await changeMemberRole(clanId, m.user_id, role);
      if (selfChanged) {
        await adminSetMemberSelfPerson(
          clanId,
          m.user_id,
          selfId || null,
          verified,
        );
      } else if (verified !== m.self_person_verified) {
        await setMemberSelfVerified(clanId, m.user_id, verified);
      }
    },
    onSuccess: () => {
      toast.success(t`Đã cập nhật thành viên`);
      onSaved();
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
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
        <FormSection>
          <TextField
            id="mem-name"
            label={t`Tên hiển thị`}
            icon={<IconUser />}
            placeholder={t`Chạm để nhập`}
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            note={readOnly ? undefined : t`Đổi tên ở đây sẽ đổi luôn tên tài khoản, áp dụng cho mọi dòng họ mà người này tham gia.`}
          />
          <TextField
            id="mem-joined"
            label={t`Ngày tham gia`}
            icon={<IconCalendar />}
            value={new Date(m.created_at).toLocaleDateString("vi-VN")}
            readOnly
          />
          <SelectRow
            id="mem-role"
            label={t`Vai trò`}
            icon={<IconShield />}
            value={role}
            disabled={isSelf}
            note={isSelf ? t`Không tự đổi vai trò của chính mình.` : undefined}
            onChange={(e) => setRole(e.target.value as ClanRole)}
          >
            <option value="viewer">{t`Xem`}</option>
            <option value="editor">{t`Biên tập`}</option>
            <option value="admin">{t`Quản trị`}</option>
          </SelectRow>
        {/* Tự xưng: hiện khi thành viên đã chọn mình trong cây. Admin xác nhận để huy hiệu
            "admin đã xác nhận" ở trang phả hệ có ý nghĩa. */}
        {(m.self_person_id || !readOnly) && (
          <>
              {readOnly ? (
                <TextField
                  id="mem-self"
                  label={t`Là ai`}
                  icon={<IconUser />}
                  value={m.self_person_full_name ?? t`(người đã xoá)`}
                  readOnly
                />
              ) : (
                <RichSelect
                  id="mem-self"
                  variant="row"
                  label={t`Là ai`}
                  ariaLabel={t`Là ai`}
                  icon={<IconUser />}
                  value={selfId}
                  onChange={setSelfId}
                  options={[{ value: "", label: t`(Chưa gắn với người nào)` }, ...personOptions]}
                  searchable="always"
                  placeholder={t`(Chưa gắn với người nào)`}
                />
              )}
              {selfId && (
                <Link
                  to={`/clans/${clanId}/people/${selfId}`}
                  className="field-row-link"
                >
                  {t`Mở trang người này →`}
                </Link>
              )}
            {selfId && (
              <CheckRow icon={<IconUser />}
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
                label={t`Xác nhận đúng người`}
                note={t`Bật khi bạn chắc người này đúng là người trong cây.`}
              />
            )}
          </>
        )}
        </FormSection>
      </ReadOnlyFieldset>

      <ViewEditActions
        readOnly={readOnly}
        onEdit={onEdit}
        onCancel={onCancel}
        onDelete={isSelf ? undefined : onRemove}
        saving={saveM.isPending}
        canSave={changed}
      />
    </form>
  );
}

const ROLE_LABEL: Record<ClanRole, string> = lazyMessages({
  admin: msg`Quản trị`,
  editor: msg`Biên tập`,
  viewer: msg`Xem`,
}) as Record<ClanRole, string>;
