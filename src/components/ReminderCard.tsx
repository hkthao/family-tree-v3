import { t } from "@lingui/core/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { IconBell } from "@/components/icons";
import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { useToast } from "@/components/Toast";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { track } from "@/lib/analytics";
import { queryKeys } from "@/lib/queries/keys";
import { listClanMembers } from "@/lib/queries/members";
import { getMyProfile } from "@/lib/queries/profile";
import { updateMyNotifyViaPush } from "@/lib/queries/push";

// Cùng kiểu liên kết chữ ở chân các thẻ khác trên Tổng quan.
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

function readSnooze(key: string) {
  try {
    return Number(localStorage.getItem(key));
  } catch {
    return 0;
  }
}

export type ReminderNotice = { body: ReactNode; later: ReactNode; actions: ReactNode };

/**
 * Trạng thái nhắc bật thông báo trên máy này. Trả về nội dung + các liên kết hành động
 * để thẻ chủ (Nhắc ngày giỗ riêng, hoặc Theo dõi sự kiện) tự đặt vào thân và chân thẻ.
 */
export function useReminderNotice(
  clanId: string,
  userId: string | undefined,
  enabled = true,
): ReminderNotice | null {
  const push = usePushSubscription();
  const toast = useToast();
  const qc = useQueryClient();
  const uid = userId ?? "";
  const active = enabled && !!userId;
  const profileKey = queryKeys.myProfile(uid);
  const { data: profile } = useQuery({
    queryKey: profileKey,
    queryFn: () => getMyProfile(uid),
    enabled: active,
  });
  const { data: members } = useQuery({
    queryKey: queryKeys.clanMembers(clanId, uid),
    queryFn: () => listClanMembers(clanId),
    enabled: active,
  });
  const mine = members?.find((member) => member.user_id === uid);
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});

  const enable = useMutation({
    mutationFn: async () => {
      const result = await push.enable();
      if (!result.ok) throw new Error(result.error);
      await updateMyNotifyViaPush(uid, true);
    },
    onSuccess: () => {
      qc.setQueryData<typeof profile>(profileKey, (current) =>
        current ? { ...current, notify_via_push: true } : current,
      );
      void qc.invalidateQueries({ queryKey: profileKey });
      track("reminder_card_enabled", { state: "enable" });
      toast.success(t`Đã bật nhắc trên máy này`);
    },
    onError: (error: Error) =>
      toast.error(t`Không bật được thông báo`, { description: error.message }),
  });

  let step: "ios-not-standalone" | "denied" | "unsupported" | "enable" | "identify" | null = null;
  if (active && profile && mine && push.state !== "loading") {
    if (push.state === "subscribed") {
      if (!profile.notify_via_push || enable.isPending) step = "enable";
      else if (!mine.self_person_id) step = "identify";
    } else {
      step = push.state === "default" ? "enable" : push.state;
    }
  }

  const snoozeKey = step
    ? `reminder-card:${uid}:${step}${step === "identify" ? `:${clanId}` : ""}`
    : "";
  const until = snoozeKey ? Math.max(snoozed[snoozeKey] ?? 0, readSnooze(snoozeKey)) : 0;
  const visibleStep = until > Date.now() ? null : step;
  const lastView = useRef<typeof step>(null);

  useEffect(() => {
    if (visibleStep && lastView.current !== visibleStep) {
      track("reminder_card_view", { state: visibleStep });
    }
    lastView.current = visibleStep;
  }, [visibleStep]);

  if (!visibleStep) return null;

  function dismiss() {
    const expiresAt = Date.now() + SNOOZE_MS;
    try {
      localStorage.setItem(snoozeKey, String(expiresAt));
    } catch {
      /* Vẫn ẩn trong lần mở trang này. */
    }
    setSnoozed((current) => ({ ...current, [snoozeKey]: expiresAt }));
    track("reminder_card_later", { state: visibleStep });
  }

  // Người dùng phần nhiều lớn tuổi: mỗi câu nói rõ được gì và bấm vào đâu, không dùng từ kỹ thuật.
  const copy = {
    "ios-not-standalone": [
      t`1. Bấm nút Chia sẻ của Safari (hình ô vuông có mũi tên đi lên).`,
      t`2. Chọn “Thêm vào Màn hình chính”.`,
      t`3. Mở Dòng Họ Việt bằng biểu tượng vừa thêm, rồi bật nhắc.`,
    ],
    denied: [
      t`Máy này đang chặn thông báo nên chưa nhắc được.`,
      t`iPhone: vào Cài đặt → Thông báo → Dòng Họ Việt, rồi bật “Cho phép thông báo”.`,
      t`Máy khác: bấm biểu tượng bên cạnh địa chỉ trang web, chọn Thông báo → Cho phép.`,
    ],
    unsupported: [t`Trình duyệt này không gửi được lời nhắc. Bạn mở Lịch để xem ngày giỗ sắp tới.`],
    enable: [
      t`Máy sẽ báo ngày giỗ ông bà, tổ tiên: trước 3 ngày và đúng ngày giỗ.`,
      t`Bấm “Bật nhắc trên máy này”. Khi máy hỏi, chọn “Cho phép”.`,
    ],
    identify: [
      t`Còn một bước nữa: hãy chọn tên của bạn trong cây gia phả.`,
      t`Có vậy máy mới biết ông bà, tổ tiên của bạn là ai để nhắc ngày giỗ.`,
    ],
  };

  const trackClick = (action: string) =>
    track("reminder_card_click", { state: visibleStep, action });

  const actions = (
    <>
          {visibleStep === "enable" && (
            <button
              type="button"
              className={`${CARD_TEXT_ACTION} disabled:opacity-50`}
              data-reminder-enable
              disabled={enable.isPending}
              onClick={() => {
                trackClick("enable");
                enable.mutate();
              }}
            >
              {t`Bật nhắc trên máy này`}
            </button>
          )}
          {visibleStep === "unsupported" && (
            <Link to={`/clans/${clanId}/events`} className={CARD_TEXT_ACTION} onClick={() => trackClick("events")}>
              {t`Mở lịch sự kiện`}
            </Link>
          )}
          {visibleStep === "identify" && (
            <Link to={`/clans/${clanId}/tree?view=lineage`} className={CARD_TEXT_ACTION} onClick={() => trackClick("identify")}>
              {t`Chọn tên của tôi`}
            </Link>
          )}
    </>
  );
  const body = (
    <div className="space-y-1.5 text-base">
      {visibleStep === "ios-not-standalone" && (
        <p className="font-medium">{t`iPhone cần thêm app ra màn hình chính thì mới nhắc được:`}</p>
      )}
      {copy[visibleStep].map((line) => <p key={line}>{line}</p>)}
    </div>
  );
  const later = (
    <button type="button" className={`${CARD_TEXT_ACTION} -ml-2 mr-auto disabled:opacity-50`} onClick={dismiss} disabled={enable.isPending}>
      {t`Để sau`}
    </button>
  );
  return { body, later, actions };
}

export function ReminderCard({ clanId, userId }: { clanId: string; userId: string }) {
  const notice = useReminderNotice(clanId, userId);
  if (!notice) return null;
  return (
    <SectionCard
      id="reminder"
      icon={<IconBell />}
      title={t`Nhắc ngày giỗ`}
      description={t`Xem cách để máy này nhắc ngày giỗ ông bà, tổ tiên.`}
      footer={
        <>
          {notice.later}
          {notice.actions}
        </>
      }
    >
      {notice.body}
    </SectionCard>
  );
}
