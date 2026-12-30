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
  const share = (label: string, value: number, total: number): Bar => ({
    label,
    value,
    max: total,
    note: pctText(value, total),
  });
  return (
    <>
      <BarCard
        title={t`Người dùng hoạt động`}
        hint={t`Tỉ lệ tính trên ${formatNumber(d.users_total)} tài khoản. "Hoạt động" gồm cả người được giữ phiên đăng nhập (mở app là tính); "Đăng nhập" chỉ tính lần nhập mật khẩu hoặc đăng nhập lại nên thấp hơn. Chưa tách tài khoản thử nghiệm.`}
        bars={[
          share(t`Hoạt động 24 giờ`, d.active_24h, d.users_total),
          share(t`Hoạt động 7 ngày`, d.active_7d, d.users_total),
          share(t`Hoạt động 30 ngày`, d.active_30d, d.users_total),
          share(t`Đăng nhập 7 ngày`, d.signed_in_7d, d.users_total),
          share(t`Đăng nhập 30 ngày`, d.signed_in_30d, d.users_total),
          share(t`Thành viên dòng họ hoạt động 30 ngày`, d.members_active_30d, d.members_total),
          share(t`Ngừng quá 30 ngày`, d.dormant_30d, d.users_total),
          share(t`Chưa từng đăng nhập`, d.never_signed_in, d.users_total),
          share(t`Tài khoản mới 30 ngày quay lại`, d.new_30d_returned, d.new_30d),
        ]}
      />
      <BarCard
        title={t`Lượt vào dòng họ (thành viên)`}
        bars={[
          { label: t`7 ngày`, value: d.member_visits_7d },
          { label: t`30 ngày`, value: d.member_visits_30d },
        ]}
      />
      <BarCard
        title={t`Lượt xem trang chia sẻ`}
        bars={[
          { label: t`7 ngày`, value: d.share_visits_7d },
          { label: t`30 ngày`, value: d.share_visits_30d },
        ]}
      />
    </>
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

      <BarCard
        title={t`Cần chú ý`}
        bars={[
          { label: t`Đóng góp chờ duyệt`, value: data.states.contributions_pending, strong: true },
          { label: t`Liên kết dòng họ chờ`, value: data.states.person_links_pending, strong: true },
          { label: t`Liên kết chia sẻ đang mở`, value: data.states.share_links_active },
          { label: t`Thông báo gửi lỗi (tổng)`, value: data.states.notifications_failed_total, strong: true },
          { label: t`Tài khoản bị khoá`, value: data.states.users_suspended, strong: true },
        ]}
      />

      <UserActivitySection />

      <BarCard
        title={t`Người mới thêm`}
        bars={[
          { label: t`24 giờ`, value: data.rates.persons_24h ?? 0 },
          { label: t`7 ngày`, value: data.rates.persons_7d ?? 0 },
          { label: t`30 ngày`, value: data.rates.persons_30d ?? 0 },
        ]}
      />
      <BarCard
        title={t`Dòng họ mới`}
        bars={[
          { label: t`7 ngày`, value: data.rates.clans_7d ?? 0 },
          { label: t`30 ngày`, value: data.rates.clans_30d ?? 0 },
        ]}
      />
      <BarCard
        title={t`Tài khoản mới`}
        bars={[
          { label: t`7 ngày`, value: data.rates.users_7d ?? 0 },
          { label: t`30 ngày`, value: data.rates.users_30d ?? 0 },
        ]}
      />

      <BarCard
        title={t`Số dòng và dung lượng`}
        bars={Object.entries(data.rows)
          .sort(([, x], [, y]) => y - x)
          .map(([table, count]) => ({
            label: table,
            value: count,
            note: table === "auth_users" ? undefined : formatBytes(data.sizes_bytes[table] ?? 0),
          }))}
      />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{t`Việc tự chạy định kỳ`}</h2>
        {data.cron.length === 0 ? (
          <p className="rounded-xl border bg-card p-3 text-sm text-muted-foreground shadow-sm">
            {t`Chưa có việc tự chạy nào.`}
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
      toast.success(t`Đã xoá — lần chạy tới sẽ thử lại`);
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
          Đếm được {formatNumber(total)} lượt nhưng không còn chi tiết, có thể dữ liệu liên quan đã bị xoá.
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
                      {n.clan_name ?? t`(dòng họ đã xoá)`}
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
                      title: t`Xoá ghi nhận gửi lỗi này?`,
                      description:
                        t`Sau khi xoá, lần chạy tới (mặc định mỗi tối) sẽ thử gửi lại sự kiện này.`,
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

interface Bar {
  label: string;
  value: number;
  /** Mốc 100% của thanh; bỏ trống = số lớn nhất trong cùng biểu đồ. */
  max?: number;
  /** Chữ phụ sau con số (tỉ lệ, dung lượng). */
  note?: string;
  /** Việc cần xử lý: số khác 0 thì tô đỏ chữ. */
  strong?: boolean;
}

/** Biểu đồ thanh ngang một màu: mỗi dòng có tên, con số và thanh — đọc được mà không cần rê chuột. */
function BarCard({ title, hint, bars }: { title: string; hint?: string; bars: Bar[] }) {
  const top = Math.max(1, ...bars.map((b) => b.value));
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <ul className="space-y-3 rounded-xl border bg-card p-3 shadow-sm">
        {bars.map((b) => (
          <li key={b.label}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words text-[15px]">{b.label}</span>
              <span className="shrink-0 whitespace-nowrap tabular-nums">
                <span className={`text-[17px] font-semibold ${b.strong && b.value > 0 ? "text-primary" : ""}`}>
                  {formatNumber(b.value)}
                </span>
                {b.note && <span className="ml-1.5 text-sm text-muted-foreground">{b.note}</span>}
              </span>
            </div>
            <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-muted">
              {b.value > 0 && (
                <div
                  className="h-full min-w-1 rounded-full bg-primary"
                  style={{ width: `${Math.min(100, (b.value / Math.max(1, b.max ?? top)) * 100)}%` }}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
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
        {t`Lịch:`} <span className="font-mono">{job.schedule}</span>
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



