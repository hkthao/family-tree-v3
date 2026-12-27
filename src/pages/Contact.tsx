import { CheckControl } from "@/components/ui/check-control";
import { useMutation } from "@tanstack/react-query";
import { CaptchaNotice } from "@/components/CaptchaNotice";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { AppHeader } from "@/components/AppHeader";
import { Breadcrumb } from "@/components/Breadcrumb";
import { IconCheck, IconHelp, IconMail } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitFeedback, type FeedbackCategory } from "@/lib/queries/feedback";

import { Trans } from "@lingui/react/macro";
import { msg, t } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
/**
 * /lien-he — trang liên hệ / gửi phản hồi đầy đủ.
 *
 * Bổ sung cho trang "Góp ý của tôi" (/gop-y, dành cho người đã đăng nhập). Trang standalone tiện cho:
 *  - Người đăng nhập gửi report dài có thời gian suy nghĩ
 *  - Anon visitor không gặp scroll-lock của modal
 *  - Link share được trên mạng xã hội ("Liên hệ tác giả")
 *
 * Bám đúng RLS feedback: anon được insert, owner được đọc lại của
 * chính mình (xem queries/feedback.ts + migration §32.4).
 */
/** "data" = yêu cầu về dữ liệu cá nhân: gửi như loại "other" kèm nhãn đầu dòng, bắt buộc để lại liên lạc. */
type ContactCategory = FeedbackCategory | "data";
const DATA_PREFIX = "[YÊU CẦU DỮ LIỆU CÁ NHÂN] ";

const CATEGORIES: Array<{
  value: ContactCategory;
  label: string;
  hint: string;
}> = lazyMessages([
  {
    value: "bug",
    label: msg`Lỗi / sự cố`,
    hint: msg`App hỏng, dữ liệu sai, trang trắng…`,
  },
  {
    value: "idea",
    label: msg`Đề xuất / ý kiến`,
    hint: msg`Tính năng muốn có, chỗ chưa tiện…`,
  },
  {
    value: "question",
    label: msg`Câu hỏi`,
    hint: msg`Hỏi cách dùng, hỏi về dữ liệu…`,
  },
  { value: "other", label: msg`Khác`, hint: msg`Mọi thứ khác.` },
  {
    value: "data",
    label: msg`Sửa / ẩn / xoá thông tin của tôi`,
    hint: msg`Bạn hoặc người thân xuất hiện trong một gia phả. Không cần có tài khoản.`,
  },
]) as unknown as Array<{
  value: ContactCategory;
  label: string;
  hint: string;
}>;

export default function Contact() {
  const toast = useToast();
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [params] = useSearchParams();
  const [category, setCategory] = useState<ContactCategory>(
    params.get("loai") === "du-lieu" ? "data" : "idea",
  );
  const isData = category === "data";
  const [sent, setSent] = useState(false);
  // Chống bot cho khách chưa đăng nhập: ô bẫy (người thật không thấy) + thời gian điền form.
  const [trap, setTrap] = useState("");
  const openedAt = useRef(Date.now());

  const mutation = useMutation({
    mutationFn: () =>
      submitFeedback({
        message: isData ? DATA_PREFIX + message.trim() : message.trim(),
        category: isData ? "other" : category,
        contact: contact.trim() || null,
        pageUrl: typeof window === "undefined" ? null : window.location.href,
        website: trap,
        elapsedMs: Date.now() - openedAt.current,
      }),
    onSuccess: () => {
      toast.success(t`Đã gửi liên hệ`, {
        description: t`Cảm ơn bạn — chúng tôi sẽ xem sớm nhất.`,
      });
      setMessage("");
      setContact("");
      setSent(true);
      openedAt.current = Date.now();
    },
    onError: (e) =>
      toast.error(t`Không gửi được`, { description: (e as Error).message }),
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim() || mutation.isPending) return;
    if (isData && !contact.trim()) return;
    setSent(false);
    mutation.mutate();
  }

  return (
    <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72">
      <AppHeader />
      <main className="app-frame container max-w-4xl py-6 px-4 space-y-3">
        <Breadcrumb
          items={[
            { label: t`Dòng họ`, to: "/clans" },
            { label: t`Liên hệ / phản hồi` },
          ]}
        />

        <PageHeader
          icon={<IconHelp className="h-7 w-7" />}
          title={t`Liên hệ / phản hồi`}
          description={t`Mọi ý kiến đều giúp app tốt hơn. Không cần ngại — viết ngắn cũng được. Có thể gửi không cần đăng nhập.`}
        />

        {sent && (
          <Alert>
            <AlertDescription>
              <Trans>
                <Trans>
                  <Trans>
                    Cảm ơn bạn. Phản hồi đã ghi nhận. Nếu để lại liên lạc, chúng
                    tôi sẽ trả lời khi có cập nhật.
                  </Trans>
                </Trans>
              </Trans>
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={onSubmit} className="space-y-5">
          {/* Bẫy bot: ẩn khỏi người thật (và trình đọc màn hình); bot điền hết ô thì bị bỏ qua. */}
          <div
            aria-hidden="true"
            className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
          >
            <label>
              Website
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={trap}
                onChange={(e) => setTrap(e.target.value)}
              />
            </label>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-base font-medium">{t`Loại phản hồi`}</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CATEGORIES.map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer ${
                    category === opt.value
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted/40"
                  }`}
                >
                  <CheckControl
                    type="radio"
                    name="contact-category"
                    value={opt.value}
                    checked={category === opt.value}
                    onChange={() => setCategory(opt.value)}
                    className="mt-0.5"
                  />
                  <span className="min-w-0">
                    <span className="block font-medium">{opt.label}</span>
                    <span className="block text-xs text-muted-foreground mt-0.5">
                      {opt.hint}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {isData && (
            <Alert>
              <AlertDescription>
                {t`Ghi rõ tên người, tên dòng họ hoặc link bạn thấy thông tin, và bạn muốn sửa, ẩn hay xoá. Để lại email hoặc số điện thoại để chúng tôi xác minh. Chúng tôi phản hồi trong 2 ngày làm việc; xem, sửa trong 10 ngày, hạn chế hoặc rút đồng ý trong 15 ngày, xoá trong 20 ngày.`}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="contact-message" required>
              {t`Bạn muốn nói gì?`}
            </Label>
            <Textarea
              id="contact-message"
              required
              maxLength={5000 - DATA_PREFIX.length}
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t`Mô tả càng cụ thể càng tốt — bạn đang làm gì, app trả lời thế nào, mong app nên xử thế nào…`}
              className="resize-y"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact-handle" required={isData}>
              {isData ? t`Cách liên lạc lại` : t`Cách liên lạc lại (tuỳ chọn)`}
            </Label>
            <Input
              id="contact-handle"
              required={isData}
              icon={<IconMail />}
              maxLength={200}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={category === "data" ? t`Email / số điện thoại / Zalo` : t`Email / số điện thoại / Zalo — để trống cũng được`}
            />
            <p className="text-xs text-muted-foreground">
              {t`Chỉ ban quản trị xem; không hiện cho người khác.`}
            </p>
          </div>

          <CaptchaNotice />
          <FormActions>
            <Button asChild variant="outline">
              <Link to="/clans">{t`Quay lại`}</Link>
            </Button>
            <Button
              type="submit"
              variant="outline"
              disabled={mutation.isPending || !message.trim()}
            >
              <IconCheck className="h-4 w-4 mr-1.5" />
              {mutation.isPending ? t`Đang gửi…` : t`Gửi phản hồi`}
            </Button>
          </FormActions>
        </form>
      </main>
    </div>
  );
}
