import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useToast } from "@/components/Toast";
import { FormSection } from "@/components/form/FormSection";
import { FieldRow } from "@/components/form/FieldRow";
import { IconFlame, IconTrash } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { wipeClanDirectory } from "@/lib/queries/admin";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";

/** Xoá vĩnh viễn mọi người và gia đình của MỘT dòng họ. Chỉ quản trị hệ thống (RPC kiểm lại ở DB). */
export function WipeDirectoryCard({
  clan,
}: {
  clan: { id: string; name: string; person_count: number };
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [confirmText, setConfirmText] = useState("");
  const canWipe = confirmText.trim() === clan.name;
  const wipeM = useMutation({
    mutationFn: () => wipeClanDirectory(clan.id),
    onSuccess: (r) => {
      void qc.invalidateQueries();
      toast.success(t`Đã xoá toàn bộ danh bạ`, {
        description: t`${r.deleted_persons} người · ${r.deleted_families} gia đình`,
      });
      setConfirmText("");
    },
    onError: (e) =>
      toast.error(t`Xoá thất bại`, { description: (e as Error).message }),
  });

  return (
    <div className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
      <h2 className="text-lg font-semibold text-destructive">
        {t`Xoá toàn bộ danh bạ (nguy hiểm)`}
      </h2>
      <Alert variant="destructive">
        <Trans>
          <AlertDescription>
            <strong>{t`Hành động không thể hoàn tác.`}</strong> Xoá vĩnh viễn{" "}
            <strong>{t`tất cả người và quan hệ gia đình`}</strong> trong dòng họ
            này — KHÔNG khôi phục được từ nhật ký. Dòng họ, thành viên và cài
            đặt vẫn giữ nguyên. Chỉ dùng khi muốn nhập lại từ đầu.
          </AlertDescription>
        </Trans>
      </Alert>

      <FormSection className="wipe-confirm">
        <FieldRow id="wipe-confirm" label={
          <Trans>
            Gõ đúng tên dòng họ <strong>“{clan.name}”</strong> để xác nhận xoá{" "}
            {clan.person_count} người:
          </Trans>
        } icon={<IconFlame />}>
          <input id="wipe-confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={clan.name} autoComplete="off" />
        </FieldRow>
      </FormSection>

      <div className="flex justify-end">
        <Button
          size="sm"
          variant="destructive"
          disabled={!canWipe || wipeM.isPending}
          onClick={() => wipeM.mutate()}
        >
          <IconTrash className="h-4 w-4 mr-1.5" />
          {wipeM.isPending ? t`Đang xoá…` : t`Xoá toàn bộ danh bạ`}
        </Button>
      </div>
    </div>
  );
}
