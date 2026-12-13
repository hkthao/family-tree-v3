import { contributorDisplayName } from "./displayText";
import { lazyMessages } from "@/lib/i18n/lazy";
import { currentIntlTag } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { msg, t, plural } from "@lingui/core/macro";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";

import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { IconClock, IconHeart, IconTree } from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { useToast } from "@/components/Toast";

import { communityErrorText, getFeed, thankEdit } from "./api";
import { PAGE_SIZES, useCommunityState } from "./listState";
import { COMMUNITY_QUERY } from "./queryOptions";
import { TIER_LABEL, type FeedFilter, type FeedItem } from "./types";

const FIELD_LABEL: Record<string, string> = lazyMessages({
  full_name: msg`họ tên`,
  gender: msg`giới tính`,
  birth_year: msg`năm sinh`,
  death_year: msg`năm mất`,
  birth_place: msg`nơi sinh`,
  source: msg`nguồn`,
  is_living: msg`tình trạng`,
});

function show(field: string | null, v: unknown): string {
  if (v === null || v === undefined || v === "") return t`(trống)`;
  if (field === "gender") return v === "M" ? t`Nam` : t`Nữ`;
  if (field === "is_living") return v ? t`còn sống` : t`đã mất`;
  return String(v);
}

function sentence(i: FeedItem): string {
  switch (i.action) {
    case "add":
      return t`đã thêm ${i.person_name} vào cây`;
    case "edit":
      return t`đã sửa ${FIELD_LABEL[i.field ?? ""] ?? i.field} của ${i.person_name}: ${show(i.field, i.old)} → ${show(i.field, i.new)}`;
    case "revert":
      return t`đã hoàn tác ${FIELD_LABEL[i.field ?? ""] ?? i.field} của ${i.person_name}`;
    case "lock":
      return t`đã khoá dữ kiện của ${i.person_name}`;
    case "claim":
      return t`${i.person_name} đã nhận hồ sơ của mình`;
    case "comment":
      return t`đã bình luận về ${i.person_name}`;
    default:
      return `${i.action} · ${i.person_name}`;
  }
}

/**
 * Nút tim "Cảm ơn": bấm một lần (tim đặc = đã cảm ơn), kèm số lời cảm ơn. Dòng của chính mình hoặc không cảm ơn được thì
 * chỉ hiện số khi đã có người cảm ơn. Vùng chạm rộng hơn nút nhìn thấy.
 */
function ThankButton({
  item,
  onThank,
}: {
  item: FeedItem;
  onThank: () => void;
}) {
  const can =
    item.kind === "edit" &&
    ["add", "edit", "revert"].includes(item.action) &&
    !item.mine &&
    !item.thanked;
  if (!can && !item.thanked && item.thanks === 0) return null;
  const count = plural(item.thanks, { other: "{0} lời cảm ơn" });
  const label = can ? t`Cảm ơn` : count;
  return (
    <button
      type="button"
      disabled={!can}
      onClick={onThank}
      aria-label={label}
      title={item.thanks > 0 ? `${label} · ${count}` : label}
      className={`relative inline-flex h-7 min-w-9 items-center justify-center gap-1 rounded-full border px-2 text-xs font-medium after:absolute after:-inset-2 ${
        can
          ? "text-muted-foreground hover:border-rose-500 hover:text-rose-500"
          : "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300"
      }`}
    >
      <IconHeart className="h-3.5 w-3.5" filled={item.thanked || !can} />
      {item.thanks > 0 && item.thanks}
    </button>
  );
}

/**
 * Bảng hoạt động: dòng thời gian "ai vừa thêm / sửa / bình luận gì", mới nhất lên đầu — KHÔNG xếp theo độ hot, không Like.
 * Chỉ nói tới người bạn được phép thấy. Mỗi lần thêm / sửa có nút tim "Cảm ơn" (một lần, không tự cảm ơn mình).
 */
export function ActivityFeed({
  filter,
  branchId,
  actor,
  onOpenPerson,
  onOpenContributor,
}: {
  filter: FeedFilter;
  branchId: string | null;
  actor: string | null;
  onOpenPerson: (personId: string) => void;
  onOpenContributor: (publicId: string) => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  // "Của tôi" = lọc theo public_id của chính mình (do trang truyền vào qua `actor`).
  const branch = filter === "nhanh" ? branchId : null;
  const who = filter === "toi" ? actor : null;
  const { q: text, size, page, patch } = useCommunityState();
  const search = text.trim();
  const q = useQuery({
    queryKey: ["community", "feed", filter, branch, who, search, size, page],
    queryFn: () => getFeed(size, (page - 1) * size, who, branch, search),
    placeholderData: keepPreviousData,
    ...COMMUNITY_QUERY,
  });
  const items = q.data?.items ?? [];
  const total = q.data?.total ?? items.length;

  const outOfRange =
    page > 1 && !!q.data && !q.isFetching && items.length === 0;
  useEffect(() => {
    if (outOfRange) patch({ trang: null });
  }, [outOfRange, patch]);

  async function thank(i: FeedItem) {
    try {
      await thankEdit(i.id);
      toast.success(t`Đã gửi lời cảm ơn.`);
      qc.invalidateQueries({ queryKey: ["community", "feed"] });
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    }
  }

  if (q.isLoading)
    return (
      <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        <Trans>Đang tải…</Trans>
      </div>
    );
  if (items.length === 0 && page === 1)
    return (
      <EmptyState
        icon={<IconTree className="h-9 w-9" />}
        title={
          search
            ? t`Không có hoạt động nào khớp`
            : filter === "nhanh" && !branchId
            ? t`Chọn một nhánh trước`
            : t`Chưa có hoạt động nào`
        }
        description={
          search
            ? t`Thử từ khoá khác hoặc bỏ bộ lọc trong Tuỳ chọn.`
            : filter === "nhanh" && !branchId
            ? t`Mở một người trên cây rồi chọn lại “Nhánh đang xem”.`
            : t`Khi có người thêm, sửa hoặc bình luận, bạn sẽ thấy ở đây.`
        }
      />
    );

  return (
    <div className="space-y-3">
      <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
        {items.map((i) => {
          return (
            // Không có hình để hiện → không có ô icon / ảnh đầu dòng (cùng khung, cùng khoảng đệm với Danh bạ).
            <li
              key={`${i.kind}-${i.id}`}
              className="p-3 transition-colors hover:bg-muted/40"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-sm">
                  <button
                    type="button"
                    className="font-medium hover:underline"
                    onClick={() => onOpenContributor(i.actor)}
                  >
                    {i.mine ? t`Bạn` : contributorDisplayName(i.label)}
                  </button>{" "}
                  <button
                    type="button"
                    className="text-left hover:underline"
                    onClick={() => onOpenPerson(i.person_id)}
                  >
                    {sentence(i)}
                  </button>
                </p>
                {i.body && (
                  <p className="line-clamp-2 text-sm italic text-muted-foreground">
                    “{i.body}”
                  </p>
                )}
                {/* Một hàng chip dồn sang PHẢI; lời cảm ơn là nút tim nhỏ cùng cỡ chip. */}
                <div className="flex flex-wrap items-center justify-end gap-1.5 [&>*]:shrink-0">
                  <ThankButton item={i} onThank={() => thank(i)} />
                  {i.tier !== "new" && (
                    <Chip tone="neutral">{TIER_LABEL[i.tier]}</Chip>
                  )}
                  <Chip tone="neutral" icon={<IconClock className="h-3 w-3" />}>
                    {new Date(i.at).toLocaleString(currentIntlTag(), {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Chip>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <Pagination
        page={page}
        totalPages={Math.max(1, Math.ceil(total / size))}
        total={total}
        pageSize={size}
        unit={plural(total, { other: "hoạt động" })}
        isFetching={q.isFetching}
        onPageChange={(n) =>
          patch({ trang: n > 1 ? String(n) : null }, { replace: false })
        }
        pageSizeOptions={PAGE_SIZES}
        onPageSizeChange={(n) =>
          patch({ tl: n === 20 ? null : String(n), trang: null })
        }
      />
    </div>
  );
}
