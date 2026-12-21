import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import { useConfirm } from "@/components/ConfirmDialog";
import { ContributionDiffView } from "@/components/ContributionDiffView";
import { useToast } from "@/components/Toast";
import { IconCheck, IconHelp, IconScroll, IconX } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import {
  canEditClan,
  isClanAdmin,
  useClanContext,
} from "@/hooks/useClanContext";
import { invalidateClanData } from "@/lib/cache";
import {
  approveContribution,
  getContribution,
  rejectContribution,
  type ContributionStatus,
} from "@/lib/queries/contributions";
import { track } from "@/lib/analytics";
import { queryKeys } from "@/lib/queries/keys";
import { getPerson } from "@/lib/queries/persons";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const TYPE_LABEL = lazyMessages({
  edit_person: msg`Sửa thông tin`,
  add_note: msg`Bổ sung tiểu sử`,
  add_person: msg`Thêm người mới`,
});

const STATUS_LABEL: Record<ContributionStatus, string> = lazyMessages({
  pending: msg`Chờ duyệt`,
  approved: msg`Đã duyệt`,
  rejected: msg`Đã từ chối`,
  needs_info: msg`Cần thêm thông tin`,
}) as Record<ContributionStatus, string>;

/**
 * /clans/:id/contributions/:contribId — full review of one
 * contribution. Shows the side-by-side diff, the submitter's
 * attribution, and (for pending items) Approve / Reject / Needs-info
 * actions. Only clan admin can approve; editor sees the page but the
 * RPCs reject non-admin callers at the SQL layer.
 */
export default function ContributionDetail() {
  const { contribId } = useParams<{ contribId: string }>();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const qc = useQueryClient();
  const toast = useToast();
  const askConfirm = useConfirm();

  const canView = canEditClan(clan);
  const canAct = isClanAdmin(clan);

  if (!canView) {
    return <Navigate to={`/clans/${clan.id}`} replace />;
  }

  const {
    data: contribution,
    isLoading,
    error,
  } = useQuery({
    queryKey: queryKeys.contribution(contribId ?? "", userId),
    queryFn: () => getContribution(contribId!),
    enabled: !!contribId,
  });

  // Current state of the target person — drives the "Hiện tại"
  // column in the diff. Null when contribution is add_person (no
  // target yet) or when the target was soft-deleted.
  const { data: currentPerson } = useQuery({
    queryKey: queryKeys.person(contribution?.person_id ?? "", userId),
    queryFn: () => getPerson(contribution!.person_id!),
    enabled: !!contribution?.person_id,
  });

  const approveM = useMutation({
    mutationFn: () => approveContribution(contribId!),
    onSuccess: async () => {
      await invalidateClanData(qc, clan.id);
      qc.invalidateQueries({
        queryKey: queryKeys.contribution(contribId!, userId),
      });
      qc.invalidateQueries({ queryKey: ["contributions", clan.id] });
      qc.invalidateQueries({
        queryKey: queryKeys.pendingContributionsCount(clan.id, userId),
      });
      track("contribution_approved");
      toast.success(t`Đã duyệt — cây gia phả đã cập nhật`);
    },
    onError: (e) =>
      toast.error(t`Không duyệt được`, { description: (e as Error).message }),
  });

  const rejectM = useMutation({
    mutationFn: (args: { status: "rejected" | "needs_info"; note: string }) =>
      rejectContribution(contribId!, args.status, args.note || null),
    onSuccess: (_data, vars) => {
      track("contribution_rejected", { status: vars.status });
      qc.invalidateQueries({
        queryKey: queryKeys.contribution(contribId!, userId),
      });
      qc.invalidateQueries({ queryKey: ["contributions", clan.id] });
      qc.invalidateQueries({
        queryKey: queryKeys.pendingContributionsCount(clan.id, userId),
      });
      toast.success(t`Đã ghi nhận`);
    },
    onError: (e) =>
      toast.error(t`Không xử lý được`, { description: (e as Error).message }),
  });

  const [rejectNote, setRejectNote] = useState("");

  return (
    <div className="space-y-5">
      <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Đóng góp`, to: `/clans/${clan.id}/contributions` },
          { label: t`Chi tiết` },
        ]}
      />

      {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}
      {!isLoading && !contribution && (
        <Alert variant="destructive">
          <AlertDescription>{t`Không tìm thấy đóng góp này.`}</AlertDescription>
        </Alert>
      )}

      {contribution && (
        <>
          <header className="space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">
              {TYPE_LABEL[contribution.contribution_type]}
            </p>
            <h1 className="clan-name text-xl sm:text-2xl font-semibold">
              {contribution.person_id && currentPerson
                ? currentPerson.full_name
                : ((contribution.proposed_data as { full_name?: string })
                    .full_name ?? t`Người mới`)}
            </h1>
            <p className="text-sm">
              {t`Trạng thái:`}{" "}
              <span
                className={
                  contribution.status === "approved"
                    ? "text-accent font-medium"
                    : contribution.status === "rejected"
                      ? "text-destructive font-medium"
                      : contribution.status === "needs_info"
                        ? "text-muted-foreground font-medium"
                        : "text-amber-600 dark:text-amber-400 font-medium"
                }
              >
                {STATUS_LABEL[contribution.status]}
              </span>
            </p>
          </header>

          {/* Submitter info */}
          <Card>
            <CardHeader collapsedDescription={t`Xem tên, cách liên lạc và lúc người này gửi đóng góp.`}>
              <CardTitle>{t`Người đóng góp`}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <Row
                label={t`Tên`}
                value={
                  contribution.submitter_name ?? t`(thành viên đã đăng nhập)`
                }
              />
              {contribution.submitter_contact && (
                <Row
                  label={t`Liên hệ`}
                  value={contribution.submitter_contact}
                />
              )}
              {contribution.submitter_relation && (
                <Row
                  label={t`Quan hệ`}
                  value={contribution.submitter_relation}
                />
              )}
              {contribution.submitter_note && (
                <Row label={t`Ghi chú`} value={contribution.submitter_note} />
              )}
              <Row
                label={t`Gửi lúc`}
                value={new Date(contribution.created_at).toLocaleString(
                  "vi-VN",
                )}
              />
              {contribution.submitter_user_id === null && (
                <p className="text-xs text-muted-foreground italic">
                  {t`Đề xuất gửi qua link chia sẻ (khách).`}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Diff */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">{t`So sánh`}</h2>
            <ContributionDiffView
              contribution={contribution}
              currentPerson={currentPerson ?? null}
            />
          </section>

          {/* If already resolved, show the review note */}
          {contribution.status !== "pending" && (
            <Alert>
              <AlertDescription>
                {t`Đã được xử lý lúc`}{" "}
                {contribution.reviewed_at
                  ? new Date(contribution.reviewed_at).toLocaleString("vi-VN")
                  : "—"}
                {contribution.review_note && (
                  <>
                    {". Ghi chú: "}
                    <span className="font-medium">
                      {contribution.review_note}
                    </span>
                  </>
                )}
                {contribution.status === "approved" &&
                  contribution.person_id && (
                    <>
                      {" · "}
                      <Link
                        to={`/clans/${clan.id}/people/${contribution.person_id}`}
                        className="text-primary hover:underline"
                      >
                        {t`Xem trang người đã được cập nhật →`}
                      </Link>
                    </>
                  )}
              </AlertDescription>
            </Alert>
          )}

          {/* Actions — only for pending + admin */}
          {contribution.status === "pending" && canAct && (
            <Card>
              <CardHeader collapsedDescription={t`Chấp nhận, từ chối hoặc hỏi thêm người gửi về đóng góp này.`}>
                <CardTitle>{t`Xử lý`}</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  label={t`Lý do (nếu từ chối hoặc cần thêm thông tin)`}
                  icon={<IconScroll />}
                  value={rejectNote}
                  onChange={(e) => setRejectNote(e.target.value)}
                  placeholder={t`VD: Cần ảnh giấy chứng tử để xác nhận ngày mất`}
                  rows={2}
                  className="text-sm"
                />
              </CardContent>
              {/* Ba hành động của thẻ, xếp phá huỷ → phụ → chính. */}
              <CardFooter className="flex-wrap justify-end gap-2 border-t pt-4">
                <Button
                  variant="destructive-outline"
                  size="sm"
                  disabled={approveM.isPending || rejectM.isPending}
                  onClick={async () => {
                    const ok = await askConfirm({
                      title: t`Từ chối đóng góp?`,
                      description: t`Đóng góp sẽ bị đánh dấu rejected. Người gửi vẫn thấy nó.`,
                      confirmLabel: t`Từ chối`,
                      destructive: true,
                    });
                    if (ok)
                      rejectM.mutate({
                        status: "rejected",
                        note: rejectNote.trim(),
                      });
                  }}
                >
                  <IconX className="h-4 w-4 mr-1.5" />
                  {t`Từ chối`}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={approveM.isPending || rejectM.isPending}
                  onClick={() =>
                    rejectM.mutate({
                      status: "needs_info",
                      note: rejectNote.trim(),
                    })
                  }
                >
                  <IconHelp className="h-4 w-4 mr-1.5" />
                  {t`Cần thêm thông tin`}
                </Button>
                <Button
                  size="sm"
                  disabled={approveM.isPending || rejectM.isPending}
                  onClick={async () => {
                    const ok = await askConfirm({
                      title: t`Duyệt đóng góp?`,
                      description:
                        contribution.contribution_type === "edit_person"
                          ? t`Các trường đã đổi sẽ ghi đè dữ liệu hiện tại. Tiếp tục?`
                          : contribution.contribution_type === "add_person"
                            ? t`Người mới sẽ được thêm vào cây gia phả. Tiếp tục?`
                            : t`Nội dung sẽ được nối vào tiểu sử hiện tại. Tiếp tục?`,
                      confirmLabel: t`Duyệt`,
                    });
                    if (ok) approveM.mutate();
                  }}
                >
                  <IconCheck className="h-4 w-4 mr-1.5" />
                  {approveM.isPending ? t`Đang duyệt…` : t`Duyệt + áp dụng`}
                </Button>
              </CardFooter>
            </Card>
          )}

          {contribution.status === "pending" && !canAct && (
            <Alert>
              <AlertDescription>
                <Trans>
                  <Trans>
                    <Trans>
                      Chỉ admin của dòng họ mới duyệt/từ chối được. Bạn đang xem
                      ở chế độ editor — có thể đọc nhưng không tác động.
                    </Trans>
                  </Trans>
                </Trans>
              </AlertDescription>
            </Alert>
          )}
        </>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-2 items-start">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-words">{value}</span>
    </div>
  );
}
