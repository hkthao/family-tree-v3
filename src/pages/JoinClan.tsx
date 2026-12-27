import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { friendlyError } from "@/components/ErrorState";
import { AuthLayout } from "@/components/AuthLayout";
import {
  IconAlertTriangle,
  IconHome,
  IconLogIn,
  IconUserPlus,
  IconUsers,
} from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { peekClanInvite, redeemClanInvite } from "@/lib/queries/clan-invites";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const ROLE_LABEL: Record<string, string> = lazyMessages({
  viewer: msg`Xem & góp ý`,
  editor: msg`Biên tập`,
}) as Record<string, string>;

/**
 * `/join/:token` — trang tham gia dòng họ bằng link mời. Người chưa đăng
 * nhập được mời đăng nhập/đăng ký (mang theo ?next để quay lại tự tham
 * gia). Đã đăng nhập → bấm Tham gia → redeem_clan_invite → vào dòng họ.
 */
export default function JoinClan() {
  const { token } = useParams<{ token: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [err, setErr] = useState<string | null>(null);

  const peekQ = useQuery({
    queryKey: ["invite-peek", token],
    queryFn: () => peekClanInvite(token!),
    enabled: !!token,
  });

  const joinM = useMutation({
    mutationFn: () => redeemClanInvite(token!),
    onSuccess: async (clanId) => {
      await queryClient.invalidateQueries({ queryKey: ["clans"] });
      navigate(`/clans/${clanId}?welcome=1`);
    },
    onError: (e) => setErr((e as Error).message),
  });

  const next = `/join/${token}`;
  const peek = peekQ.data;

  const invalid = !peekQ.isError && !peekQ.isLoading && (!peek || !peek.valid);
  const Icon = invalid || peekQ.isError ? IconAlertTriangle : IconUsers;

  return (
    <AuthLayout centerContent>
      <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl bg-card px-5 pb-[22px] pt-7 text-center">
        <span
          aria-hidden="true"
          className={`grid size-[60px] place-items-center rounded-full ${
            invalid || peekQ.isError ? "bg-[rgba(214,140,20,.2)] text-[#8A5200] dark:text-[#F0C060]" : "bg-soft text-primary"
          }`}
        >
          <Icon className="size-[30px]" />
        </span>

        {peekQ.isLoading && (
          <p className="text-muted-foreground">{t`Đang kiểm tra link mời…`}</p>
        )}

        {peekQ.isError && (
          <>
            <h1 className="font-serif text-2xl font-bold">{t`Không kiểm tra được link mời`}</h1>
            <p role="alert" className="text-muted-foreground">{friendlyError(peekQ.error)}</p>
            <Button className="h-12 w-full" disabled={peekQ.isFetching} onClick={() => void peekQ.refetch()}>
              {t`Thử lại`}
            </Button>
          </>
        )}

        {invalid && (
          <>
            <h1 className="font-serif text-2xl font-bold">{t`Link mời không hợp lệ`}</h1>
            <p className="text-muted-foreground">
              <Trans>
                Link có thể đã hết hạn hoặc bị thu hồi. Hãy xin người trong
                họ gửi lại link mới.
              </Trans>
            </p>
            <Button asChild variant="outline" className="h-12 w-full">
              <Link to="/">
                <IconHome className="h-4 w-4 mr-1.5" />
                {t`Về trang chủ`}
              </Link>
            </Button>
          </>
        )}

        {!peekQ.isError && peek?.valid && (
          <>
            <div className="space-y-1">
              <p className="text-muted-foreground">{t`Lời mời tham gia`}</p>
              <h1 className="clan-name font-serif text-2xl font-bold">
                {peek.clan_name}
              </h1>
              <p className="text-muted-foreground">
                {t`Quyền: ${ROLE_LABEL[peek.role ?? "viewer"] ?? t`Thành viên`}`}
              </p>
            </div>

            {err && (
              <Alert variant="destructive">
                <AlertDescription>{err}</AlertDescription>
              </Alert>
            )}

            {user ? (
              <Button
                className="h-12 w-full"
                disabled={joinM.isPending}
                onClick={() => {
                  setErr(null);
                  joinM.mutate();
                }}
              >
                <IconUserPlus className="h-4 w-4 mr-1.5" />
                {joinM.isPending ? t`Đang tham gia…` : t`Tham gia dòng họ`}
              </Button>
            ) : (
              <div className="flex w-full flex-col gap-2.5">
                <p className="text-muted-foreground">
                  {t`Đăng nhập hoặc tạo tài khoản để tham gia.`}
                </p>
                <Button asChild className="h-12 w-full">
                  <Link to={`/signup?next=${encodeURIComponent(next)}`}>
                    <IconUserPlus className="h-4 w-4 mr-1.5" />
                    {t`Tạo tài khoản`}
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-12 w-full">
                  <Link to={`/login?next=${encodeURIComponent(next)}`}>
                    <IconLogIn className="h-4 w-4 mr-1.5" />
                    {t`Tôi đã có tài khoản`}
                  </Link>
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </AuthLayout>
  );
}
