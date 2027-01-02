import { currentIntlTag } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { IconScroll } from "@/components/icons";
import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { useAuth } from "@/hooks/useAuth";
import { queryKeys } from "@/lib/queries/keys";
import {
  listAudit,
  type AuditAction,
  type AuditRow,
} from "@/lib/queries/audit";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
interface Props {
  clanId: string;
  limit?: number;
}

const ENTITY_LABEL: Record<string, string> = lazyMessages({
  person: msg`Người`,
  family: msg`Gia đình`,
  branch: "Chi",
  person_link: msg`Thông gia`,
}) as Record<string, string>;

const ACTION_LABEL: Record<string, string> = lazyMessages({
  insert: msg`Thêm mới`,
  update: msg`Sửa`,
  delete: msg`Xoá`,
}) as Record<string, string>;

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diffMin = Math.round((now - then) / 60_000);
  const diffHr = Math.round((now - then) / 3_600_000);
  const diffDay = Math.round((now - then) / 86_400_000);
  if (diffMin < 1) return t`vừa xong`;
  if (diffMin < 60) return t`${diffMin} phút`;
  if (diffHr < 24) return t`${diffHr} giờ`;
  if (diffDay === 1) return t`Hôm qua`;
  if (diffDay < 7) return t`${diffDay} ngày`;
  return new Date(iso).toLocaleDateString(currentIntlTag(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function entityName(r: AuditRow): string {
  const src = r.after ?? r.before ?? {};
  if (typeof src["full_name"] === "string") return src["full_name"] as string;
  if (typeof src["name"] === "string") return src["name"] as string;
  return t`(không tên)`;
}

/**
 * "Hoạt động gần đây" trên Dashboard — same visual contract như trang
 * `/audit`: danh sách phẳng, mỗi việc hai dòng. Chỉ ngắn (limit=5) và không có nút Khôi phục / Xem JSON
 * (those live in /audit).
 */
export function RecentActivityPanel({ clanId, limit = 5 }: Props) {
  const { user } = useAuth();
  const userId = user?.id ?? "";

  const params = { page: 1, pageSize: limit } as const;
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.audit(clanId, userId, params),
    queryFn: () => listAudit(clanId, params),
    enabled: !!userId,
  });

  if (isLoading) {
    return (
      <p className="text-sm text-muted-foreground">{t`Đang tải hoạt động…`}</p>
    );
  }
  if (!data || data.rows.length === 0) {
    return null;
  }

  return (
    <SectionCard
      id="activity"
      icon={<IconScroll />}
      title={t`Hoạt động gần đây`}
      description={t`Ai vừa thêm, sửa gì.`}
      bodyClassName="p-0"
      footer={
        <Link
          to={`/clans/${clanId}/audit`}
          className={`${CARD_TEXT_ACTION} -mr-2`}
        >
          {t`Xem nhật ký →`}
        </Link>
      }
    >
      {/* Mỗi việc hai dòng: tên ở trên, "việc gì · loại · lúc nào" ở dưới — một cột chữ, không ô màu, không cột phải. */}
      <ul className="apple-lines [&>li+li]:relative [&>li+li]:before:absolute [&>li+li]:before:inset-x-3.5 [&>li+li]:before:top-0 [&>li+li]:before:border-t-[0.5px] [&>li+li]:before:border-[color:var(--ke)]">
        {data.rows.map((r) => {
          const action = (r.action as AuditAction) || "update";
          const linkTarget =
            r.entity_type === "person"
              ? `/clans/${clanId}/people/${r.entity_id}`
              : `/clans/${clanId}/audit`;
          return (
            <li key={r.id}>
              <Link to={linkTarget} className="block px-3.5 py-2 hover:text-primary">
                <span className="block truncate text-[15px] font-medium">{entityName(r)}</span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  <span className={action === "delete" ? "text-destructive" : undefined}>{ACTION_LABEL[action] ?? action}</span>
                  {" · "}{ENTITY_LABEL[r.entity_type] ?? r.entity_type}{" · "}
                  <time dateTime={r.changed_at} title={new Date(r.changed_at).toLocaleString(currentIntlTag())}>
                    {formatRelative(r.changed_at)}
                  </time>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
