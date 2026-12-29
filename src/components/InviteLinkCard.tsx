import { ChoiceRow } from "@/components/form/ChoiceRow";
import { OpenLinkButton } from "@/components/OpenLinkButton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { IconLink, IconShare2, IconTrash, IconX } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { FormSection } from "@/components/form/FormSection";
import {
  createClanInvite,
  listClanInvites,
  revokeClanInvite,
  type InviteRole,
} from "@/lib/queries/clan-invites";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const ROLE_LABEL: Record<InviteRole, string> = lazyMessages({
  viewer: msg`Xem & góp ý`,
  editor: msg`Biên tập`,
}) as Record<InviteRole, string>;
const ROLE_DESC: Record<InviteRole, string> = lazyMessages({
  viewer: msg`Xem cây + đề xuất bổ sung (bạn duyệt mới vào cây). An toàn nhất.`,
  editor: msg`Sửa cây trực tiếp. Dùng cho người thân tin cậy.`,
}) as Record<InviteRole, string>;

/**
 * Mời bằng LINK — admin tạo 1 link dùng nhiều lần (chọn quyền), gửi vào
 * nhóm họ Zalo/Facebook. Người thân bấm vào → đăng nhập → tự tham gia.
 */
export function InviteLinkCard({
  clanId,
  clanName,
  lead,
  onCancel,
}: {
  clanId: string;
  clanName: string;
  /** Hàng đứng đầu cùng nhóm form (vd. ô "Cách mời"). */
  lead?: ReactNode;
  onCancel: () => void;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [role, setRole] = useState<InviteRole>("viewer");

  const key = ["clan-invites", clanId];
  const { data: invites } = useQuery({
    queryKey: key,
    queryFn: () => listClanInvites(clanId),
  });

  const createM = useMutation({
    mutationFn: () => createClanInvite(clanId, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      toast.success(t`Đã tạo link mời`);
    },
    onError: (e) =>
      toast.error(t`Không tạo được`, { description: (e as Error).message }),
  });
  const revokeM = useMutation({
    mutationFn: (id: string) => revokeClanInvite(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      toast.success(t`Đã thu hồi link`);
    },
    onError: (e) =>
      toast.error(t`Không thu hồi được`, { description: (e as Error).message }),
  });

  const urlFor = (token: string) => `${window.location.origin}/join/${token}`;
  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(urlFor(token));
      toast.success(t`Đã chép link — dán vào nhóm họ Zalo/Facebook để mời.`);
    } catch {
      toast.error(t`Không chép được link`);
    }
  }
  async function share(token: string) {
    const url = urlFor(token);
    const text = t`Mời bạn tham gia gia phả dòng họ ${clanName}`;
    const nav = navigator as Navigator & {
      share?: (d: unknown) => Promise<void>;
    };
    if (nav.share) {
      try {
        await nav.share({ title: clanName, text, url });
      } catch {
        /* người dùng huỷ — bỏ qua */
      }
    } else {
      copy(token);
    }
  }

  return (
    <div className="flex flex-1 flex-col space-y-3">
      <FormSection>
        {lead}
        <p className="field-row-hint">
          <Trans>Tạo 1 link gửi vào nhóm họ (Zalo/Facebook). Người thân bấm vào, đăng nhập là tham gia được — không cần biết trước hay đăng ký sẵn.</Trans>
        </p>
        <div role="radiogroup" aria-label={t`Quyền khi tham gia`}>
          <p aria-hidden="true" className="field-row-hint !pb-0 !text-foreground">{t`Quyền khi tham gia`}</p>
          {(["viewer", "editor"] as InviteRole[]).map((r) => (
            <ChoiceRow key={r} type="radio" name="invite-link-role" checked={role === r} onChange={() => setRole(r)} label={ROLE_LABEL[r]} note={ROLE_DESC[r]} />
          ))}
        </div>
        {invites?.map((inv) => (
          <div key={inv.id} className="flex items-center gap-1 py-2 pl-[46px] pr-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                <Trans>
                  {ROLE_LABEL[inv.role]}{" "}
                  <span className="text-muted-foreground font-normal">
                    · {inv.use_count} lượt tham gia
                  </span>
                </Trans>
              </p>
              <p className="truncate text-xs text-muted-foreground">{urlFor(inv.token)}</p>
            </div>
            <Button size="icon-sm" type="button" variant="ghost" className="shrink-0" aria-label={t`Chép link`} title={t`Chép link`} onClick={() => copy(inv.token)}>
              <IconLink className="h-4 w-4" />
            </Button>
            <OpenLinkButton url={urlFor(inv.token)} className="shrink-0" />
            <Button size="icon-sm" type="button" variant="ghost" className="shrink-0" aria-label={t`Chia sẻ link`} title={t`Chia sẻ link`} onClick={() => share(inv.token)}>
              <IconShare2 className="h-4 w-4" />
            </Button>
            <Button size="icon-sm" type="button" variant="destructive-ghost" className="shrink-0" aria-label={t`Thu hồi link`} title={t`Thu hồi link`} disabled={revokeM.isPending} onClick={() => revokeM.mutate(inv.id)}>
              <IconTrash className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </FormSection>
      <FormActions>
        <Button type="button" variant="outline" onClick={onCancel}><IconX />{t`Huỷ`}</Button>
        <Button type="button" onClick={() => createM.mutate()} disabled={createM.isPending}>
          <IconLink className="h-4 w-4 mr-1.5" />
          {createM.isPending ? t`Đang tạo…` : t`Gửi lời mời`}
        </Button>
      </FormActions>
    </div>
  );
}
