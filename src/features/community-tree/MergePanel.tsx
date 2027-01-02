import { Trans } from "@lingui/react/macro";
import { FormSection } from "@/components/form/FormSection";
import { TextAreaField } from "@/components/form/TextAreaField";
import { SelectRow } from "@/components/form/SelectRow";
import { t } from "@lingui/core/macro";
import { useState } from "react";

import { IconCheck, IconUsers, IconX } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Textarea } from "@/components/ui/textarea";

import { communityErrorText, mergePersons } from "./api";
import type { CommunityPerson, DuplicateCandidate } from "./types";

function line(p: {
  full_name: string;
  birth_year: number | null;
  death_year: number | null;
  birth_place: string | null;
  locked?: boolean;
}) {
  return `${p.full_name} · ${p.birth_year ?? "?"} – ${p.death_year ?? "?"}${p.birth_place ? ` · ${p.birth_place}` : ""}${p.locked ? t` · đã khoá` : ""}`;
}

/**
 * Ngăn kéo GỘP hai người trùng. Chọn bản nào được GIỮ: người còn lại bị gộp vào (không xoá, hoàn tác được). Quan hệ cha mẹ, con, vợ / chồng và
 * bình luận của bản bị gộp chuyển sang bản giữ; chỗ trống của bản giữ được điền từ bản bị gộp. Bản đã khoá luôn là bản được giữ.
 */
export function MergePanel({
  a,
  b,
  onClose,
  onDone,
}: {
  a: CommunityPerson | null;
  b: DuplicateCandidate | null;
  onClose: () => void;
  onDone: (keepId: string) => void;
}) {
  const toast = useToast();
  const [keep, setKeep] = useState<"a" | "b">("a");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (!a || !b)
    return (
      <SidePanel open={false} onClose={onClose} title={t`Gộp hai người`} subtitle={t`Khi hai hồ sơ là một người.`}>
        {null}
      </SidePanel>
    );

  const aLocked = a.locked === true;
  // Bản đã khoá bắt buộc được giữ.
  const forced: "a" | "b" | null =
    b.locked && !aLocked ? "b" : aLocked && !b.locked ? "a" : null;
  const side = forced ?? keep;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !a || !b) return;
    setBusy(true);
    try {
      const keepId = side === "a" ? a.id : b.id;
      const dupId = side === "a" ? b.id : a.id;
      await mergePersons(keepId, dupId, reason.trim());
      toast.success(
        t`Đã gộp. Bạn có thể hoàn tác trong lịch sử của người được giữ.`,
      );
      onDone(keepId);
      onClose();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SidePanel
      open
      onClose={onClose}
      title={t`Gộp hai người`}
      subtitle={t`Cùng một người trong hai nơi`}
    >
      <form onSubmit={submit} className="flex flex-1 flex-col space-y-4">
        <FormSection footer={
          <>
            <span><Trans>Bản 1:</Trans> {line({ ...a, locked: aLocked })}</span><br />
            <span><Trans>Bản 2:</Trans> {line(b)}</span><br />
            {forced && <span><Trans>Bản đã khoá luôn là bản được giữ.</Trans><br /></span>}
            <Trans>Gộp chuyển quan hệ và bình luận sang bản giữ. Bản còn lại không bị xoá và thao tác gộp hoàn tác được.</Trans>
          </>
        }>
        <SelectRow
          id="ct-merge-keep"
          label={t`Giữ bản nào`}
          icon={<IconUsers />}
          value={side}
          onChange={(e) => setKeep(e.target.value as "a" | "b")}
        >
          <option value="a" disabled={forced === "b"}>{t`Giữ bản 1, gộp bản 2 vào`}</option>
          <option value="b" disabled={forced === "a"}>{t`Giữ bản 2, gộp bản 1 vào`}</option>
        </SelectRow>
        <TextAreaField id="ct-merge-reason" label={t`Lý do gộp`} icon={<IconUsers />} note={t`Vd: cùng cha mẹ, cùng bia mộ, cùng ngày mất.`}>
          <Textarea
            id="ct-merge-reason"
            maxLength={300}
            placeholder={t`Vd: Cùng cha là Nguyễn Văn A, cùng năm sinh 1930`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </TextAreaField>
        </FormSection>
        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
            <IconX />
            <Trans>Huỷ</Trans>
          </Button>
          <Button type="submit" disabled={busy || reason.trim().length < 3}>
            <IconCheck className="mr-1.5 h-4 w-4" />
            {busy ? t`Đang gộp…` : t`Gộp`}
          </Button>
        </FormActions>
      </form>
    </SidePanel>
  );
}
