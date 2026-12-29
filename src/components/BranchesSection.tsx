import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ActionRow } from "@/components/form/ActionRow";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { useState } from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import {
  IconCheck,
  IconPencil,
  IconPlus,
  IconTrash,
  IconTree,
  IconX,
} from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { invalidateClanData } from "@/lib/cache";
import {
  createBranch,
  deleteBranch,
  listBranches,
  updateBranch,
  type BranchRow,
} from "@/lib/queries/branches";
import { queryKeys } from "@/lib/queries/keys";

import { t } from "@lingui/core/macro";
interface Props {
  clanId: string;
  /** When false, render read-only (viewer role). */
  canEdit: boolean;
}

/**
 * Branches (chi họ) management. Embedded inside the clan Settings page so
 * admins/editors can add, rename, or remove sub-lineages. Viewers see the
 * list only. Persons reference branches via persons.branch_id.
 */
export function BranchesSection({ clanId, canEdit }: Props) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const qc = useQueryClient();
  const toast = useToast();

  const { data: branches, isLoading } = useQuery({
    queryKey: queryKeys.branches(clanId, userId),
    queryFn: () => listBranches(clanId),
    enabled: !!userId,
  });

  const [newName, setNewName] = useState("");

  const addM = useMutation({
    mutationFn: () => createBranch({ clan_id: clanId, name: newName.trim() }),
    onSuccess: async () => {
      await invalidateClanData(qc, clanId);
      toast.success(t`Đã thêm chi`, { description: newName.trim() });
      setNewName("");
    },
    onError: (e) =>
      toast.error(t`Không thêm được`, { description: (e as Error).message }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (newName.trim()) addM.mutate();
      }}
      className="space-y-3"
    >
      <FormSection
        title={t`Quản lý chi`}
        footer={
          isLoading
            ? t`Đang tải…`
            : branches && branches.length === 0
              ? canEdit
                ? t`Chưa có chi nào. Thêm chi để lọc danh bạ và đăng ký thông báo riêng.`
                : t`Chưa có chi nào. Quản trị sẽ thêm sau.`
              : undefined
        }
      >
        {(branches ?? []).map((b) => (
          <BranchItem key={b.id} branch={b} clanId={clanId} canEdit={canEdit} />
        ))}
        {canEdit && (
          <TextField
            id="new-branch"
            label={t`Tên chi mới`}
            icon={<IconTree />}
            value={newName}
            maxLength={100}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t`Vd: Chi cả`}
          />
        )}
        {canEdit && (
          <ActionRow
            type="submit"
            icon={<IconPlus />}
            label={addM.isPending ? t`Đang thêm…` : t`Thêm chi`}
            disabled={!newName.trim() || addM.isPending}
          />
        )}
      </FormSection>

      {addM.error && (
        <Alert variant="destructive">
          <AlertDescription>{(addM.error as Error).message}</AlertDescription>
        </Alert>
      )}
    </form>
  );
}

function BranchItem({
  branch,
  clanId,
  canEdit,
}: {
  branch: BranchRow;
  clanId: string;
  canEdit: boolean;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(branch.name);

  const renameM = useMutation({
    mutationFn: () => updateBranch(branch.id, { name }),
    onSuccess: async () => {
      await invalidateClanData(qc, clanId);
      toast.success(t`Đã đổi tên chi`);
      setEditing(false);
    },
    onError: (e) =>
      toast.error(t`Không đổi được`, { description: (e as Error).message }),
  });

  const delM = useMutation({
    mutationFn: () => deleteBranch(branch.id),
    onSuccess: () => {
      invalidateClanData(qc, clanId);
      toast.success(t`Đã xoá chi "${branch.name}"`);
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  if (!canEdit) {
    return (
      <div className="px-4 py-2.5">
        <span>{branch.name}</span>
      </div>
    );
  }

  return (
    <div className="px-4 py-2.5">
      {editing ? (
        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <Input
            icon={<IconTree />}
            placeholder={t`Tên chi / nhánh`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            autoFocus
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={
                !name.trim() || renameM.isPending || name === branch.name
              }
              onClick={() => renameM.mutate()}
            >
              <IconCheck className="h-4 w-4 mr-1.5" />
              {t`Lưu`}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditing(false);
                setName(branch.name);
              }}
            >
              <IconX className="h-4 w-4 mr-1.5" />
              {t`Huỷ`}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span className="flex-1 min-w-0 truncate">{branch.name}</span>
          <div className="flex gap-2 shrink-0">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t`Sửa`}
              onClick={() => setEditing(true)}
            >
              <IconPencil className="h-4 w-4" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-destructive"
              aria-label={t`Xoá`}
              disabled={delM.isPending}
              onClick={async () => {
                const ok = await confirm({
                  title: t`Bạn có chắc muốn xoá chi "${branch.name}"?`,
                  description: t`Các người đang thuộc chi này sẽ không còn chi.`,
                  confirmLabel: t`Xoá`,
                  destructive: true,
                });
                if (ok) delM.mutate();
              }}
            >
              <IconTrash className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
