import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Chip } from "@/components/Chip";
import { IconAlertTriangle } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  addComment,
  communityErrorText,
  deleteComment,
  getComments,
  modComment,
} from "./api";
import { COMMUNITY_QUERY } from "./queryOptions";
import { TIER_LABEL, type CommunityComment } from "./types";

/**
 * Bình luận dưới một người: một cấp trả lời, không liên kết (ghi nguồn bằng chữ). Bình luận bị báo cáo đủ nhiều thì tự ẩn; tác giả và
 * người điều hành vẫn đọc được. Không có Like — chỉ trả lời. Tên người bình luận bấm được để xem hồ sơ người đóng góp.
 */
export function PersonComments({
  personId,
  restricted,
  moderator,
  onReport,
  onOpenContributor,
}: {
  personId: string;
  restricted: boolean;
  moderator: boolean;
  onReport: (c: CommunityComment) => void;
  onOpenContributor: (publicId: string) => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<CommunityComment | null>(null);
  const [busy, setBusy] = useState(false);
  const { data } = useQuery({
    queryKey: ["community", "comments", personId],
    queryFn: () => getComments(personId),
    ...COMMUNITY_QUERY,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["community"] });

  const top = (data ?? []).filter((c) => c.parent_id === null);
  const repliesOf = (id: number) =>
    (data ?? []).filter((c) => c.parent_id === id);

  async function run(fn: () => Promise<unknown>, ok?: string) {
    try {
      await fn();
      if (ok) toast.success(ok);
      refresh();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !body.trim()) return;
    setBusy(true);
    await run(async () => {
      await addComment(personId, body.trim(), replyTo?.id ?? null);
      setBody("");
      setReplyTo(null);
    }, "Đã gửi bình luận.");
    setBusy(false);
  }

  const row = (c: CommunityComment, isReply: boolean) => (
    <li
      key={c.id}
      className={`space-y-1 p-3 text-sm ${isReply ? "ml-4 border-l" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          className="font-medium hover:underline"
          onClick={() => onOpenContributor(c.author)}
        >
          {c.mine ? "Bạn" : c.label}
        </button>
        {c.tier !== "new" && <Chip tone="neutral">{TIER_LABEL[c.tier]}</Chip>}
        <span className="text-xs text-muted-foreground">
          {new Date(c.at).toLocaleDateString("vi-VN")}
        </span>
        {c.hidden && <Chip tone="warning">Đã ẩn</Chip>}
      </div>
      <p className={c.hidden ? "italic text-muted-foreground" : ""}>{c.body}</p>
      {!restricted && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {!isReply && !c.hidden && (
            <Button size="sm" variant="outline" onClick={() => setReplyTo(c)}>
              Trả lời
            </Button>
          )}
          {!c.mine && !c.hidden && (
            <Button size="sm" variant="outline" onClick={() => onReport(c)}>
              <IconAlertTriangle className="mr-1 h-3.5 w-3.5" />
              Báo cáo
            </Button>
          )}
          {(c.mine || moderator) && (
            <Button
              size="sm"
              variant="destructive-outline"
              onClick={() =>
                run(() => deleteComment(c.id), "Đã xoá bình luận.")
              }
            >
              Xoá
            </Button>
          )}
          {moderator && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(() => modComment(c.id, c.hidden ? "restore" : "hide"))
              }
            >
              {c.hidden ? "Khôi phục" : "Ẩn"}
            </Button>
          )}
        </div>
      )}
    </li>
  );

  return (
    <section className="space-y-2">
      <h3 className="text-base font-medium">
        Bình luận{data && data.length > 0 ? ` (${data.length})` : ""}
      </h3>
      {top.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {top.map((c) => (
            <div key={c.id}>
              {row(c, false)}
              {repliesOf(c.id).map((r) => row(r, true))}
            </div>
          ))}
        </ul>
      )}
      {top.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Chưa có bình luận. Hãy ghi thêm điều bạn biết về người này, kèm nguồn.
        </p>
      )}
      {!restricted && (
        <form onSubmit={send} className="space-y-2">
          <Label htmlFor="ct-comment">
            {replyTo
              ? `Trả lời ${replyTo.mine ? "bạn" : replyTo.label}`
              : "Thêm bình luận"}
          </Label>
          <Textarea
            id="ct-comment"
            maxLength={1000}
            placeholder="Vd: Theo bia mộ ở nghĩa trang làng, cụ mất năm 1970"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            {replyTo && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setReplyTo(null)}
              >
                Bỏ trả lời
              </Button>
            )}
            <Button type="submit" disabled={busy || !body.trim()}>
              {busy ? "Đang gửi…" : "Gửi"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
