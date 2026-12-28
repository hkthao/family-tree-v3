import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DatePicker } from "@/components/ui/date-picker";
import { lazy, Suspense, useContext, useState } from "react";
import { Link } from "react-router-dom";

import { FilterableSelect } from "@/components/FilterableSelect";
import { InSidePanelContext } from "@/components/panel/context";
import { useToast } from "@/components/Toast";
import {
  IconBook,
  IconCheck,
  IconPencil,
  IconScroll,
  IconTag,
  IconX,
} from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { useAuth } from "@/hooks/useAuth";
import { isClanAdmin } from "@/hooks/useClanContext";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import {
  createClanPost,
  updateClanPost,
  type ClanPost,
  type ClanPostType,
} from "@/lib/queries/clan_posts";
import { queryKeys } from "@/lib/queries/keys";
import { normalizePostMarkdown, postExcerpt } from "@/lib/postMarkdown";

import { Trans } from "@lingui/react/macro";
import { t, msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
import "./BoardPostForm.css";
// Trình soạn / hiển thị Markdown kéo theo thư viện lớn → chỉ nạp khi mở form hoặc đọc bài.
const MarkdownEditor = lazy(() => import("@/components/markdown/MarkdownEditor"));
const MarkdownView = lazy(() => import("@/components/markdown/MarkdownView"));

const TYPE_OPTIONS: Array<{ value: ClanPostType; label: string }> =
  lazyMessages([
    { value: "news", label: msg`Tin` },
    { value: "event", label: msg`Sự kiện` },
    { value: "birth", label: msg`Sinh` },
    { value: "death", label: msg`Cáo phó` },
    { value: "notice", label: msg`Thông báo` },
  ]) as unknown as Array<{ value: ClanPostType; label: string }>;

/**
 * Form chung cho cả "Đăng bài mới" và "Sửa bài". Khi `post` truyền
 * vào → edit mode, không thì create.
 *
 * Khi non-admin tạo bài mới → ép status='pending' (RLS chặn nếu sai).
 * Khi edit, status không thay đổi qua form này — trigger guard 32.3.t2
 * chặn non-admin đổi status; admin moderate qua RPC riêng.
 */
export function BoardPostForm({
  clan,
  post,
  onDone,
  onCancel,
  readOnly = false,
  canEdit = false,
  onEdit,
}: {
  clan: ClanDetail;
  /** Có giá trị → edit; null/undef → create. */
  post?: ClanPost | null;
  /** Sau khi save thành công — Page điều hướng. */
  onDone: (postId: string) => void;
  onCancel: () => void;
  /** Chế độ xem (ngăn kéo): khoá mọi ô; thanh nút chỉ còn "Sửa" (nếu `canEdit`). */
  readOnly?: boolean;
  canEdit?: boolean;
  onEdit?: () => void;
}) {
  const inPanel = useContext(InSidePanelContext);
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const admin = isClanAdmin(clan);
  const isEdit = !!post;

  const [type, setType] = useState<ClanPostType>(post?.type ?? "news");
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [eventDate, setEventDate] = useState(post?.event_date ?? "");

  const saveM = useMutation({
    mutationFn: async (): Promise<string> => {
      if (isEdit && post) {
        await updateClanPost(post.id, {
          type,
          title: title.trim() || null,
          body: body.trim(),
          event_date: eventDate || null,
        });
        return post.id;
      }
      if (!user) throw new Error("Not authenticated");
      const created = await createClanPost({
        clanId: clan.id,
        authorId: user.id,
        type,
        title: title.trim() || null,
        body: body.trim(),
        eventDate: eventDate || null,
        // KEY: non-admin BUỘC 'pending' (RLS chặn nếu sai).
        status: admin ? "published" : "pending",
      });
      return created.id;
    },
    onSuccess: (postId) => {
      toast.success(
        isEdit
          ? t`Đã lưu bài`
          : admin
            ? t`Đã đăng bài`
            : t`Đã gửi — chờ admin duyệt`,
        { description: title.trim() || postExcerpt(body, 60) },
      );
      qc.invalidateQueries({ queryKey: queryKeys.clanPosts(clan.id) });
      qc.invalidateQueries({ queryKey: queryKeys.clanPostsPending(clan.id) });
      if (isEdit) {
        qc.invalidateQueries({ queryKey: queryKeys.clanPost(postId) });
      }
      onDone(postId);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (body.trim()) saveM.mutate();
      }}
      // Trong ngăn kéo: không khung thẻ (panel đã có tiêu đề + nền); trên trang: giữ thẻ.
      className={`post-form space-y-4 ${inPanel ? "" : "rounded-xl border bg-card p-4 shadow-sm"}`}
    >
      {!admin && !isEdit && !readOnly && (
        <Alert>
          <AlertDescription>
            <Trans>
              <Trans>
                <Trans>
                  Bài sẽ chuyển vào hàng chờ duyệt. Admin của dòng họ sẽ kiểm
                  tra và quyết định đăng hay không.
                </Trans>
              </Trans>
            </Trans>
          </AlertDescription>
        </Alert>
      )}

      <ReadOnlyFieldset readOnly={readOnly} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="post-type">{t`Loại bài`}</Label>
          <FilterableSelect
            id="post-type"
            icon={<IconTag />}
            value={type}
            onChange={(v) => setType(v as typeof type)}
            options={TYPE_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
            }))}
            emptyLabel={t`Chọn loại bài`}
            filterLabel={t`Loại bài`}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="post-title">{isEdit && !post?.title ? t`Tiêu đề (tuỳ chọn)` : t`Tiêu đề`}</Label>
          <Input
            id="post-title"
            icon={<IconScroll />}
            // Bài mới phải có tiêu đề (trang dòng họ hiển thị theo tiêu đề); bài cũ chưa có thì không ép.
            required={!isEdit || !!post?.title}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t`Vd: Họp họ rằm tháng Bảy`}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="post-body" className="inline-flex items-center gap-1.5">
            <IconBook className="h-4 w-4" />
            {t`Nội dung`}
          </Label>
          <Suspense fallback={<p className="text-sm text-muted-foreground">{t`Đang tải…`}</p>}>
            {readOnly ? (
              <MarkdownView source={normalizePostMarkdown(body)} />
            ) : (
              <MarkdownEditor
                value={body}
                onChange={setBody}
                height={inPanel ? 440 : 480}
                preview={inPanel ? "edit" : "live"}
                placeholder={t`Viết tin cho cả họ đọc… (hỗ trợ Markdown: ## tiêu đề, - danh sách, > trích dẫn, ![ảnh](https://…))`}
              />
            )}
          </Suspense>
          <p className="text-xs text-muted-foreground">
            {t`Ảnh đầu tiên (dán địa chỉ https) sẽ làm ảnh bìa bài trên trang dòng họ.`}
          </p>
        </div>

        {(type === "event" || type === "notice") && (
          <div className="space-y-2">
            <Label htmlFor="post-event-date">{t`Ngày diễn ra (tuỳ chọn)`}</Label>
            <DatePicker id="post-event-date" value={eventDate} onChange={setEventDate} />
          </div>
        )}
      </ReadOnlyFieldset>

      {readOnly ? (
        <>
          {/* Bình luận và duyệt bài ở trang bài viết. */}
          <Link
            to={`/clans/${clan.id}/board/${post?.id}`}
            className="inline-block text-sm text-primary hover:underline"
          >
            {t`Xem bình luận →`}
          </Link>
          {canEdit && onEdit && (
            <FormActions>
              <Button type="button" onClick={onEdit}>
                <IconPencil className="h-4 w-4 mr-1.5" />
                {t`Sửa`}
              </Button>
            </FormActions>
          )}
        </>
      ) : (
        <FormActions>
          <Button type="button" variant="outline" onClick={onCancel}>
            <IconX className="h-4 w-4 mr-1.5" />
            {t`Huỷ`}
          </Button>
          <Button type="submit" disabled={!body.trim() || saveM.isPending}>
            <IconCheck className="h-4 w-4 mr-1.5" />
            {saveM.isPending
              ? t`Đang lưu…`
              : isEdit
                ? t`Cập nhật`
                : admin
                  ? t`Đăng`
                  : t`Gửi duyệt`}
          </Button>
        </FormActions>
      )}
    </form>
  );
}
