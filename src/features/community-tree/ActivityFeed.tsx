import { contributorDisplayName } from "./displayText";
import { lazyMessages } from "@/lib/i18n/lazy";
import { currentIntlTag } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { msg, t, plural } from "@lingui/core/macro";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";

import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { IconClock, IconTree } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";

import { communityErrorText, getFeed, thankEdit } from "./api";
import { COMMUNITY_QUERY } from "./queryOptions";
import { TIER_LABEL, type FeedFilter, type FeedItem } from "./types";

const PAGE = 20;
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
 * Bảng hoạt động: dòng thời gian "ai vừa thêm / sửa / bình luận gì", mới nhất lên đầu — KHÔNG xếp theo độ hot, không Like.
 * Chỉ nói tới người bạn được phép thấy. Mỗi lần thêm / sửa có nút "Cảm ơn" (một lần, không tự cảm ơn mình).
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
  const q = useInfiniteQuery({
    queryKey: ["community", "feed", filter, branch, who],
    queryFn: ({ pageParam }) => getFeed(PAGE, pageParam, who, branch),
    initialPageParam: 0,
    getNextPageParam: (last, all) =>
      last.items.length < PAGE ? undefined : all.length * PAGE,
    ...COMMUNITY_QUERY,
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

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
  if (items.length === 0)
    return (
      <EmptyState
        icon={<IconTree className="h-9 w-9" />}
        title={
          filter === "nhanh" && !branchId
            ? t`Chọn một nhánh trước`
            : t`Chưa có hoạt động nào`
        }
        description={
          filter === "nhanh" && !branchId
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
                {/* Hàng cuối: nút "Cảm ơn" (nếu có) ở bên trái, các chip (ngày · bậc · cảm ơn) dồn sang PHẢI. */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {i.kind === "edit" &&
                      ["add", "edit", "revert"].includes(i.action) &&
                      !i.mine &&
                      !i.thanked && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => thank(i)}
                        >
                          <Trans>Cảm ơn</Trans>
                        </Button>
                      )}
                  </span>
                  <span className="ml-auto flex flex-wrap items-center justify-end gap-1.5 [&>*]:shrink-0">
                    {i.thanks > 0 && (
                      <Chip tone="rose">{plural(i.thanks, { other: "{0} lời cảm ơn" })}</Chip>
                    )}
                    {i.tier !== "new" && (
                      <Chip tone="neutral">{TIER_LABEL[i.tier]}</Chip>
                    )}
                    <Chip
                      tone="neutral"
                      icon={<IconClock className="h-3 w-3" />}
                    >
                      {new Date(i.at).toLocaleString(currentIntlTag(), {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Chip>
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {q.hasNextPage && (
        <Button
          variant="outline"
          className="w-full"
          disabled={q.isFetchingNextPage}
          onClick={() => q.fetchNextPage()}
        >
          {q.isFetchingNextPage ? t`Đang tải…` : t`Xem thêm`}
        </Button>
      )}
    </div>
  );
}
