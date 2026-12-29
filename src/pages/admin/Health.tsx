import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import {
  IconRefresh,
} from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  clearFailedNotification,
  getPlatformDbStats,
  getUserActivityStats,
  type FailedNotification,
  type UserActivityStats,
} from "@/lib/queries/admin";
import { queryKeys } from "@/lib/queries/keys";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
/** Phần trăm làm tròn, "—" nếu chia cho 0. */
function pctText(n: number, total: number): string {
  return total > 0 ? `${Math.round((n / total) * 100)}%` : "—";
}

/**
 * Người dùng hoạt động: đánh giá tỉ lệ người dùng thật sự dùng app. "Hoạt động" = lần truy cập gần nhất (làm mới phiên khi mở app)
 * hoặc đăng nhập; "Đăng nhập" chỉ tính lần đăng nhập nên thấp hơn. Chỉ là số đếm, không hiện danh tính.
 */
function UserActivitySection() {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.userActivityStats(),
    queryFn: () => getUserActivityStats(),
    staleTime: 60_000,
  });
  if (isLoading) return null;
  if (error || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {error ? (error as Error).message : t`Không tải được số người dùng hoạt động.`}
        </AlertDescription>
      </Alert>
    );
  }
  const d: UserActivityStats = data;
  const tiles: Array<{ label: string; value: number; sub?: string }> = [
    { label: t`Hoạt động 24 giờ`, value: d.active_24h, sub: pctText(d.active_24h, d.users_total) },
    { label: t`Hoạt động 7 ngày`, value: d.active_7d, sub: pctText(d.active_7d, d.users_total) },
    { label: t`Hoạt động 30 ngày`, value: d.active_30d, sub: pctText(d.active_30d, d.users_total) },
    { label: t`Đăng nhập 7 ngày`, value: d.signed_in_7d, sub: pctText(d.signed_in_7d, d.users_total) },
    { label: t`Đăng nhập 30 ngày`, value: d.signed_in_30d, sub: pctText(d.signed_in_30d, d.users_total) },
    { label: t`Thành viên dòng họ hoạt động 30 ngày`, value: d.members_active_30d, sub: pctText(d.members_active_30d, d.members_total) },
    { label: t`Ngừng quá 30 ngày`, value: d.dormant_30d, sub: pctText(d.dormant_30d, d.users_total) },
    { label: t`Chưa từng đăng nhập`, value: d.never_signed_in, sub: pctText(d.never_signed_in, d.users_total) },
    { label: t`Tài khoản mới 30 ngày quay lại`, value: d.new_30d_returned, sub: `${pctText(d.new_30d_returned, d.new_30d)} / ${formatNumber(d.new_30d)}` },
    { label: t`Lượt vào dòng họ (thành viên) 7 / 30 ngày`, value: d.member_visits_7d, sub: `/ ${formatNumber(d.member_visits_30d)}` },
    { label: t`Lượt xem trang chia sẻ 7 / 30 ngày`, value: d.share_visits_7d, sub: `/ ${formatNumber(d.share_visits_30d)}` },
  ];
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{t`Người dùng hoạt động`}</h2>
      <p className="text-xs text-muted-foreground">
        {t`Tỉ lệ tính trên ${formatNumber(d.users_total)} tài khoản. "Hoạt động" gồm cả người được giữ phiên đăng nhập (mở app là tính); "Đăng nhập" chỉ tính lần nhập mật khẩu hoặc đăng nhập lại nên thấp hơn. Chưa tách tài khoản thử nghiệm.`}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {tiles.map((x) => (
          <div key={x.label} className="rounded-xl border bg-card shadow-sm p-3">
            <p className="text-xl font-semibold tabular-nums">
              {formatNumber(x.value)}
              {x.sub && <span className="ml-1.5 text-sm font-normal text-muted-foreground">{x.sub}</span>}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{x.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function HealthTab() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: queryKeys.platformDbStats(),
    queryFn: () => getPlatformDbStats(),
    staleTime: 60_000,
  });

  if (isLoading) {
    return <p className="text-muted-foreground text-sm">{t`Đang tải…`}</p>;
  }
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{(error as Error).message}</AlertDescription>
      </Alert>
    );
  }
  if (!data) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {t`Cập nhật lúc ${new Date(data.generated_at).toLocaleString("vi-VN")}`}
        </p>
        <Button size="icon-sm"
          variant="outline"
          onClick={() => {
            void refetch();
            void qc.invalidateQueries({ queryKey: queryKeys.userActivityStats() });
          }}
          disabled={isFetching}
          aria-label={t`Làm mới`}
          title={isFetching ? t`Đang tải…` : t`Làm mới`}
        >
          <IconRefresh
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
          />
        </Button>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{t`Cần chú ý`}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <StateTile
            label={t`Đóng góp chờ duyệt`}
            value={data.states.contributions_pending}
            highlight={data.states.contributions_pending > 0}
          />
          <StateTile
            label={t`Liên kết dòng họ chờ`}
            value={data.states.person_links_pending}
            highlight={data.states.person_links_pending > 0}
          />
          <StateTile
            label={t`Share-link đang hoạt động`}
            value={data.states.share_links_active}
          />
          <StateTile
            label={t`Notify thất bại (tổng)`}
            value={data.states.notifications_failed_total}
            highlight={data.states.notifications_failed_total > 0}
          />
          <StateTile
            label={t`Tài khoản tổng`}
            value={data.states.users_total}
          />
          <StateTile
            label={t`Bị khoá`}
            value={data.states.users_suspended}
            highlight={data.states.users_suspended > 0}
          />
        </div>
      </section>

      <UserActivitySection />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{t`Hoạt động gần đây`}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <RateTile label={t`Người mới (24h)`} value={data.rates.persons_24h ?? 0} />
          <RateTile label={t`Người mới (7 ngày)`} value={data.rates.persons_7d ?? 0} />
          <RateTile label={t`Người mới (30 ngày)`} value={data.rates.persons_30d ?? 0} />
          <RateTile label={t`Dòng họ mới (7d)`} value={data.rates.clans_7d ?? 0} />
          <RateTile label={t`Dòng họ mới (30d)`} value={data.rates.clans_30d ?? 0} />
          <RateTile label={t`Tài khoản mới (7d)`} value={data.rates.users_7d ?? 0} />
          <RateTile label={t`Tài khoản mới (30d)`} value={data.rates.users_30d ?? 0} />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{t`Số dòng + dung lượng`}</h2>
        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="text-left px-3 py-2 font-medium">{t`Bảng`}</th>
                <th className="text-right px-3 py-2 font-medium">{t`Số dòng`}</th>
                <th className="text-right px-3 py-2 font-medium">{t`Dung lượng`}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(data.rows)
                .sort(([, a], [, b]) => b - a)
                .map(([table, count]) => (
                  <tr key={table} className="border-t">
                    <td className="px-3 py-1.5 font-mono text-xs">{table}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">
                      {formatNumber(count)}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">
                      {table === "auth_users"
                        ? "—"
                        : formatBytes(data.sizes_bytes[table] ?? 0)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{t`Lịch chạy nền (cron)`}</h2>
        {data.cron.length === 0 ? (
          <p className="rounded-xl border bg-card p-3 text-sm text-muted-foreground shadow-sm">
            {t`pg_cron chưa cài hoặc chưa có job nào — local dev là bình thường.`}
          </p>
        ) : (
          <ul className="space-y-2">
            {data.cron.map((job) => (
              <CronRow key={job.jobname} job={job} />
            ))}
          </ul>
        )}
      </section>

      <FailedNotificationsSection
        rows={data.recent_failed_notifications}
        total={data.states.notifications_failed_total}
        onChanged={() => refetch()}
      />
    </div>
  );
}

function FailedNotificationsSection({
  rows,
  total,
  onChanged,
}: {
  rows: FailedNotification[];
  total: number;
  onChanged: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const clearM = useMutation({
    mutationFn: (id: string) => clearFailedNotification(id),
    onSuccess: () => {
      toast.success(t`Đã xoá — lần cron tới sẽ thử lại`);
      onChanged();
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  if (total === 0) {
    return (
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{t`Email/SMS thất bại`}</h2>
        <p className="rounded-xl border bg-card p-3 text-sm text-muted-foreground shadow-sm">
          {t`Không có lượt gửi nào thất bại. 👌`}
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{t`Email/SMS thất bại`}</h2>
        <p className="text-xs text-muted-foreground">
          {t`10 lần gần nhất trong tổng ${formatNumber(total)} lượt`}
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          <Trans>
          Đếm tổng có {formatNumber(total)} nhưng không lấy được context —
          có thể row đã bị cascade xoá.
          </Trans>
        </p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card shadow-sm">
          {rows.map((n) => (
            <li key={n.id} className="p-3 space-y-1">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 text-sm">
                  <p className="font-medium">
                    {n.user_email ?? t`(người dùng đã xoá)`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <span className="text-foreground">
                      {n.clan_name ?? t`(clan đã xoá)`}
                    </span>{" "}
                    · {n.channel} ·{" "}
                    <span className="font-mono">{n.event_key}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(n.sent_at).toLocaleString("vi-VN")}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={clearM.isPending}
                  onClick={async () => {
                    const ok = await confirm({
                      title: t`Bạn có chắc muốn xoá log thất bại?`,
                      description:
                        t`Sau khi xoá, lần cron tới (mặc định mỗi tối) sẽ thử gửi lại sự kiện này.`,
                      confirmLabel: t`Xoá để thử lại`,
                    });
                    if (ok) clearM.mutate(n.id);
                  }}
                >
                  <IconRefresh className="h-4 w-4 mr-1.5" />
                  {t`Xoá để thử lại`}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function StateTile({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className="rounded-xl border bg-card p-3 shadow-sm"
    >
      <p
        className={
          "text-2xl font-semibold tabular-nums " +
          (highlight ? "text-primary" : "")
        }
      >
        {formatNumber(value)}
      </p>
      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}

function RateTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card shadow-sm p-3">
      <p className="text-xl font-semibold tabular-nums">
        {formatNumber(value)}
      </p>
      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}

function CronRow({ job }: { job: { jobname: string; schedule: string; active: boolean; last_run: { status: string; start_time: string; end_time: string | null; return_message: string | null } | null } }) {
  const ok = job.last_run?.status === "succeeded";
  return (
    <li className="rounded-xl border bg-card shadow-sm p-3 space-y-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="font-mono text-xs">{job.jobname}</p>
        <span
          className={
            "text-xs px-2 py-0.5 rounded " +
            (ok
              ? "bg-accent/15 text-accent"
              : job.last_run
                ? "bg-destructive/15 text-destructive"
                : "bg-muted text-muted-foreground")
          }
        >
          {job.last_run ? (ok ? t`Thành công` : job.last_run.status) : t`Chưa chạy`}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        Schedule: <span className="font-mono">{job.schedule}</span>
        {!job.active && " · tạm tắt"}
      </p>
      {job.last_run && (
        <p className="text-xs text-muted-foreground">
          {t`Lần cuối: ${new Date(job.last_run.start_time).toLocaleString("vi-VN")}`}
        </p>
      )}
    </li>
  );
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(n);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// ───────────── Feedback tab ─────────────────────────────────────────



