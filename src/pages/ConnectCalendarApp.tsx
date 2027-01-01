import { ChoiceRow } from "@/components/form/ChoiceRow";
import { AppLogo } from "@/components/AppLogo";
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

import { t } from "@lingui/core/macro";
import "./connect-approval.css";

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
    <div className="connect-app bg-solid min-h-dvh bg-background px-3 pb-24 sm:px-4">
      <header className="mx-auto flex h-16 max-w-md items-center gap-2 border-b text-primary">
        <AppLogo size={30} className="rounded" /><span className="clan-name font-semibold">Dòng Họ Việt</span>
      </header>
      <main className="mx-auto mt-3 w-full min-w-0 max-w-md space-y-5 rounded-xl border bg-card p-4 shadow-sm sm:mt-6 sm:p-6">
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
                <div>
                  {clans.map((c) => (
                    <ChoiceRow
                      key={c.id}
                      type="radio"
                      name="clan"
                      checked={clanId === c.id}
                      onChange={() => setPicked(c.id)}
                      label={<span className="block truncate">{c.name}</span>}
                    />
                  ))}
                </div>
              </fieldset>
            )}

            {err && (
              <Alert variant="destructive">
                <AlertDescription>{err}</AlertDescription>
              </Alert>
            )}

            <div className="connect-app-actions flex gap-2">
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
      <a href="/chinh-sach-rieng-tu" target="_blank" rel="noreferrer" className="mx-auto mt-3 block max-w-md text-center text-sm text-muted-foreground underline underline-offset-2">{t`Chính sách riêng tư`}</a>
    </div>
  );
}
