import { roleLabel } from "@/lib/personRoles";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { COMMUNITY_QUERY } from "./queryOptions";
import { Chip } from "@/components/Chip";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";

import {
  communityErrorText,
  getHistory,
  revertEdit,
  unmergePersons,
} from "./api";
import { TIER_LABEL, type HistoryEntry, type Tier } from "./types";

const FIELD_LABEL: Record<string, string> = {
  role: "vai trò",
  full_name: "họ tên",
  gender: "giới tính",
  birth_year: "năm sinh",
  death_year: "năm mất",
  birth_place: "nơi sinh",
  source: "nguồn",
  is_living: "tình trạng",
};

function show(field: string | null, v: unknown): string {
  if (v === null || v === undefined || v === "") return "(trống)";
  if (field === "role") return roleLabel(v) ?? String(v);
  if (field === "gender") return v === "M" ? "Nam" : "Nữ";
  if (field === "is_living") return v ? "còn sống" : "đã mất";
  return String(v);
}

function describe(e: HistoryEntry): string {
  switch (e.action) {
    case "add":
      return "Thêm vào cây";
    case "edit":
      return `Sửa ${FIELD_LABEL[e.field ?? ""] ?? e.field}: ${show(e.field, e.old)} → ${show(e.field, e.new)}`;
    case "revert":
      return `Hoàn tác ${FIELD_LABEL[e.field ?? ""] ?? e.field}: về ${show(e.field, e.new)}`;
    case "lock":
      return "Khoá dữ kiện";
    case "unlock":
      return "Mở khoá dữ kiện";
    case "claim":
      return "Người này đã nhận hồ sơ";
    case "link":
      return e.field === "spouse"
        ? `Nối vợ / chồng với ${(e.new as { name?: string } | null)?.name ?? "một người"}`
        : `Nối vào cha / mẹ ${(e.new as { name?: string } | null)?.name ?? ""}`;
    case "merge":
      return `Gộp “${(e.new as { dup_name?: string } | null)?.dup_name ?? "một bản trùng"}” vào người này`;
    case "unmerge":
      return `Hoàn tác gộp “${(e.new as { dup_name?: string } | null)?.dup_name ?? ""}”`;
    case "hide":
      return "Bị ẩn";
    case "unhide":
      return "Hiện lại";
    default:
      return e.action.startsWith("mod_") ? "Điều hành xử lý" : e.action;
  }
}

/**
 * Lịch sử thay đổi của một người: ai (bạn / bậc của người sửa — không lộ danh tính), khi nào, đổi gì, vì sao. Bậc Thành viên trở lên
 * hoàn tác được lần sửa của chính mình; bậc Tin cậy trở lên hoàn tác được của người khác. Server mới là nơi quyết định.
 */
export function PersonHistory({
  personId,
  myTier,
  locked,
}: {
  personId: string;
  myTier: Tier;
  locked: boolean;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({
    queryKey: ["community", "history", personId],
    queryFn: () => getHistory(personId),
    ...COMMUNITY_QUERY,
  });
  const isMemberUp = myTier !== "new";
  const isTrustedUp = myTier === "trusted" || myTier === "moderator";

  const undone = new Set(
    (data ?? [])
      .filter((x) => x.action === "unmerge")
      .map((x) => (x.new as { merge_id?: number } | null)?.merge_id),
  );

  async function undoMerge(e: HistoryEntry) {
    const id = (e.new as { merge_id?: number } | null)?.merge_id;
    if (!id) return;
    try {
      await unmergePersons(id);
      toast.success("Đã hoàn tác gộp.");
      qc.invalidateQueries({ queryKey: ["community"] });
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    }
  }

  async function undo(e: HistoryEntry) {
    try {
      await revertEdit(e.id);
      toast.success("Đã hoàn tác.");
      qc.invalidateQueries({ queryKey: ["community"] });
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    }
  }

  if (isLoading)
    return <p className="text-sm text-muted-foreground">Đang tải lịch sử…</p>;
  if (!data || data.length === 0) return null;

  return (
    <section className="space-y-2">
      <h3 className="text-base font-medium">Lịch sử thay đổi</h3>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {data.map((e) => {
          const canUndo =
            e.action === "edit" &&
            !e.reverted &&
            isMemberUp &&
            (e.mine || isTrustedUp) &&
            (!locked || isTrustedUp);
          const mergeId = (e.new as { merge_id?: number } | null)?.merge_id;
          const canUndoMerge =
            e.action === "merge" && isTrustedUp && !undone.has(mergeId);
          return (
            <li key={e.id} className="space-y-1 p-3 text-sm">
              <p
                className={
                  e.reverted ? "text-muted-foreground line-through" : ""
                }
              >
                {describe(e)}
              </p>
              {e.reason && (
                <p className="text-xs text-muted-foreground">
                  Lý do: {e.reason}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {e.mine ? "Bạn" : TIER_LABEL[e.by_tier as Tier]} ·{" "}
                  {new Date(e.at).toLocaleDateString("vi-VN")}
                  {e.reverted && <Chip tone="neutral">Đã hoàn tác</Chip>}
                </span>
                {canUndoMerge && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => undoMerge(e)}
                  >
                    Hoàn tác gộp
                  </Button>
                )}
                {canUndo && (
                  <Button size="sm" variant="outline" onClick={() => undo(e)}>
                    Hoàn tác
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
