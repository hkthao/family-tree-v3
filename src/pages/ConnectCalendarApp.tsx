import { CheckControl } from "@/components/ui/check-control";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { IconCalendar, IconCheck, IconX } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { appReturnUrl, parseAppLinkRequest } from "@/lib/calendarAppLink";
import { calendarApiUrl, createCalendarAppToken } from "@/lib/queries/calendar-app-tokens";
import { listMyClans } from "@/lib/queries/clans";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

/** `/ket-noi-lich` — màn "Cho phép" khi app Lịch Họ Việt xin xem lịch một dòng họ. */
export default function ConnectCalendarApp() {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const request = useMemo(
    () =>
      parseAppLinkRequest(
        sp,
        import.meta.env.VITE_CALENDAR_APP_ORIGINS ?? "",
        import.meta.env.DEV,
      ),
    [sp],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const clansQ = useQuery({
    queryKey: ["calendar-app-clans", user?.id],
    enabled: !!user && !!request,
    queryFn: async () =>
      (await listMyClans(user!.id, { page: 1, pageSize: 100 })).rows,
  });
  const clans = clansQ.data ?? [];
  const clanId = picked ?? (clans.length === 1 ? clans[0].id : null);
  const clan = clans.find((c) => c.id === clanId);

  async function allow() {
    if (!request || !clan || !user) return;
    setBusy(true);
    setErr(null);
    try {
      const token = await createCalendarAppToken(clan.id, user.id);
      window.location.assign(
        appReturnUrl(request, {
          token,
          api: calendarApiUrl(),
          clan: clan.name,
          clanId: clan.id,
          role: clan.role ?? "viewer",
        }),
      );
    } catch {
      setErr(t`Không cấp được quyền. Thử lại sau.`);
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-background flex items-center justify-center px-3 py-5 sm:px-4 sm:py-10">
      <main className="w-full min-w-0 max-w-md space-y-5 rounded-xl border bg-card p-4 shadow-sm sm:p-6">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary/10 text-primary">
          <IconCalendar className="h-7 w-7" />
        </span>
        {!request ? (
          <div className="space-y-2 text-center">
            <h1 className="text-xl font-semibold">{t`Yêu cầu kết nối không hợp lệ`}</h1>
            <p className="text-muted-foreground">{t`Hãy bắt đầu lại từ app Lịch Họ Việt.`}</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1 text-center">
              <h1 className="text-xl font-semibold">{t`Cho app Lịch Họ Việt xem lịch dòng họ?`}</h1>
              <p className="break-all text-sm text-muted-foreground">
                {t`Quyền xem sẽ được gửi tới:`}{" "}
                <strong className="text-foreground">{request.redirectUri.host}</strong>
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              {t`App chỉ xem được ngày giỗ, sinh nhật và sự kiện; không sửa được gia phả, không biết mật khẩu của bạn. Thu hồi được bất cứ lúc nào: ngắt kết nối trong app, hoặc ở mục "Đăng ký lịch tự cập nhật" của dòng họ.`}
            </p>

            {clansQ.isLoading ? (
              <p className="text-center text-muted-foreground">{t`Đang tải…`}</p>
            ) : clansQ.isError ? (
              <Alert variant="destructive">
                <AlertDescription>{t`Không tải được danh sách dòng họ. Hãy tải lại trang.`}</AlertDescription>
              </Alert>
            ) : clans.length === 0 ? (
              <Alert>
                <AlertDescription>{t`Tài khoản này chưa tham gia dòng họ nào.`}</AlertDescription>
              </Alert>
            ) : (
              <fieldset className="max-h-72 min-w-0 space-y-2 overflow-y-auto">
                <legend className="mb-1 text-sm font-medium">{t`Chọn dòng họ`}</legend>
                {clans.map((c) => (
                  <label
                    key={c.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border p-3",
                      clanId === c.id ? "border-primary bg-primary/5" : "hover:bg-muted/40",
                    )}
                  >
                    <CheckControl
                      type="radio"
                      name="clan"
                      checked={clanId === c.id}
                      onChange={() => setPicked(c.id)}
                    />
                    <span className="min-w-0 truncate font-medium">{c.name}</span>
                  </label>
                ))}
              </fieldset>
            )}

            {err && (
              <Alert variant="destructive">
                <AlertDescription>{err}</AlertDescription>
              </Alert>
            )}

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={busy}
                onClick={() =>
                  window.location.assign(appReturnUrl(request, { error: "access_denied" }))
                }
              >
                <IconX className="mr-1.5 h-4 w-4" />
                {t`Từ chối`}
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={busy || !clan}
                onClick={() => void allow()}
              >
                <IconCheck className="mr-1.5 h-4 w-4" />
                {busy ? t`Đang cấp quyền…` : t`Cho phép`}
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
