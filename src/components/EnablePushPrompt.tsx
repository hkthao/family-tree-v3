import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { IconArrowRight, IconBell, IconX } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/hooks/useAuth";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { queryKeys } from "@/lib/queries/keys";
import { updateMyNotifyViaPush } from "@/lib/queries/push";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
const DISMISS_KEY = "push-prompt-dismissed-v1";

/**
 * Lời mời BẬT THÔNG BÁO — banner gọn trên Trang chủ. Đây là "công tắc" mở khoá
 * mọi nhắc nhở (giỗ theo quan hệ, sinh nhật, sự kiện, mùng 1/rằm) vốn đang im
 * lặng vì chưa ai bật push. Một chạm: xin quyền → đăng ký push → bật cờ DB.
 * Ẩn được (nhớ localStorage); người dùng vẫn bật/tắt lại ở trang Tài khoản.
 */
export function EnablePushPrompt() {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const push = usePushSubscription();
  const toast = useToast();
  const qc = useQueryClient();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  const setPref = useMutation({
    mutationFn: (next: boolean) => updateMyNotifyViaPush(userId, next),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.myProfile(userId) }),
  });

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setDismissed(true);
  }

  async function enable() {
    await push.enable();
    if (push.error) {
      toast.error(t`Không bật được thông báo`, { description: push.error });
      return;
    }
    setPref.mutate(true);
    toast.success(
      t`Đã bật thông báo — bạn sẽ nhận nhắc giỗ, sinh nhật, sự kiện.`,
    );
  }

  if (dismissed) return null;

  // iOS Safari ngoài chế độ cài-vào-màn-hình: không đăng ký push được → hướng dẫn.
  if (push.state === "ios-not-standalone") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
        <IconBell className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">{t`Bật thông báo trên iPhone/iPad`}</p>
          <p className="text-muted-foreground">
            <Trans>
              <Trans>
                <Trans>
                  Bấm nút Chia sẻ trong Safari → "Thêm vào Màn hình chính", rồi
                  mở app từ biểu tượng để bật nhắc giỗ, sinh nhật.
                </Trans>
              </Trans>
            </Trans>
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="shrink-0 text-muted-foreground hover:text-foreground"
          aria-label={t`Ẩn`}
        >
          ✕
        </button>
      </div>
    );
  }

  // Chỉ mời khi có thể đăng ký nhưng CHƯA bật.
  if (push.state !== "default") return null;

  // Cùng dáng với thẻ "Bước tiếp theo": một dòng bấm được + nút × tách cột.
  return (
    <div className="flex items-stretch overflow-hidden rounded-xl border border-primary/25 bg-card shadow-sm [background-image:linear-gradient(hsl(var(--primary)/0.06),hsl(var(--primary)/0.06))]">
      <button
        type="button"
        onClick={enable}
        disabled={setPref.isPending}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 px-3 py-1.5 text-left hover:bg-primary/10"
      >
        <IconBell className="h-5 w-5 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-tight">
            {t`Bật thông báo`}
          </span>
          <span className="block truncate text-xs leading-tight text-muted-foreground">
            {t`Nhắc giỗ, sinh nhật, sự kiện ngay trên máy`}
          </span>
        </span>
        <IconArrowRight className="h-4 w-4 shrink-0 text-primary" />
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t`Ẩn`}
        title={t`Ẩn`}
        className="flex w-11 shrink-0 items-center justify-center border-l border-primary/15 text-muted-foreground hover:bg-primary/10 hover:text-foreground"
      >
        <IconX className="h-4 w-4" />
      </button>
    </div>
  );
}
