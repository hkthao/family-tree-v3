import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useConfirm } from "@/components/ConfirmDialog";
import { SectionCard } from "@/components/SectionCard";
import { BarChart, PieChart, StatCard } from "@/components/StatCharts";
import { useToast } from "@/components/Toast";
import {
  IconBell,
  IconBuildings,
  IconLayers,
  IconRefresh,
  IconUsers,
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
  return (
    <>
      <PieChart
        id="user-level"
        icon={<IconUsers />}
        title={t`Người dùng theo mức hoạt động`}
        hint={t`Tính trên ${formatNumber(d.users_total)} tài khoản, chưa tách tài khoản thử nghiệm.`}
        data={[
          { label: t`Hoạt động trong 30 ngày`, value: d.active_30d },
          { label: t`Ngừng quá 30 ngày`, value: d.dormant_30d },
          { label: t`Chưa từng đăng nhập`, value: d.never_signed_in },
        ]}
      />
      <BarChart
        id="active"
        icon={<IconUsers />}
        title={t`Người dùng hoạt động`}
        hint={t`"Hoạt động" gồm cả người được giữ phiên đăng nhập (mở app là tính); "Đăng nhập" chỉ tính lần nhập mật khẩu hoặc đăng nhập lại nên thấp hơn.`}
        data={[
          { label: t`Hoạt động 24 giờ`, value: d.active_24h },
          { label: t`Hoạt động 7 ngày`, value: d.active_7d },
          { label: t`Hoạt động 30 ngày`, value: d.active_30d },
          { label: t`Đăng nhập 7 ngày`, value: d.signed_in_7d },
          { label: t`Đăng nhập 30 ngày`, value: d.signed_in_30d },
        ]}
      />
      <PieChart
        id="members"
        icon={<IconUsers />}
        title={t`Thành viên dòng họ trong 30 ngày`}
        data={[
          { label: t`Có hoạt động`, value: d.members_active_30d },
          { label: t`Không hoạt động`, value: Math.max(0, d.members_total - d.members_active_30d) },
        ]}
      />
      {/* Hai phần thường lệch nhau hàng nghìn lần: biểu đồ tròn chỉ còn một màu, nên dùng thanh ngang. */}
      <BarChart
        id="new-returned"
        icon={<IconUsers />}
        title={t`Tài khoản mới trong 30 ngày`}
        data={[
          { label: t`Đã quay lại`, value: d.new_30d_returned },
          { label: t`Chưa quay lại`, value: Math.max(0, d.new_30d - d.new_30d_returned) },
        ]}
      />
        <BarChart
          id="visits"
          icon={<IconBuildings />}
          title={t`Lượt vào dòng họ`}
          data={[
            { label: t`7 ngày`, value: d.member_visits_7d },
            { label: t`30 ngày`, value: d.member_visits_30d },
          ]}
        />
        <BarChart
          id="share-views"
          icon={<IconLayers />}
          title={t`Lượt xem trang chia sẻ`}
          data={[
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

      {/* Mỗi dòng một loại việc khác nhau nên chỉ liệt kê số, không vẽ chung biểu đồ. */}
      <AttentionList
        items={[
          { label: t`Đóng góp chờ duyệt`, value: data.states.contributions_pending, urgent: true },
          { label: t`Liên kết dòng họ chờ`, value: data.states.person_links_pending, urgent: true },
          { label: t`Thông báo gửi lỗi`, value: data.states.notifications_failed_total, urgent: true },
          { label: t`Tài khoản bị khoá`, value: data.states.users_suspended, urgent: true },
          { label: t`Liên kết chia sẻ đang mở`, value: data.states.share_links_active },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <UserActivitySection />

      <BarChart
        id="new-persons"
        icon={<IconUsers />}
        title={t`Người mới thêm`}
        data={[
          { label: t`24 giờ`, value: data.rates.persons_24h ?? 0 },
          { label: t`7 ngày`, value: data.rates.persons_7d ?? 0 },
          { label: t`30 ngày`, value: data.rates.persons_30d ?? 0 },
        ]}
      />
        <BarChart
          id="new-clans"
          icon={<IconBuildings />}
          title={t`Dòng họ mới`}
          data={[
            { label: t`7 ngày`, value: data.rates.clans_7d ?? 0 },
            { label: t`30 ngày`, value: data.rates.clans_30d ?? 0 },
          ]}
        />
        <BarChart
          id="new-users"
          icon={<IconUsers />}
          title={t`Tài khoản mới`}
          data={[
            { label: t`7 ngày`, value: data.rates.users_7d ?? 0 },
            { label: t`30 ngày`, value: data.rates.users_30d ?? 0 },
          ]}
        />

        <StorageSection rows={data.rows} sizes={data.sizes_bytes} />
      </div>

      <SectionCard
        id="admin-stat-cron"
        icon={<IconRefresh />}
        title={t`Việc tự chạy định kỳ`}
        description={t`${formatNumber(data.cron.length)} việc`}
      >
        {data.cron.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t`Chưa có việc tự chạy nào.`}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {data.cron.map((job) => (
              <CronRow key={job.jobname} job={job} />
            ))}
          </ul>
        )}
      </SectionCard>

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

  return (
    <SectionCard
      id="admin-stat-failed"
      icon={<IconBell />}
      title={t`Email/SMS thất bại`}
      description={t`${formatNumber(total)} lượt`}
    >
      {total > 0 && <p className="mb-2 text-sm text-muted-foreground">{t`10 lần gần nhất trong tổng ${formatNumber(total)} lượt`}</p>}
      {total === 0 ? (
        <p className="text-sm text-muted-foreground">{t`Không có lượt gửi nào thất bại. 👌`}</p>
      ) : rows.length === 0 ? (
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
    </SectionCard>
  );
}

function AttentionList({ items }: { items: Array<{ label: string; value: number; urgent?: boolean }> }) {
  return (
    <SectionCard
      id="admin-stat-attention"
      icon={<IconBell />}
      title={t`Cần chú ý`}
      description={items.map((x) => `${x.label}: ${formatNumber(x.value)}`).join(" · ")}
      bodyClassName="px-3.5 pb-1"
    >
      <ul className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
        {items.map((x) => (
          <li key={x.label} className="flex min-h-12 items-center justify-between gap-3 border-t">
            <span className="min-w-0 break-words text-[15px]">{x.label}</span>
            <span className={`text-[17px] font-semibold tabular-nums ${x.urgent && x.value > 0 ? "text-primary" : ""}`}>
              {formatNumber(x.value)}
            </span>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/** Dung lượng: biểu đồ tròn 4 bảng lớn nhất + phần còn lại; danh sách đủ mọi bảng nằm trong phần mở thêm. */
function StorageSection({ rows, sizes }: { rows: Record<string, number>; sizes: Record<string, number> }) {
  const tables = Object.keys(rows)
    .map((name) => ({ name, count: rows[name], bytes: sizes[name] ?? 0 }))
    .sort((a, b) => b.bytes - a.bytes);
  const rest = tables.slice(4).reduce((sum, x) => sum + x.bytes, 0);
  return (
    <>
      <PieChart
        id="storage"
        icon={<IconLayers />}
        title={t`Dung lượng theo bảng`}
        data={[
          ...tables.slice(0, 4).map((x) => ({ label: x.name, value: x.bytes, text: formatBytes(x.bytes) })),
          { label: t`Các bảng khác`, value: rest, text: formatBytes(rest) },
        ]}
      />
      <StatCard className="order-3 lg:col-span-2" id="table-rows" icon={<IconLayers />} title={t`Số dòng của từng bảng`} summary={t`${formatNumber(tables.length)} bảng`}>
        <ul className="max-h-[18rem] divide-y overflow-y-auto">
          {[...tables].sort((a, b) => b.count - a.count).map((x) => (
            <li key={x.name} className="flex items-baseline justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 break-words font-mono text-xs">{x.name}</span>
              <span className="shrink-0 whitespace-nowrap tabular-nums">{formatNumber(x.count)}</span>
            </li>
          ))}
        </ul>
      </StatCard>
    </>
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



