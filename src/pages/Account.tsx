import { CheckControl } from "@/components/ui/check-control";
import { t } from "@lingui/core/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";

import { AppHeader } from "@/components/AppHeader";
import { QrSignInButton } from "@/components/QrSignInButton";
import { LanguageSelect } from "@/components/LanguageSwitcher";
import { SeasonToggle } from "@/components/SeasonToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useToast } from "@/components/Toast";
import {
  IconBell,
  IconCheck,
  IconLock,
  IconLogOut,
  IconMail,
  IconShield,
  IconTrash,
  IconUser,
  IconX,
} from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { FoldCard } from "@/components/FoldCard";
import { SidePanel } from "@/components/SidePanel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { clearAllCache } from "@/lib/queryClient";
import { signOutAndClearCache } from "@/lib/auth-actions";
import { queryKeys } from "@/lib/queries/keys";
import {
  countMyBlockingClans,
  deleteMyAccount,
  getMyProfile,
  updateMyDisplayName,
  updateMyMonthlyLunarPref,
  updateMyWeeklyDigestPref,
} from "@/lib/queries/profile";
import { sendTestPush, updateMyNotifyViaPush } from "@/lib/queries/push";
import {
  listMyFollowedClans,
  unfollowClan,
  type SubScope,
} from "@/lib/queries/subscriptions";
import { supabase } from "@/lib/supabase";
import "./account.css";

import { Trans } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
export default function Account() {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // Menu tài khoản ở menu trái mở thẳng một mục (vd. #mat-khau): router không tự cuộn tới.
  const { hash, key: visit } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash, visit]); // chọn lại đúng mục đó cũng cuộn về

  const { data: profile } = useQuery({
    queryKey: queryKeys.myProfile(userId),
    queryFn: () => getMyProfile(userId),
    enabled: !!userId,
  });
  const [panel, setPanel] = useState<"name" | "email" | "password" | "delete" | null>(null);

  return (
    <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72">
      <AppHeader />
      <main data-account-page className="app-frame container max-w-4xl px-4 py-4 pb-28 space-y-4 lg:py-6">
        <PageHeader
          icon={<IconUser className="h-7 w-7" />}
          title={t`Tài khoản`}
          description={t`Email, mật khẩu, theme, QR đăng nhập sang máy khác.`}
        />

        {profile?.is_platform_admin && (
          <Card className="border-accent/40">
            <CardHeader>
              <CardTitle className="text-accent">{t`Quản trị nền tảng`}</CardTitle>
              <CardDescription>
                <Trans>
                  <Trans>
                    <Trans>
                      Bạn có quyền platform admin: chỉnh giới hạn user/clan,
                      khoá tài khoản, gán quyền.
                    </Trans>
                  </Trans>
                </Trans>
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link to="/admin">
                  <IconShield className="h-4 w-4 mr-1.5" />
                  {t`Mở trang quản trị`}
                </Link>
              </Button>
            </CardFooter>
          </Card>
        )}

        <FoldCard title={t`Hồ sơ`} bodyClassName="account-fold-body p-2">
          <div className="account-menu-list">
            <AccountMenuRow icon={<IconUser />} title={t`Tên hiển thị`} detail={profile?.display_name || t`Chưa đặt tên`} onClick={() => setPanel("name")} />
            <AccountMenuRow icon={<IconMail />} title={t`Email`} detail={user?.email ?? "—"} onClick={() => setPanel("email")} />
            <AccountMenuRow icon={<IconLock />} title={t`Mật khẩu`} detail={t`Ít nhất 8 ký tự`} onClick={() => setPanel("password")} />
          </div>
        </FoldCard>

        <FoldCard title={t`Thông báo`} bodyClassName="account-fold-body p-3 space-y-3">
          <WeeklyDigestCard
            userId={userId}
            enabled={profile?.notify_weekly_digest ?? true}
            queryClient={queryClient}
          />
          <MonthlyLunarCard
            userId={userId}
            enabled={profile?.notify_monthly_lunar ?? false}
            queryClient={queryClient}
          />
          <PushNotifyCard
            userId={userId}
            enabled={profile?.notify_via_push ?? false}
            queryClient={queryClient}
          />
        </FoldCard>

        <FoldCard title={t`Dòng họ đang theo dõi`} bodyClassName="account-fold-body p-3">
          <FollowedClansCard userId={userId} />
        </FoldCard>

        <FoldCard title={t`Tuỳ chọn`} bodyClassName="account-fold-body p-3 space-y-3">
          <Card>
            <CardHeader>
              <CardTitle>{t`Ngôn ngữ`}</CardTitle>
              <CardDescription>
                {t`Ngôn ngữ của giao diện. Phần chưa có bản dịch sẽ hiện bằng tiếng Việt.`}
              </CardDescription>
            </CardHeader>
            <CardContent><LanguageSelect /></CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t`Giao diện`}</CardTitle>
              <CardDescription>{t`Chế độ màu cho riêng tài khoản này trên thiết bị hiện tại.`}</CardDescription>
            </CardHeader>
            <CardContent>
              <ThemeToggle />
              <div className="mt-5 border-t pt-5"><SeasonToggle /></div>
            </CardContent>
          </Card>
        </FoldCard>

        <FoldCard title={t`Đăng nhập trên điện thoại`} bodyClassName="account-fold-body p-2">
          <div className="account-menu-list">
            <AccountMenuRow icon={<IconShield />} title={t`Mã QR đăng nhập`} detail={t`Đăng nhập sang máy khác`} action={<QrSignInButton />} />
          </div>
        </FoldCard>

        <FoldCard title={t`Bảo mật tài khoản`} bodyClassName="account-fold-body p-2">
        <div className="account-menu-list">
          <AccountMenuRow icon={<IconLogOut />} title={t`Đăng xuất`} detail={t`Xoá cache cục bộ trên máy này`} onClick={signOutAndClearCache} />
          <AccountMenuRow icon={<IconTrash />} title={t`Xoá tài khoản`} detail={t`Không thể hoàn tác`} destructive onClick={() => setPanel("delete")} />
        </div>
        </FoldCard>
      </main>
      <SidePanel className="account-side-panel" open={panel !== null} title={panel === "name" ? t`Tên hiển thị` : panel === "email" ? t`Đổi email` : panel === "password" ? t`Đổi mật khẩu` : t`Xoá tài khoản`} subtitle={panel === "name" ? t`Hiện trong dòng họ và sự kiện` : panel === "password" ? t`Ít nhất 8 ký tự` : panel === "delete" ? t`Không thể hoàn tác` : undefined} onClose={() => setPanel(null)} size="sm" layout="compact">
        {panel === "name" && <DisplayNameCard userId={userId} current={profile?.display_name ?? null} queryClient={queryClient} onCancel={() => setPanel(null)} />}
        {panel === "email" && <EmailCard currentEmail={user?.email ?? null} onCancel={() => setPanel(null)} />}
        {panel === "password" && <PasswordCard onCancel={() => setPanel(null)} />}
        {panel === "delete" && <DeleteAccountCard userId={userId} onDeleted={async () => { await clearAllCache(); navigate("/login", { replace: true }); }} />}
      </SidePanel>
    </div>
  );
}

function AccountMenuRow({ icon, title, detail, onClick, action, destructive = false }: { icon: ReactNode; title: string; detail: string; onClick?: () => void; action?: ReactNode; destructive?: boolean }) {
  const contents = <><span className="account-menu-icon" aria-hidden="true">{icon}</span><span className="account-menu-copy"><span className={destructive ? "text-destructive" : ""}>{title}</span><small>{detail}</small></span>{action ?? <span className="account-menu-chevron" aria-hidden="true">›</span>}</>;
  return onClick ? <button type="button" className="account-menu-row" onClick={onClick}>{contents}</button> : <div className="account-menu-row account-menu-action">{contents}</div>;
}

// ---------------------------------------------------------------------------

const SCOPE_LABEL: Record<SubScope, string> = lazyMessages({
  clan: msg`cả dòng họ`,
  branch: "theo chi",
  person: msg`theo người`,
}) as Record<SubScope, string>;

/**
 * "Dòng họ đang theo dõi" — liệt kê các dòng họ user đăng ký nhận nhắc
 * sự kiện (sinh nhật / ngày giỗ / sự kiện), cho phép huỷ theo dõi từng họ.
 */
function FollowedClansCard({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: clans, isLoading } = useQuery({
    queryKey: ["followed-clans", userId],
    queryFn: () => listMyFollowedClans(userId),
    enabled: !!userId,
  });

  const unfollowM = useMutation({
    mutationFn: (clanId: string) => unfollowClan(clanId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["followed-clans", userId] });
      toast.success(t`Đã huỷ theo dõi dòng họ này`);
    },
    onError: (e) =>
      toast.error(t`Không huỷ được`, { description: (e as Error).message }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Dòng họ đang theo dõi`}</CardTitle>
        <CardDescription>
          <Trans>
            <Trans>
              <Trans>
                Bạn nhận email/thông báo nhắc sinh nhật, ngày giỗ và sự kiện của
                các dòng họ dưới đây. Huỷ theo dõi để ngừng nhận.
              </Trans>
            </Trans>
          </Trans>
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t`Đang tải…`}</p>
        ) : !clans || clans.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            <Trans>
              <Trans>
                <Trans>
                  Bạn chưa theo dõi dòng họ nào. Vào trang Sự kiện của một dòng
                  họ và bật “Theo dõi sự kiện”.
                </Trans>
              </Trans>
            </Trans>
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {clans.map((c) => (
              <li
                key={c.clan_id}
                className="flex items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0">
                  <Link
                    to={`/clans/${c.clan_id}`}
                    className="font-medium hover:underline truncate block"
                  >
                    {c.clan_name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    Theo dõi: {c.scopes.map((s) => SCOPE_LABEL[s]).join(", ")}
                    {!c.any_enabled ? t` · đang tắt` : ""}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={unfollowM.isPending}
                  onClick={() => unfollowM.mutate(c.clan_id)}
                  className="shrink-0 text-destructive hover:text-destructive"
                >
                  <IconX className="h-4 w-4 mr-1" />
                  {t`Huỷ theo dõi`}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

interface DisplayNameProps {
  userId: string;
  current: string | null;
  queryClient: ReturnType<typeof useQueryClient>;
  onCancel: () => void;
}

function DisplayNameCard({ userId, current, queryClient, onCancel }: DisplayNameProps) {
  const [name, setName] = useState(current ?? "");

  useEffect(() => {
    setName(current ?? "");
  }, [current]);

  const toast = useToast();
  const m = useMutation({
    mutationFn: () => updateMyDisplayName(userId, name.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.myProfile(userId),
      });
      toast.success(t`Đã đổi tên hiển thị`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  const changed = name.trim() !== (current ?? "").trim();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Tên hiển thị`}</CardTitle>
        <CardDescription>
          {t`Tên hiển thị trong dòng họ và các sự kiện. Không phải email.`}
        </CardDescription>
      </CardHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (changed && name.trim()) m.mutate();
        }}
      >
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="display-name">{t`Tên hiển thị`}</Label>
            <Input
              icon={<IconUser />}
              id="display-name"
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {m.error && (
            <Alert variant="destructive">
              <AlertDescription>{(m.error as Error).message}</AlertDescription>
            </Alert>
          )}
          {m.isSuccess && !changed && (
            <Alert variant="success">
              <AlertDescription>{t`Đã lưu.`}</AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="justify-end border-t pt-4">
          <Button type="button" variant="outline" onClick={onCancel}>{t`Huỷ`}</Button>
          <Button
            type="submit"
            variant="outline"
            disabled={!changed || !name.trim() || m.isPending}
            className="w-full sm:w-auto"
          >
            {m.isPending ? (
              t`Đang lưu…`
            ) : (
              <>
                <IconCheck className="h-4 w-4 mr-1.5" />
                {t`Lưu`}
              </>
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

// ---------------------------------------------------------------------------

function EmailCard({ currentEmail, onCancel }: { currentEmail: string | null; onCancel: () => void }) {
  const toast = useToast();
  const [newEmail, setNewEmail] = useState("");

  const m = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({
        email: newEmail.trim(),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setNewEmail("");
      toast.success(t`Đã gửi email xác nhận`, {
        description: t`Bấm link trong email để hoàn tất.`,
      });
    },
    onError: (e) =>
      toast.error(t`Không đổi được email`, {
        description: (e as Error).message,
      }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email</CardTitle>
        <CardDescription>
          {t`Email hiện tại:`}{" "}
          <span className="font-medium">{currentEmail ?? "—"}</span>. Đổi email
          sẽ gửi liên kết xác nhận đến địa chỉ mới (kiểm tra Mailpit ở local).
        </CardDescription>
      </CardHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (newEmail.trim()) m.mutate();
        }}
      >
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-email">{t`Email mới`}</Label>
            <Input
              icon={<IconMail />}
              id="new-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="ten@vidu.com"
            />
          </div>
          {m.error && (
            <Alert variant="destructive">
              <AlertDescription>{(m.error as Error).message}</AlertDescription>
            </Alert>
          )}
          {m.isSuccess && (
            <Alert>
              <AlertDescription>
                <Trans>
                  <Trans>
                    <Trans>
                      Đã gửi email xác nhận. Mở liên kết trong email để hoàn tất
                      đổi địa chỉ.
                    </Trans>
                  </Trans>
                </Trans>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="justify-end border-t pt-4">
          <Button type="button" variant="outline" onClick={onCancel}>{t`Huỷ`}</Button>
          <Button
            type="submit"
            variant="outline"
            disabled={!newEmail.trim() || m.isPending}
            className="w-full sm:w-auto"
          >
            {m.isPending ? (
              t`Đang gửi…`
            ) : (
              <>
                <IconCheck className="h-4 w-4 mr-1.5" />
                {t`Đổi email`}
              </>
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

// ---------------------------------------------------------------------------

function PasswordCard({ onCancel }: { onCancel: () => void }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const tooShort = password.length > 0 && password.length < 8;
  const mismatch = confirm.length > 0 && password !== confirm;
  const canSubmit = password.length >= 8 && password === confirm;

  const m = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setPassword("");
      setConfirm("");
      toast.success(t`Đã đổi mật khẩu`);
    },
    onError: (e) =>
      toast.error(t`Không đổi được`, { description: (e as Error).message }),
  });

  return (
    <Card id="mat-khau" className="scroll-mt-20">
      <CardHeader>
        <CardTitle>{t`Mật khẩu`}</CardTitle>
        <CardDescription>{t`Ít nhất 8 ký tự.`}</CardDescription>
      </CardHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) m.mutate();
        }}
      >
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pw">{t`Mật khẩu mới`}</Label>
            <Input
              icon={<IconLock />}
              id="pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
            {tooShort && (
              <p className="text-sm text-destructive">{t`Tối thiểu 8 ký tự.`}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="pw2">{t`Xác nhận mật khẩu mới`}</Label>
            <Input
              icon={<IconLock />}
              id="pw2"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
            {mismatch && (
              <p className="text-sm text-destructive">{t`Không khớp.`}</p>
            )}
          </div>
          {m.error && (
            <Alert variant="destructive">
              <AlertDescription>{(m.error as Error).message}</AlertDescription>
            </Alert>
          )}
          {m.isSuccess && (
            <Alert variant="success">
              <AlertDescription>{t`Đã đổi mật khẩu.`}</AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="justify-end border-t pt-4">
          <Button type="button" variant="outline" onClick={onCancel}>{t`Huỷ`}</Button>
          <Button
            type="submit"
            variant="outline"
            disabled={!canSubmit || m.isPending}
            className="w-full sm:w-auto"
          >
            {m.isPending ? (
              t`Đang đổi…`
            ) : (
              <>
                <IconCheck className="h-4 w-4 mr-1.5" />
                {t`Đổi mật khẩu`}
              </>
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

// ---------------------------------------------------------------------------

interface DeleteProps {
  userId: string;
  onDeleted: () => Promise<void> | void;
}

function DeleteAccountCard({ userId, onDeleted }: DeleteProps) {
  const toast = useToast();
  const [confirmText, setConfirmText] = useState("");
  const [expanded, setExpanded] = useState(true);

  const { data: blocking } = useQuery({
    queryKey: queryKeys.myBlockingClans(userId),
    queryFn: () => countMyBlockingClans(),
    enabled: !!userId && expanded,
  });

  const m = useMutation({
    mutationFn: () => deleteMyAccount(),
    onSuccess: () => {
      toast.success(t`Đã xoá tài khoản`);
      onDeleted();
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  const blockingCount = blocking ?? 0;
  const blocked = blockingCount > 0;
  const canSubmit = !blocked && confirmText === "XOA";

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="text-destructive">{t`Xoá tài khoản`}</CardTitle>
        <CardDescription>
          <Trans>
            <Trans>
              <Trans>
                Hành động này không thể hoàn tác. Nếu bạn đang sở hữu dòng họ có
                thành viên, hãy chuyển quyền hoặc xoá dòng họ trước.
              </Trans>
            </Trans>
          </Trans>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {expanded && (
          <>
            {blocked && (
              <Alert variant="destructive">
                <Trans>
                <AlertDescription>
                  Bạn còn sở hữu {blockingCount} dòng họ có thành viên. Phải
                  chuyển quyền hoặc xoá dòng họ trước khi xoá tài khoản.
                </AlertDescription>
                </Trans>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="confirm">
                <Trans>
                Gõ <code className="font-bold">XOA</code> để xác nhận
                </Trans>
              </Label>
              <Input
                icon={<IconLock />}
                id="confirm"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                disabled={blocked}
              />
            </div>
            {m.error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {(m.error as Error).message}
                </AlertDescription>
              </Alert>
            )}
          </>
        )}
      </CardContent>
      {!expanded ? (
        <CardFooter>
          <Button
            variant="outline"
            onClick={() => setExpanded(true)}
            className="w-full sm:w-auto"
          >
            <IconTrash className="h-4 w-4 mr-1.5 text-destructive" />
            {t`Tôi muốn xoá tài khoản`}
          </Button>
        </CardFooter>
      ) : (
        <CardFooter className="flex-wrap justify-end gap-3 border-t pt-4">
          <Button
            variant="destructive"
            disabled={!canSubmit || m.isPending}
            onClick={() => m.mutate()}
          >
            {m.isPending ? (
              t`Đang xoá…`
            ) : (
              <>
                <IconTrash className="h-4 w-4 mr-1.5" />
                {t`Xoá tài khoản vĩnh viễn`}
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setExpanded(false);
              setConfirmText("");
            }}
          >
            <IconX className="h-4 w-4 mr-1.5" />
            {t`Huỷ`}
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}

// ─── Web Push toggle ──────────────────────────────────────────────

function PushNotifyCard({
  userId,
  enabled,
  queryClient,
}: {
  userId: string;
  enabled: boolean;
  queryClient: ReturnType<typeof useQueryClient>;
}) {
  const toast = useToast();
  const push = usePushSubscription();
  const [showPrePrompt, setShowPrePrompt] = useState(false);

  const updatePref = useMutation({
    mutationFn: (next: boolean) => updateMyNotifyViaPush(userId, next),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.myProfile(userId),
      });
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  async function handleEnable() {
    setShowPrePrompt(false);
    const result = await push.enable();
    if (!result.ok) return;
    // Only flip the DB toggle if browser-level subscribe succeeded —
    // otherwise the cron has no endpoint to push to.
    updatePref.mutate(true);
  }

  async function handleDisable() {
    await push.disable();
    updatePref.mutate(false);
  }

  // ─── Render: branch by capability state ────────────────────────
  let body: ReactNode;
  if (push.state === "loading") {
    body = (
      <p className="text-sm text-muted-foreground">{t`Đang kiểm tra trình duyệt…`}</p>
    );
  } else if (push.state === "unsupported") {
    body = (
      <Alert>
        <AlertDescription>
          <Trans>
            <Trans>
              <Trans>
                Trình duyệt này không hỗ trợ thông báo đẩy. Hãy dùng Xuất lịch
                (.ics) ở trang Sự kiện để nhận nhắc qua lịch điện thoại quen
                thuộc.
              </Trans>
            </Trans>
          </Trans>
        </AlertDescription>
      </Alert>
    );
  } else if (push.state === "ios-not-standalone") {
    body = (
      <Alert>
        <AlertDescription>
          {t`Trên iOS, để nhận thông báo đẩy, cần`}{" "}
          <strong>{t`Thêm app vào màn hình chính`}</strong> rồi mở app từ icon
          đó (không phải Safari). Sau khi cài, quay lại đây để bật.
        </AlertDescription>
      </Alert>
    );
  } else if (push.state === "denied") {
    body = (
      <Alert>
        <AlertDescription>
          <Trans>
            <Trans>
              <Trans>
                Trình duyệt đang chặn thông báo cho app này. Vào Cài đặt trình
                duyệt → Quyền → Thông báo → cho phép, rồi quay lại đây. Hoặc
                dùng Xuất lịch (.ics) làm thay thế.
              </Trans>
            </Trans>
          </Trans>
        </AlertDescription>
      </Alert>
    );
  } else if (showPrePrompt && !enabled) {
    body = <p className="text-sm text-muted-foreground">{t`Xác nhận để bật nhắc trên điện thoại.`}</p>;
  } else {
    const isOn = enabled && push.state === "subscribed";
    body = (
      <div className="space-y-3">
        <label className="flex items-start gap-3 cursor-pointer">
          <CheckControl
            type="checkbox"
            checked={isOn}
            onChange={(e) => {
              if (e.target.checked) {
                setShowPrePrompt(true);
              } else {
                void handleDisable();
              }
            }}
            disabled={updatePref.isPending}
            className="mt-0.5"
          />
          <div>
            <p className="font-medium">
              {isOn ? t`Đang bật trên thiết bị này` : t`Tắt`}
            </p>
            <p className="text-sm text-muted-foreground">
              {isOn
                ? t`Nhận thông báo giỗ/sinh nhật đẩy thẳng vào điện thoại.`
                : t`Bật để nhận thông báo đẩy. App vẫn nhắc qua email và trang Hôm nay nếu để tắt.`}
            </p>
          </div>
        </label>

        {isOn && <TestPushButton />}

        <p className="text-xs text-muted-foreground">
          {t`Cần trợ giúp? Xem`}{" "}
          <Link
            to="/docs/web-push"
            className="underline underline-offset-2 hover:text-foreground"
          >
            {t`hướng dẫn thông báo đẩy`}
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle>{t`Thông báo đẩy (Web Push)`}</CardTitle>
        <CardDescription>
          <Trans>
            <Trans>
              <Trans>
                Lớp nhắc bổ sung — chạy ngay cả khi app đóng. Cần trình duyệt +
                (trên iOS) đã cài app vào màn hình chính.
              </Trans>
            </Trans>
          </Trans>
        </CardDescription>
      </CardHeader>
      <CardContent>
        {push.error && (
          <Alert variant="destructive" className="mb-3">
            <AlertDescription>{push.error}</AlertDescription>
          </Alert>
        )}
        {body}
      </CardContent>
    </Card>
    <SidePanel className="account-side-panel" open={showPrePrompt && !enabled} title={t`Bật nhắc trên điện thoại`} subtitle={t`Thông báo giỗ và sinh nhật`} onClose={() => setShowPrePrompt(false)} size="sm" layout="compact">
      <div className="account-push-prompt">
        <p>{t`Đến ngày giỗ, sinh nhật, điện thoại sẽ tự báo cho bạn. Hãy bấm Cho phép khi máy hỏi.`}</p>
        <div>
          <Button variant="outline" onClick={() => setShowPrePrompt(false)}>{t`Để sau`}</Button>
          <Button onClick={handleEnable}><IconCheck className="h-4 w-4 mr-1.5" />{t`Bật nhắc`}</Button>
        </div>
      </div>
    </SidePanel>
    </>
  );
}

// ─── Test push button — fires a one-shot notification to verify ───

function TestPushButton() {
  const toast = useToast();
  const m = useMutation({
    mutationFn: sendTestPush,
    onSuccess: (res) => {
      if (res.sent > 0) {
        toast.success(t`Đã gửi push test`, {
          description: t`${res.sent} thiết bị nhận được${res.failed > 0 ? t` · ${res.failed} thất bại` : ""}.`,
        });
      } else {
        toast.error(t`Chưa nhận được`, {
          description:
            res.message === "no-subscriptions"
              ? t`Chưa có thiết bị nào đăng ký push trên tài khoản này.`
              : t`Push không gửi được — thử tắt rồi bật lại.`,
        });
      }
    },
    onError: (e) =>
      toast.error(t`Lỗi khi test`, { description: (e as Error).message }),
  });
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => m.mutate()}
      disabled={m.isPending}
    >
      <IconBell className="h-4 w-4 mr-1.5" />
      {m.isPending ? t`Đang gửi…` : t`Gửi thông báo test`}
    </Button>
  );
}

// ─── Bản tin tuần toggle ──────────────────────────────────────────

function WeeklyDigestCard({
  userId,
  enabled,
  queryClient,
}: {
  userId: string;
  enabled: boolean;
  queryClient: ReturnType<typeof useQueryClient>;
}) {
  const toast = useToast();
  const m = useMutation({
    mutationFn: (next: boolean) => updateMyWeeklyDigestPref(userId, next),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.myProfile(userId),
      });
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Bản tin tuần`}</CardTitle>
        <CardDescription>
          <Trans>
            <Trans>
              <Trans>
                Mỗi tuần một email (và thông báo đẩy) gộp: sự kiện 7 ngày tới,
                người mới thêm vào cây, và thông báo mới của dòng họ bạn.
              </Trans>
            </Trans>
          </Trans>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <label className="flex items-start gap-3 cursor-pointer">
          <CheckControl
            type="checkbox"
            checked={enabled}
            onChange={(e) => m.mutate(e.target.checked)}
            disabled={m.isPending}
            className="mt-0.5"
          />
          <div>
            <p className="font-medium">
              {enabled ? t`Đang bật — nhận bản tin mỗi tuần` : t`Tắt`}
            </p>
            <p className="text-sm text-muted-foreground">
              {t`Chỉ gửi khi tuần đó có nội dung. Bỏ tích để dừng.`}
            </p>
          </div>
        </label>
      </CardContent>
    </Card>
  );
}

// ─── Mùng 1 / Rằm reminder toggle ─────────────────────────────────

function MonthlyLunarCard({
  userId,
  enabled,
  queryClient,
}: {
  userId: string;
  enabled: boolean;
  queryClient: ReturnType<typeof useQueryClient>;
}) {
  const toast = useToast();
  const m = useMutation({
    mutationFn: (next: boolean) => updateMyMonthlyLunarPref(userId, next),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.myProfile(userId),
      });
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Nhắc mùng 1 / rằm âm lịch`}</CardTitle>
        <CardDescription>
          <Trans>
            <Trans>
              <Trans>
                Mỗi ngày 1 và ngày 15 âm lịch, app gửi email nhắc thắp hương. Áp
                dụng cho tài khoản này, không phụ thuộc dòng họ nào.
              </Trans>
            </Trans>
          </Trans>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <label className="flex items-start gap-3 cursor-pointer">
          <CheckControl
            type="checkbox"
            checked={enabled}
            onChange={(e) => m.mutate(e.target.checked)}
            disabled={m.isPending}
            className="mt-0.5"
          />
          <div>
            <p className="font-medium">
              {enabled ? t`Đang bật — nhận email mùng 1 và rằm` : t`Tắt`}
            </p>
            <p className="text-sm text-muted-foreground">
              <Trans>
                Email gửi vào sáng sớm (cron chạy 1 lần/ngày). Bỏ tích để dừng.
              </Trans>
            </p>
          </div>
        </label>
      </CardContent>
    </Card>
  );
}
