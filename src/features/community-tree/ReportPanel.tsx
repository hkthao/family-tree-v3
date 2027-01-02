import { Trans } from "@lingui/react/macro";
import { FormSection } from "@/components/form/FormSection";
import { TextAreaField } from "@/components/form/TextAreaField";
import { SelectRow } from "@/components/form/SelectRow";
import { FilterableSelect } from "@/components/FilterableSelect";
import { t } from "@lingui/core/macro";
import { useState } from "react";

import { IconAlertTriangle, IconFile, IconX } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Textarea } from "@/components/ui/textarea";

import { communityErrorText, reportComment, reportPerson } from "./api";
import { REPORT_REASON_LABEL, type ReportReason } from "./types";

/**
 * Ngăn kéo "Báo cáo": chọn lý do + ghi chú. Báo cáo chỉ gửi cho người điều hành; nội dung tự ẩn khi đủ nhiều báo cáo
 * (hoặc ngay lập tức nếu báo "người còn sống"). Mọi kiểm tra thật nằm ở server (community_report_person).
 */
export type ReportTarget =
  | { kind: "person"; id: string; name: string }
  | { kind: "comment"; id: number; name: string };

const COMMENT_REASONS: ReportReason[] = ["false_info", "abuse", "spam"];

export function ReportPanel({
  target,
  onClose,
  onDone,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason>("false_info");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!target || busy) return;
    setBusy(true);
    try {
      const r =
        target.kind === "person"
          ? await reportPerson(target.id, reason, note)
          : await reportComment(target.id, reason, note);
      toast.success(
        r.hidden
          ? t`Đã gửi báo cáo. Nội dung này đã được ẩn chờ xử lý.`
          : t`Đã gửi báo cáo. Cảm ơn bạn đã giữ cây sạch.`,
      );
      setNote("");
      onDone();
      onClose();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SidePanel
      open={!!target}
      onClose={onClose}
      title={
        target?.kind === "comment" ? t`Báo cáo bình luận` : t`Báo cáo nội dung`
      }
      subtitle={(target?.name) ?? t`Báo cho người duyệt.`}
    >
      <form onSubmit={submit} className="flex flex-1 flex-col space-y-4">
        <FormSection footer={
          <>
            {reason === "living" && <span>{t`Báo “người còn sống” sẽ ẩn nội dung này ngay để bảo vệ thông tin cá nhân, trong lúc chờ người điều hành xem.`} </span>}
            <Trans>Mỗi người chỉ báo cáo một lần cho mỗi nội dung. Đừng báo cáo chỉ vì bạn không đồng ý; hãy ghi nguồn đúng trong ghi chú.</Trans>
          </>
        }>
        {(target?.kind === "comment"
            ? COMMENT_REASONS
            : (Object.keys(REPORT_REASON_LABEL) as ReportReason[])
          ).length < 5 ? (
            <SelectRow id="ct-report-reason" label={t`Lý do`} icon={<IconAlertTriangle />} value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
              {(target?.kind === "comment" ? COMMENT_REASONS : (Object.keys(REPORT_REASON_LABEL) as ReportReason[])).map((r) => <option key={r} value={r}>{REPORT_REASON_LABEL[r]}</option>)}
            </SelectRow>
          ) : (
            <FilterableSelect
              id="ct-report-reason"
              label={t`Lý do`}
              aria-label={t`Lý do báo cáo`}
              icon={<IconAlertTriangle />}
              variant="row"
              withinDialog
              value={reason}
              onChange={(value) => setReason(value as ReportReason)}
              options={(Object.keys(REPORT_REASON_LABEL) as ReportReason[]).map((r) => ({ value: r, label: REPORT_REASON_LABEL[r] }))}
              emptyLabel={t`Chọn lý do`}
              filterLabel={t`Tìm lý do`}
            />
          )}
          <TextAreaField id="ct-report-note" label={t`Ghi chú`} icon={<IconFile />} note={t`Cho người điều hành biết điều gì sai, và nếu có thể, nguồn đúng.`}>
          <Textarea
            id="ct-report-note"
            maxLength={500}
            placeholder={t`Vd: Ông mất năm 1962 theo bia mộ, không phải 1952`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          </TextAreaField>
        </FormSection>
        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
            <IconX />
            <Trans>Huỷ</Trans>
          </Button>
          <Button type="submit" disabled={busy}>
            <IconAlertTriangle className="mr-1.5 h-4 w-4" />
            {busy ? t`Đang gửi…` : t`Gửi báo cáo`}
          </Button>
        </FormActions>
      </form>
    </SidePanel>
  );
}
