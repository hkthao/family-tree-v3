import { formatBadge } from "@/lib/utils";
import { HDR_BTN } from "@/components/headerStyles";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { CollapsibleCard } from "@/components/CollapsibleCard";
import {
  IconBell, IconBook, IconCalendar, IconCheck, IconChevronDown, IconChevronRight,
  IconChevronUp, IconList, IconMail,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { usePanel } from "@/components/panel/usePanel";
import { SidePanel } from "@/components/SidePanel";
import {
  announcementsMarkAllRead,
  announcementsUnreadCount,
  listAnnouncements,
  listMyAnnouncementReads,
  markAnnouncementRead,
} from "@/lib/queries/announcements";
import {
  LEVEL_LABEL,
  formatRelative,
  previewLines,
} from "@/lib/announcementFormat";
import {
  inboxUnreadCount,
  listMyInbox,
  markAllInboxRead,
  markInboxRead,
} from "@/lib/queries/notifications";
import { groupFeedByDay, mergeFeed, unreadTotal, type FeedRow } from "@/lib/notificationFeed";
import { queryKeys } from "@/lib/queries/keys";
import { useAuth } from "@/hooks/useAuth";

import { t } from "@lingui/core/macro";
/**
 * Chuông thông báo ở header. Click → ngăn kéo bên phải (`?panel=notifications`,
 * Back đóng được): lọc Tất cả / Chưa đọc, "đánh dấu tất cả", chấm xanh = chưa
 * đọc, badge mức độ, thời gian tương đối. Thông báo hệ thống bấm là mở rộng nội
 * dung ngay trong panel (không rời trang); tin hộp thư riêng có đường dẫn thì
 * đi tới đó. Badge số chưa đọc vẫn poll nền 60s. Ẩn khi chưa đăng nhập.
 */
type Filter = "all" | "unread";

function NotificationFilters({ filter, count, onChange }: {
  filter: Filter;
  count: number;
  onChange: (filter: Filter) => void;
}) {
  const options = [
    { value: "all", label: t`Tất cả`, Icon: IconBell },
    { value: "unread", label: count ? t`Chưa đọc (${count})` : t`Chưa đọc`, Icon: IconMail },
  ] as const;
  return (
    <div role="group" aria-label={t`Lọc thông báo`} className="mb-2.5 flex shrink-0 rounded-[22px] bg-border p-1">
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={filter === value}
          onClick={() => onChange(value)}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[18px] px-2 text-[15px] font-medium hover:bg-hover aria-pressed:bg-card aria-pressed:font-bold aria-pressed:text-[color:var(--primary-text,hsl(var(--primary)))] aria-pressed:shadow-sm lg:min-h-[46px] lg:text-[16px]"
        >
          <Icon aria-hidden="true" className="size-5 shrink-0" />
          {label}
        </button>
      ))}
    </div>
  );
}

function NotificationRow({ row, expanded, onOpen }: {
  row: FeedRow;
  expanded: boolean;
  onOpen: (row: FeedRow) => void;
}) {
  const expandable = row.kind === "announcement";
  const isEvent = !expandable && /\/events(?:[/?#]|$)/.test(row.url ?? "");
  const isContribution = !expandable && /\/contributions(?:[/?#]|$)/.test(row.url ?? "");
  const Icon = isEvent ? IconCalendar : isContribution ? IconBook : IconBell;
  const iconColor = isEvent ? "bg-[var(--warn)]" : isContribution ? "bg-[var(--ok)]" : "bg-soft text-[color:var(--primary-text,hsl(var(--primary)))]";
  const body = expanded
    ? row.body?.replace(/(\*\*|__)/g, "")
    : previewLines(row.body, 2).join("\n");
  const meta = [row.at && formatRelative(row.at), row.level && LEVEL_LABEL[row.level]]
    .filter(Boolean).join(" · ");

  return (
    <li className="relative [&+li]:before:pointer-events-none [&+li]:before:absolute [&+li]:before:inset-x-[14px] [&+li]:before:left-[76px] [&+li]:before:top-0 [&+li]:before:border-t-[.5px] [&+li]:before:border-[var(--ke)]">
      <button
        type="button"
        aria-expanded={expandable ? expanded : undefined}
        onClick={() => onOpen(row)}
        className="relative flex w-full items-start gap-3 rounded-[inherit] py-3 pl-3 pr-9 text-left hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className={`grid size-[52px] shrink-0 place-items-center rounded-full ${iconColor}`}>
          <Icon aria-hidden="true" className="size-[26px]" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-[3px] break-words">
          <span className={`text-[17px] leading-[1.35] lg:text-[16px] ${row.read ? "font-medium" : "font-bold"}`}>
            {row.title}
          </span>
          {body && (
            <span className={`whitespace-pre-line text-[16px] leading-[1.45] text-muted-foreground lg:text-[15px] ${expanded ? "" : "line-clamp-2"}`}>
              {body}
            </span>
          )}
          {expandable && body && (
            <span className="inline-flex items-center gap-0.5 text-[16px] font-semibold text-[color:var(--primary-text,hsl(var(--primary)))] lg:text-[15px]">
              {expanded ? t`Thu gọn` : t`Xem thêm`}
              {expanded ? <IconChevronUp className="size-[18px]" /> : <IconChevronDown className="size-[18px]" />}
            </span>
          )}
          {meta && (
            <span className={`text-[15px] lg:text-[14px] ${row.read ? "text-muted-foreground" : "font-semibold text-[color:var(--primary-text,hsl(var(--primary)))]"}`}>
              {meta}
            </span>
          )}
        </span>
        {!row.read && (
          <span role="img" aria-label={t`Chưa đọc`} className={`absolute right-3.5 size-3 rounded-full bg-primary ${expandable ? "top-8" : "top-4"}`} />
        )}
        {!expandable && <IconChevronRight aria-hidden="true" className="absolute right-2.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />}
      </button>
    </li>
  );
}

function NotificationGroup({ title, rows, expanded, onOpen }: {
  title: string;
  rows: FeedRow[];
  expanded: string | null;
  onOpen: (row: FeedRow) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <CollapsibleCard title={title} description={t`${rows.length} thông báo.`} className="bg-transparent" contentClassName="p-0 sm:p-0">
      <ul className="overflow-hidden rounded-2xl bg-card">
        {rows.map((row) => (
          <NotificationRow key={row.key} row={row} expanded={expanded === row.key} onOpen={onOpen} />
        ))}
      </ul>
    </CollapsibleCard>
  );
}

export function NotificationBell() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { current, open: openPanel, close: closePanel } = usePanel();
  const open = current === "notifications";
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data: annUnread = 0 } = useQuery({
    queryKey: queryKeys.announcementsUnreadCount(),
    queryFn: () => announcementsUnreadCount(),
    enabled: !!user,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  // Hộp thư riêng: nhắc giỗ, đóng góp, thông gia, bản tin tuần — đúng
  // những gì đã gửi qua email cho chính người này. Trước đây chỉ nằm
  // trong hộp thư email; mail rơi vào thư rác là mất luôn.
  const { data: inboxUnread = 0 } = useQuery({
    queryKey: ["inbox-unread"],
    queryFn: inboxUnreadCount,
    enabled: !!user,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const count = unreadTotal(annUnread, inboxUnread);

  // Chỉ tải danh sách + trạng thái đọc khi mở popover.
  const listQ = useQuery({
    queryKey: queryKeys.announcements(),
    queryFn: () => listAnnouncements(),
    enabled: !!user && open,
    staleTime: 30_000,
  });
  const inboxQ = useQuery({
    queryKey: ["inbox-list"],
    queryFn: () => listMyInbox(50),
    enabled: !!user && open,
    staleTime: 30_000,
  });
  const readsQ = useQuery({
    queryKey: queryKeys.announcementReads(),
    queryFn: () => listMyAnnouncementReads(),
    enabled: !!user && open,
    staleTime: 30_000,
  });

  const markAllM = useMutation({
    // Cả hai nguồn: người dùng bấm "đánh dấu tất cả" là muốn cái chấm đỏ
    // biến mất, không quan tâm tin đến từ bảng nào.
    mutationFn: async () => {
      await Promise.all([announcementsMarkAllRead(), markAllInboxRead()]);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.announcementReads() });
      qc.invalidateQueries({ queryKey: queryKeys.announcementsUnreadCount() });
      qc.invalidateQueries({ queryKey: ["inbox-unread"] });
      qc.invalidateQueries({ queryKey: ["inbox-list"] });
    },
  });

  if (!user) return null;

  const reads = readsQ.data ?? new Set<string>();
  const allRows = mergeFeed(listQ.data ?? [], reads, inboxQ.data ?? []);
  const rows = (
    filter === "unread" ? allRows.filter((r) => !r.read) : allRows
  ).slice(0, 50);

  const { today, earlier } = groupFeedByDay(rows);
  const loading = listQ.isLoading || inboxQ.isLoading || readsQ.isLoading;

  const markRead = (row: FeedRow) => {
    if (row.read) return;
    const mark =
      row.kind === "announcement"
        ? markAnnouncementRead(row.id)
        : markInboxRead(row.id);
    mark
      .then(() => {
        qc.invalidateQueries({ queryKey: queryKeys.announcementReads() });
        qc.invalidateQueries({
          queryKey: queryKeys.announcementsUnreadCount(),
        });
        qc.invalidateQueries({ queryKey: ["inbox-unread"] });
        qc.invalidateQueries({ queryKey: ["inbox-list"] });
      })
      .catch(() => {});
  };

  // Đi sang trang khác từ panel: nếu panel do app mở (đã đẩy 1 history entry)
  // thì THAY entry đó, để Back từ trang đích về trang cũ chứ không mở lại panel.
  const go = (to: string) => {
    const pushed = (location.state as { panelOpened?: boolean } | null)
      ?.panelOpened;
    navigate(to, { replace: !!pushed });
  };

  const openItem = (row: FeedRow) => {
    markRead(row);
    if (row.kind === "announcement") {
      // Mở rộng ngay trong panel, không đi sang trang khác.
      setExpanded((k) => (k === row.key ? null : row.key));
      return;
    }
    go(row.url ?? "/announcements");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => (open ? closePanel() : openPanel("notifications"))}
        aria-label={
          count > 0 ? t`${count} thông báo chưa đọc` : t`Thông báo hệ thống`
        }
        aria-expanded={open}
        className={`${HDR_BTN} inline-flex`}
      >
        <IconBell className="size-[22px]" />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-xs font-semibold leading-none text-destructive-foreground">
            {formatBadge(count)}
          </span>
        )}
      </button>

      <SidePanel
        open={open}
        title={t`Thông báo`} subtitle={t`Việc mới trong dòng họ.`}
        onClose={closePanel}
        bare
        guard={false}
        desktopCloseOnly
        headerAction={
          <Button
            type="button"
            variant="ghost"
            onClick={() => markAllM.mutate()}
            disabled={count === 0 || markAllM.isPending}
            className="h-11 gap-[5px] whitespace-nowrap px-2 hover:bg-hover text-[16px] font-semibold text-[color:var(--primary-text,hsl(var(--primary)))] lg:text-[15px]"
          >
            <IconCheck className="size-[18px]" />
            {markAllM.isPending ? t`Đang lưu…` : t`Đọc tất cả`}
          </Button>
        }
      >
        <div className="flex min-h-0 flex-1 flex-col px-3 lg:px-3.5">
          <NotificationFilters filter={filter} count={count} onChange={setFilter} />
          <div className="min-h-0 flex-auto overflow-y-auto rounded-2xl pb-4 [scrollbar-width:none]">
            {loading ? (
              <p role="status" className="py-8 text-center text-muted-foreground">{t`Đang tải…`}</p>
            ) : rows.length === 0 ? (
              <div className="my-4 flex flex-col items-center gap-3.5 rounded-2xl bg-card px-6 py-16 text-center text-[17px] text-muted-foreground lg:text-[16px]">
                <span className="grid size-[88px] place-items-center rounded-full bg-background">
                  <IconBell aria-hidden="true" className="size-10" />
                </span>
                <p>{filter === "unread" ? t`Không còn thông báo chưa đọc.` : t`Chưa có thông báo nào.`}</p>
              </div>
            ) : (
              <>
                <NotificationGroup title={t`Hôm nay`} rows={today} expanded={expanded} onOpen={openItem} />
                <NotificationGroup title={t`Trước đó`} rows={earlier} expanded={expanded} onOpen={openItem} />
              </>
            )}
          </div>
          <footer className="shrink-0 pb-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              className="h-11 w-full gap-1.5 rounded-[14px] bg-card px-2 whitespace-nowrap text-[17px] font-semibold text-foreground hover:bg-hover lg:text-[15px]"
              onClick={() => go("/announcements")}
            >
              <IconList className="size-[18px]" />
              {t`Xem tất cả thông báo`}
            </Button>
          </footer>
        </div>
      </SidePanel>
    </>
  );
}
