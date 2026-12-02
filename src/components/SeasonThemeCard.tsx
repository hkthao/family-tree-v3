import { useMutation, useQueryClient } from "@tanstack/react-query";

import { friendlyError } from "@/components/ErrorState";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { updateClan } from "@/lib/queries/clan-update";
import { queryKeys } from "@/lib/queries/keys";
import { setSeasonMode } from "@/lib/season";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

/**
 * Quản trị dòng họ bật/tắt "Giao diện theo dịp" (hiện có: Tết) cho cả app và trang chia sẻ của họ.
 * Tắt (clans.season_theme = "off") thì mọi nơi dùng giao diện mặc định ban đầu; lịch dịp lễ vẫn dùng bình thường.
 * Theo artboard "Quản trị: giao diện theo dịp" (Admin / AdminTat).
 */
export function SeasonThemeCard({
  clanId,
  userId,
  value,
}: {
  clanId: string;
  userId: string;
  value: "auto" | "off";
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const on = value !== "off";
  const m = useMutation({
    mutationFn: (next: "auto" | "off") =>
      updateClan(clanId, { season_theme: next }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.clan(clanId, userId),
      }),
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: friendlyError(e) }),
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex flex-wrap items-center gap-2">
              {t`Giao diện theo dịp của dòng họ`}
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase",
                  on
                    ? "bg-primary/15 text-primary"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {on ? t`Đang bật` : t`Đang tắt`}
              </span>
            </CardTitle>
            <CardDescription className="mt-1.5 max-w-2xl">
              {on
                ? t`Giao diện app và trang chia sẻ đổi theo từng dịp (hiện có: Tết, tự bật từ 20 tháng Chạp đến mùng 10 tháng Giêng). Tắt đi để cả họ dùng giao diện mặc định ban đầu. Mỗi người còn tự chọn riêng cho thiết bị của mình ở Tài khoản.`
                : t`Đang dùng giao diện mặc định ban đầu ở app và trang chia sẻ, kể cả trong dịp Tết. Lịch dịp lễ vẫn dùng bình thường. Bật lại để giao diện đổi theo từng dịp.`}
            </CardDescription>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label={t`Giao diện theo dịp`}
            disabled={m.isPending}
            onClick={() => m.mutate(on ? "off" : "auto")}
            className={cn(
              "relative h-[30px] w-[52px] shrink-0 rounded-full transition-colors disabled:opacity-60",
              on ? "bg-primary" : "bg-muted",
            )}
          >
            <span
              className={cn(
                "absolute top-[2px] h-[26px] w-[26px] rounded-full bg-white shadow transition-all",
                on ? "left-[24px]" : "left-[2px] bg-muted-foreground",
              )}
            />
          </button>
        </div>
      </CardHeader>
      <CardContent>
        <div
          className={cn(
            "flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3",
            !on && "opacity-40",
          )}
        >
          <div className="flex shrink-0 pl-1.5" aria-hidden="true">
            {["#A31F26", "#C8962E", "#E7C873"].map((c) => (
              <span
                key={c}
                className="-ml-1.5 h-[22px] w-[22px] rounded-full border-2 border-card"
                style={{ background: c }}
              />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">{t`Tết Nguyên Đán`}</div>
            <div className="mt-1 text-sm text-muted-foreground">
              {t`Từ 20/12 đến 10/01 (âm lịch), tự tính theo lịch âm mỗi năm.`}
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full px-3 text-sm sm:w-auto"
            onClick={() => {
              if (!on) {
                toast.info(t`Giao diện theo dịp của dòng họ đang tắt`, {
                  description: t`Bật công tắc ở trên rồi bấm Xem thử.`,
                });
                return;
              }
              setSeasonMode("tet");
              toast.success(t`Đang xem thử giao diện Tết trên thiết bị này`, {
                description: t`Đổi lại ở Tài khoản › Giao diện Tết.`,
              });
            }}
          >
            {t`Xem thử trên thiết bị này`}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
