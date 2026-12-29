import { Trans } from "@lingui/react/macro";
import { TextAreaField } from "@/components/form/TextAreaField";
import { t } from "@lingui/core/macro";
import { useState } from "react";

import { IconCheck } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { FormActions } from "@/components/ui/form-actions";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/select";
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
      <SidePanel open={false} onClose={onClose} title={t`Gộp hai người`}>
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
        <div className="space-y-2 rounded-xl border bg-card p-3 text-sm">
          <p>
            <span className="font-medium"><Trans>Bản 1:</Trans></span>{" "}
            {line({ ...a, locked: aLocked })}
          </p>
          <p>
            <span className="font-medium"><Trans>Bản 2:</Trans></span> {line(b)}
          </p>
        </div>
        <OptionSelect<"a" | "b">
          id="ct-merge-keep"
          label={t`Giữ bản nào`}
          ariaLabel={t`Giữ bản nào`}
          value={side}
          onChange={setKeep}
          options={[
            {
              value: "a",
              label: t`Giữ bản 1, gộp bản 2 vào`,
              disabled: forced === "b",
            },
            {
              value: "b",
              label: t`Giữ bản 2, gộp bản 1 vào`,
              disabled: forced === "a",
            },
          ]}
        />
        {forced && (
          <Callout tone="info"><Trans>Bản đã khoá luôn là bản được giữ.</Trans></Callout>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="ct-merge-reason"><Trans>Lý do gộp</Trans></Label>
          <p className="text-xs text-muted-foreground">
            <Trans>Vd: cùng cha mẹ, cùng bia mộ, cùng ngày mất.</Trans>
          </p>
          <TextAreaField id="ct-merge-reason" label={t`Lý do gộp`}>
          <Textarea
            id="ct-merge-reason"
            maxLength={300}
            placeholder={t`Vd: Cùng cha là Nguyễn Văn A, cùng năm sinh 1930`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          </TextAreaField>
        </div>
        <Callout tone="warning">
          <Trans>Gộp chuyển quan hệ và bình luận của bản bị gộp sang bản giữ. Bản bị
          gộp không bị xoá và gộp hoàn tác được. Chỉ gộp khi chắc chắn là cùng
          một người.</Trans>
        </Callout>
        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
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
