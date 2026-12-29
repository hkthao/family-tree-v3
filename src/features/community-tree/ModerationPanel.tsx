import { currentIntlTag } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { COMMUNITY_QUERY } from "./queryOptions";
import { FormSection } from "@/components/form/FormSection";
import { Chip } from "@/components/Chip";
import { useConfirm } from "@/components/ConfirmDialog";
import { IconAlertTriangle, IconCheck, IconLock } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { PanelActionBar } from "@/components/ui/form-actions";

import {
  communityErrorText,
  getModReports,
  modResolve,
  modRestrict,
} from "./api";
import { PersonFormFields, valuesOfPerson } from "./PersonFormFields";
import {
  REPORT_REASON_LABEL,
  type ModAction,
  type ModQueueItem,
} from "./types";

/**
 * Ngăn kéo XỬ LÝ của người điều hành: xem nội dung thật (chỉ đọc), các báo cáo đang mở, rồi chọn Ẩn / Khôi phục / Bỏ qua,
 * hoặc giới hạn người đã tạo. Ẩn và giới hạn là việc có hệ quả nên hỏi lại trước khi làm.
 */
export function ModerationPanel({
  item,
  onClose,
}: {
  item: ModQueueItem | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const reports = useQuery({
    queryKey: ["community", "modreports", item?.id],
    queryFn: () => getModReports(item!.id),
    enabled: !!item,
    ...COMMUNITY_QUERY,
  });

  async function resolve(action: ModAction, doneText: string) {
    if (!item) return;
    try {
      await modResolve(item.id, action);
      toast.success(doneText);
      qc.invalidateQueries({ queryKey: ["community"] });
      onClose();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    }
  }

  async function restrict() {
    if (!item) return;
    const ok = await confirm({
      title: t`Giới hạn người đã thêm nội dung này?`,
      description:
        t`Trong 7 ngày họ chỉ xem được cây, không thêm hay báo cáo được. Bạn gỡ được bất cứ lúc nào.`,
      confirmLabel: t`Giới hạn 7 ngày`,
      destructive: true,
    });
    if (!ok) return;
    try {
      await modRestrict(item.created_by, 7, t`Nội dung bị báo cáo`);
      toast.success(t`Đã giới hạn tài khoản 7 ngày.`);
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    }
  }

  return (
    <SidePanel
      open={!!item}
      onClose={onClose}
      guard={false}
      title={item?.full_name ?? ""}
      subtitle={t`Xử lý báo cáo`}
    >
      {item && (
        <div className="flex flex-1 flex-col space-y-4">
          <Callout
            tone={item.hidden ? "warning" : "info"}
            title={
              item.hidden
                ? t`Đang ẩn với người dùng thường`
                : t`Đang hiện với mọi người`
            }
          >
            {t`${item.report_count} báo cáo đang mở, điểm ${item.score}/15 để tự ẩn.`}
          </Callout>

          <section className="space-y-2">
            <h3 className="text-base font-medium"><Trans>Các báo cáo</Trans></h3>
            {reports.isLoading && (
              <p className="text-sm text-muted-foreground"><Trans>Đang tải…</Trans></p>
            )}
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
              {(reports.data ?? []).map((r, i) => (
                <li key={i} className="space-y-1 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Chip
                      tone={r.reason === "living" ? "danger" : "warning"}
                      icon={<IconAlertTriangle className="h-3 w-3" />}
                    >
                      {REPORT_REASON_LABEL[r.reason]}
                    </Chip>
                    <span className="text-xs text-muted-foreground">
                      {new Date(r.at).toLocaleDateString(currentIntlTag())}
                    </span>
                  </div>
                  {r.note && <p>{r.note}</p>}
                </li>
              ))}
            </ul>
          </section>

          <FormSection title={t`Thông tin người`}>
            <PersonFormFields
              values={valuesOfPerson(item)}
              onChange={() => {}}
              anchorName={null}
              readOnly
            />
          </FormSection>

          <PanelActionBar>
            <Button variant="destructive-outline" onClick={restrict}>
              <IconLock className="mr-1.5 h-4 w-4" />
              <Trans>Giới hạn</Trans>
            </Button>
            <Button
              variant="outline"
              onClick={() => resolve("dismiss", t`Đã bỏ qua các báo cáo.`)}
            >
              <Trans>Bỏ qua</Trans>
            </Button>
            {item.hidden ? (
              <Button
                onClick={() => resolve("restore", t`Đã hiện lại nội dung.`)}
              >
                <IconCheck className="mr-1.5 h-4 w-4" />
                <Trans>Khôi phục</Trans>
              </Button>
            ) : (
              <Button
                variant="destructive-outline"
                onClick={() => resolve("hide", t`Đã ẩn nội dung.`)}
              >
                <Trans>Ẩn</Trans>
              </Button>
            )}
          </PanelActionBar>
        </div>
      )}
    </SidePanel>
  );
}
