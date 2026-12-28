import { OverviewDisclosure } from "@/components/home/OverviewRow";
import { FormActions } from "@/components/ui/form-actions";
import { IconSliders } from "@/components/icons";
import { CheckControl } from "@/components/ui/check-control";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { useReminderNotice } from "@/components/ReminderCard";
import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { SubscribeToggle } from "@/components/SubscribeToggle";
import { useToast } from "@/components/Toast";
import {
  IconBell,
  IconBellOff,
  IconCheck,
  IconTrash,
} from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CardContent, CardFooter } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { listBranches } from "@/lib/queries/branches";
import { queryKeys } from "@/lib/queries/keys";
import {
  DEFAULT_CHANNELS,
  DEFAULT_EVENT_TYPES,
  DEFAULT_LEAD_DAYS,
  deleteSubscription,
  listMySubscriptions,
  setSubscriptionEnabled,
  upsertSubscription,
  type SubChannel,
  type SubEventType,
} from "@/lib/queries/subscriptions";

import { Trans } from "@lingui/react/macro";
import { t, msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const LEAD_OPTIONS = lazyMessages([
  { value: 14, label: msg`14 ngày trước` },
  { value: 7, label: msg`7 ngày trước` },
  { value: 3, label: msg`3 ngày trước` },
  { value: 1, label: msg`1 ngày trước` },
  { value: 0, label: msg`Đúng ngày` },
]);

const TYPE_OPTIONS: { value: SubEventType; label: string }[] = lazyMessages([
  { value: "birthday", label: msg`Sinh nhật` },
  { value: "death_anniversary", label: msg`Ngày giỗ` },
  { value: "tomb_visit", label: msg`Tảo mộ / Chạp họ` },
  { value: "custom", label: msg`Sự kiện tuỳ chỉnh` },
]) as unknown as { value: SubEventType; label: string }[];


interface Props {
  clanId: string;
  variant?: "calendar" | "home";
}

/**
 * Full editor for the user's clan-scope subscription: channels, event
 * types, lead days, on/off toggle, and a delete button.
 */
export function SubscriptionSettings({ clanId, variant = "calendar" }: Props) {
  const isHome = variant === "home";
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const reminder = useReminderNotice(clanId, userId, isHome);
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();

  const { data: subs } = useQuery({
    queryKey: queryKeys.subscriptions(clanId, userId),
    queryFn: () => listMySubscriptions(clanId, userId),
    enabled: !!userId,
  });

  const current = subs?.find((s) => s.scope === "clan" && s.target_id === null);

  const [channels, setChannels] = useState<SubChannel[]>(DEFAULT_CHANNELS);
  const [types, setTypes] = useState<SubEventType[]>(DEFAULT_EVENT_TYPES);
  const [leadDays, setLeadDays] = useState<number[]>(DEFAULT_LEAD_DAYS);

  // Hydrate from server when row loads / changes
  useEffect(() => {
    if (current) {
      setChannels(current.channels as SubChannel[]);
      setTypes(current.event_types as SubEventType[]);
      setLeadDays(current.lead_days);
    } else {
      setChannels(DEFAULT_CHANNELS);
      setTypes(DEFAULT_EVENT_TYPES);
      setLeadDays(DEFAULT_LEAD_DAYS);
    }
  }, [current?.id]);

  const saveM = useMutation({
    mutationFn: () => {
      if (!userId) throw new Error("not signed in");
      return upsertSubscription({
        clan_id: clanId,
        user_id: userId,
        scope: "clan",
        target_id: null,
        channels,
        event_types: types,
        lead_days: leadDays.length > 0 ? [...leadDays].sort((a, b) => b - a) : [0],
        is_enabled: current?.is_enabled ?? true,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: queryKeys.subscriptions(clanId, userId),
      });
      toast.success(t`Đã lưu cài đặt theo dõi`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  const toggleM = useMutation({
    mutationFn: (enabled: boolean) => {
      if (!current) throw new Error("no subscription");
      return setSubscriptionEnabled(current.id, enabled);
    },
    onSuccess: async (_data, enabled) => {
      toast.success(enabled ? t`Đã bật theo dõi` : t`Đã tạm tắt theo dõi`);
      // Chờ tải lại xong mới mở nút Lưu, kẻo lưu đè bằng trạng thái bật / tắt cũ.
      // Ghi trạng thái mới vào bộ đệm trước: tải lại có lỗi thì nút Lưu vẫn không dùng giá trị cũ.
      qc.setQueryData<{ id: string; is_enabled: boolean }[]>(
        queryKeys.subscriptions(clanId, userId),
        (old) => old?.map((s) => (s.id === current?.id ? { ...s, is_enabled: enabled } : s)),
      );
      await qc.invalidateQueries({
        queryKey: queryKeys.subscriptions(clanId, userId),
      });
    },
    onError: (e) =>
      toast.error(t`Không cập nhật được`, {
        description: (e as Error).message,
      }),
  });

  const deleteM = useMutation({
    mutationFn: () => {
      if (!current) throw new Error("no subscription");
      return deleteSubscription(current.id);
    },
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: queryKeys.subscriptions(clanId, userId),
      });
      toast.success(t`Đã huỷ theo dõi`);
    },
    onError: (e) =>
      toast.error(t`Không huỷ được`, { description: (e as Error).message }),
  });

  if (!userId || (isHome && subs === undefined)) return null;

  const hasValid =
    types.length > 0 && channels.length > 0 && leadDays.length > 0;

  const manageActions = current && (
    <>
      <Button
        size="sm"
        type="button"
        variant={isHome ? "link" : "outline"}
        className={isHome ? `${CARD_TEXT_ACTION} font-normal` : undefined}
        disabled={toggleM.isPending || saveM.isPending}
        onClick={() => toggleM.mutate(!current.is_enabled)}
      >
        {current.is_enabled ? (
          <>
            {!isHome && <IconBellOff className="h-4 w-4 mr-1.5" />}
            {t`Tạm tắt`}
          </>
        ) : (
          <>
            {!isHome && <IconBell className="h-4 w-4 mr-1.5" />}
            {t`Bật lại`}
          </>
        )}
      </Button>
      <Button
        size="sm"
        type="button"
        variant={isHome ? "link" : "destructive-outline"}
        className={isHome ? `${CARD_TEXT_ACTION} font-normal` : undefined}
        disabled={deleteM.isPending}
        onClick={async () => {
          const ok = await confirm({
            title: t`Bạn có chắc muốn huỷ theo dõi sự kiện dòng họ này?`,
            description: t`Bạn sẽ không nhận email nhắc nữa.`,
            confirmLabel: t`Huỷ theo dõi`,
            destructive: true,
          });
          if (ok) deleteM.mutate();
        }}
      >
        {!isHome && <IconTrash className="h-4 w-4 mr-1" />}
        {t`Huỷ theo dõi`}
      </Button>
    </>
  );

  const fields = (
    <CardContent className={isHome ? "space-y-4 p-0 sm:p-0" : "space-y-4"}>
      {isHome && (
        <p className="text-sm text-muted-foreground">
          {t`Chọn dịp bạn muốn được nhắc, nhắc trước mấy ngày và nhận bằng cách nào.`}
        </p>
      )}
      {current && (
        <div className="flex items-center gap-3 flex-wrap">
          <span
            className={`text-sm font-medium ${
              current.is_enabled ? "text-primary" : "text-muted-foreground"
            }`}
          >
            {current.is_enabled
              ? t`Đang theo dõi sự kiện dòng họ`
              : t`Đã tạm tắt theo dõi`}
          </span>
          {!isHome && manageActions}
        </div>
      )}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t`Loại sự kiện`}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {TYPE_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2 cursor-pointer text-sm"
            >
              <CheckControl
                type="checkbox"
                checked={types.includes(opt.value)}
                onChange={(e) =>
                  setTypes((prev) =>
                    e.target.checked
                      ? [...prev, opt.value]
                      : prev.filter((t) => t !== opt.value),
                  )
                }
              />
              {opt.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t`Báo trước`}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {LEAD_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2 cursor-pointer text-sm"
            >
              <CheckControl
                type="checkbox"
                checked={leadDays.includes(opt.value)}
                onChange={(e) =>
                  setLeadDays((prev) =>
                    e.target.checked
                      ? [...prev, opt.value]
                      : prev.filter((d) => d !== opt.value),
                  )
                }
              />
              {opt.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t`Kênh nhận`}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <label className="flex items-center gap-2 cursor-pointer text-sm">
            <CheckControl
              type="checkbox"
              checked={channels.includes("email")}
              onChange={(e) =>
                setChannels((prev) =>
                  e.target.checked
                    ? Array.from(new Set([...prev, "email" as SubChannel]))
                    : prev.filter((c) => c !== "email"),
                )
              }
            />
            Email
          </label>
          <label
            className="flex items-center gap-2 cursor-not-allowed text-sm text-muted-foreground"
            title={t`SMS sẽ thêm sau`}
          >
            <CheckControl
              type="checkbox"
              disabled
              checked={false}
            />
            {t`SMS (sắp có)`}
          </label>
        </div>
      </fieldset>

      {saveM.error && (
        <Alert variant="destructive">
          <AlertDescription>
            {(saveM.error as Error).message}
          </AlertDescription>
        </Alert>
      )}
    </CardContent>
  );

  const saveAction = (
    <Button
      type="button"
      variant={isHome ? "link" : "default"}
      size={isHome ? undefined : "sm"}
      className={isHome ? `${CARD_TEXT_ACTION} -mr-2 font-normal` : "min-h-11 whitespace-nowrap"}
      disabled={!hasValid || saveM.isPending || toggleM.isPending}
      onClick={() => saveM.mutate()}
    >
      {!isHome && <IconCheck className="h-4 w-4 mr-1.5" />}
      {current
        ? saveM.isPending
          ? t`Đang lưu…`
          : t`Lưu thay đổi`
        : saveM.isPending
          ? t`Đang bật…`
          : t`Bật theo dõi`}
    </Button>
  );

  if (isHome) {
    return (
      <SectionCard
        id={`home:follow:${clanId}:${userId}`}
        icon={<IconBell />}
        title={t`Theo dõi sự kiện`}
        description={t`Chọn dịp muốn được nhắc, nhắc trước mấy ngày và nhận bằng cách nào.`}
        defaultOpen={!current}
        bodyClassName="pb-1"
      >
        {reminder && (
          <div className="overview-reminder space-y-2 px-3.5 pb-3">
            <p className="sr-only">{t`Nhắc ngày giỗ trên máy này`}</p>
            {reminder.body}
            <FormActions className="pt-0">
              {reminder.later}
              {reminder.actions}
            </FormActions>
          </div>
        )}
        <OverviewDisclosure icon={<IconSliders />} label={t`Cài đặt nhắc`}>
          <div className="px-3.5 pb-3">
            {fields}
            <footer>
              <FormActions>
                {manageActions}
                {saveAction}
              </FormActions>
            </footer>
          </div>
        </OverviewDisclosure>
      </SectionCard>
    );
  }

  return (
    <>
      {/* Lề trái phải 16px như mọi thẻ ở tab Lịch, để nút ở chân thẳng cột. */}
      <div className="[&>*]:!px-4">{fields}</div>
      <CardFooter className="justify-end border-t !px-4 !py-3">{saveAction}</CardFooter>
      <BranchSubsSection clanId={clanId} />
    </>
  );
}

function BranchSubsSection({ clanId }: { clanId: string }) {
  const { user } = useAuth();
  const userId = user?.id ?? "";

  const { data: branches } = useQuery({
    queryKey: queryKeys.branches(clanId, userId),
    queryFn: () => listBranches(clanId),
    enabled: !!userId,
  });

  if (!branches || branches.length === 0) return null;

  return (
    <CardContent className="border-t">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t`Theo dõi riêng theo chi`}</legend>
        <p className="text-xs text-muted-foreground">
          <Trans>
            <Trans>
              <Trans>
                Bật để chỉ nhận thông báo sự kiện của một chi cụ thể. Dùng kèm
                hoặc thay cho cài đặt toàn dòng họ ở trên.
              </Trans>
            </Trans>
          </Trans>
        </p>
        <ul className="divide-y rounded-md border">
          {branches.map((b) => (
            <li
              key={b.id}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <span className="truncate text-sm">{b.name}</span>
              <SubscribeToggle
                clanId={clanId}
                scope="branch"
                targetId={b.id}
                labelOff={t`Theo dõi chi`}
                labelOn={t`Đang theo dõi`}
              />
            </li>
          ))}
        </ul>
      </fieldset>
    </CardContent>
  );
}
