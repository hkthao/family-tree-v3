import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import { ClanThemeFields, type ClanThemeValue } from "@/components/ClanThemeFields";
import { PublicSharingCard } from "@/components/PublicSharingCard";
import { PageHeader } from "@/components/PageHeader";
import { CsvExportButton } from "@/components/CsvExportButton";
import { GedcomButtons } from "@/components/GedcomButtons";
import { friendlyError } from "@/components/ErrorState";
import { useToast } from "@/components/Toast";
import {
  CLAN_FEATURES,
  isFeatureEnabled,
  type ClanFeatureKey,
} from "@/lib/clanFeatures";
import { IconCheck, IconSettings } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { isClanAdmin, useClanContext } from "@/hooks/useClanContext";
import { ClanDisplayGroup } from "@/components/ClanFormGroups";
import {
  clanFormFromClan,
  type ClanFormValues,
} from "@/components/ClanFormFields";
import { HistoricalKindCard } from "@/components/HistoricalKindCard";
import { updateClan } from "@/lib/queries/clan-update";
import { queryKeys } from "@/lib/queries/keys";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
export default function Settings({
  part,
}: {
  /** Trong mục gộp "Cài đặt dòng họ": `hien-thi` (tính năng, quyền xem, viền avatar) hoặc `chung` (loại dòng họ, xuất/nhập, giới hạn). Không truyền = cả hai. */
  part?: "hien-thi" | "chung";
}) {
  const showDisplay = !part || part === "hien-thi";
  const showGeneral = !part || part === "chung";
  const { clan } = useClanContext();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const userId = user?.id ?? "";

  const [values, setValues] = useState<ClanFormValues>(() =>
    clanFormFromClan(clan),
  );

  useEffect(() => {
    setValues(clanFormFromClan(clan));
  }, [clan.id]);

  // Mở từ hub / tìm kiếm với #xuat-du-lieu: cuộn tới thẻ Xuất / nhập dữ liệu.
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const t = window.setTimeout(
      () =>
        document
          .getElementById(hash.slice(1))
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      150,
    );
    return () => window.clearTimeout(t);
  }, [hash]);

  const mutation = useMutation({
    mutationFn: () =>
      updateClan(clan.id, {
        // Riêng tư/Công khai, phần người ngoài xem, người còn sống, ảnh: lưu ở thẻ "Trang chia sẻ & người xem công khai".
        avatar_frame: values.avatar_frame,
        generation_offset: values.root_is_gen_zero ? 1 : 0,
        display_death_details: values.display_death_details,
        display_living_full_dob: values.display_living_full_dob,
        tree_default_depth: values.tree_default_depth,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.clan(clan.id, userId),
      });
      // Đổi visibility / tên / mô tả phải làm mới MỌI danh sách dòng họ:
      // "Của tôi" + "Cộng đồng" (key[0]==="clans") và tab Quản trị
      // (key[0]==="admin-clans"). Trước đây chỉ invalidate "mine" nên list
      // Cộng đồng + Admin giữ nhãn cũ (vd vẫn "Công khai" sau khi chuyển
      // sang Riêng tư).
      await queryClient.invalidateQueries({
        predicate: (q) =>
          Array.isArray(q.queryKey) &&
          (q.queryKey[0] === "clans" || q.queryKey[0] === "admin-clans"),
      });
      toast.success(t`Đã lưu cài đặt`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  if (!isClanAdmin(clan)) {
    return <Navigate to={`/clans/${clan.id}/people`} replace />;
  }

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Cài đặt dòng họ` },
        ]}
      />
      <PageHeader
        icon={<IconSettings className="h-7 w-7" />}
        title={t`Cài đặt dòng họ`}
        description={t`Cấu hình, share links, xuất dữ liệu, xoá dòng họ.`}
      />

      {showDisplay && (
        <>
          <FeaturesCard clan={clan} userId={userId} queryClient={queryClient} />

          <PublicSharingCard clan={clan} userId={userId} />
        </>
      )}

      {/* Chỉ quản trị hệ thống: loại dòng họ (thường / lịch sử). Người khác không thấy và DB cũng chặn. */}
      {showGeneral && clan.isPlatformAdmin && (
        <HistoricalKindCard
          clan={clan}
          userId={userId}
          queryClient={queryClient}
        />
      )}

      {showDisplay && (
        <>
          <ThemeCard clan={clan} userId={userId} queryClient={queryClient} />

          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
          >
            <ClanDisplayGroup
              value={values}
              onChange={setValues}
              internalOnly
              defaultOpen
              desc={t`Viền avatar, cách đánh số đời, ngày giỗ, số đời mặc định trên cây. Ai được xem gì chọn ở thẻ “Trang chia sẻ & người xem công khai”. Tên, mô tả và sổ gia phả sửa ở trang “Thông tin & Sổ gia phả”.`}
              footer={
                <>
                  {mutation.error && (
                    <p
                      role="alert"
                      className="text-sm text-destructive sm:mr-auto"
                    >
                      {(mutation.error as Error).message}
                    </p>
                  )}
                  {mutation.isSuccess && !mutation.error && (
                    <p
                      role="status"
                      className="text-sm text-muted-foreground sm:mr-auto"
                    >
                      {t`Đã lưu.`}
                    </p>
                  )}
                  <Button type="submit" disabled={mutation.isPending}>
                    {mutation.isPending ? (
                      t`Đang lưu…`
                    ) : (
                      <>
                        <IconCheck className="h-4 w-4 mr-1.5" />
                        {t`Lưu thay đổi`}
                      </>
                    )}
                  </Button>
                </>
              }
            ></ClanDisplayGroup>
          </form>
        </>
      )}

      {/* Lối tắt Sổ gia phả / Thành viên / Nhật ký / Xuất QR đã ra trang hub "Tính năng" và tìm kiếm toàn cục;
          ở đây chỉ còn các nút xuất/nhập (mục "Xuất / nhập dữ liệu" của hub trỏ tới #xuat-du-lieu). */}
      {showGeneral && (
        <>
          <Card id="xuat-du-lieu" className="scroll-mt-20">
            <CardHeader>
              <CardTitle>{t`Xuất / nhập dữ liệu`}</CardTitle>
              <CardDescription>
                {t`Đem dữ liệu đi nơi khác hoặc nạp từ phần mềm khác.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              <div className="flex flex-col gap-2 pb-3">
                <div className="min-w-0">
                  <p className="font-medium">{t`Xuất / nhập GEDCOM`}</p>
                  <p className="text-sm text-muted-foreground">
                    Chuẩn trao đổi dữ liệu phả hệ (5.5.1) — đem dữ liệu đi nơi
                    khác hoặc nạp từ phần mềm khác. Giữ được cả các trường tiếng
                    Việt (tên tự / húy / thụy, ngày âm, ngày giỗ, chi).
                  </p>
                </div>
                <GedcomButtons clan={clan} />
              </div>
              <div className="flex flex-col gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">{t`Xuất CSV`}</p>
                  <p className="text-sm text-muted-foreground">
                    <Trans>
                      <Trans>
                        <Trans>
                          Cùng 9 cột với mẫu Nhập từ Excel — xuất ra để chỉnh
                          hàng loạt rồi nhập lại. Các trường ngoài 9 cột (ngày
                          âm, tên tự, ảnh, nơi sinh…) không được mang theo.
                        </Trans>
                      </Trans>
                    </Trans>
                  </p>
                </div>
                <div className="shrink-0">
                  <CsvExportButton clan={clan} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t`Giới hạn`}</CardTitle>
              <CardDescription>
                {t`Do quản trị nền tảng đặt, không sửa được ở đây.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>{t`Số người tối đa trong cây: ${clan.max_persons}`}</p>
              <p>{t`Số tài khoản tối đa: ${clan.max_users}`}</p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// ─── Feature-flags theo dòng họ ───────────────────────────────────

function FeaturesCard({
  clan,
  userId,
  queryClient,
}: {
  clan: { id: string; disabled_features: string[] };
  userId: string;
  queryClient: ReturnType<typeof useQueryClient>;
}) {
  const toast = useToast();
  const [disabled, setDisabled] = useState<string[]>(
    clan.disabled_features ?? [],
  );
  useEffect(() => {
    setDisabled(clan.disabled_features ?? []);
  }, [clan.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const saved = clan.disabled_features ?? [];
  const dirty =
    disabled.length !== saved.length ||
    disabled.some((k) => !saved.includes(k));
  const m = useMutation({
    mutationFn: (next: string[]) =>
      updateClan(clan.id, { disabled_features: next }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.clan(clan.id, userId),
      });
      toast.success(t`Đã lưu`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: friendlyError(e) }),
  });

  // Tick chỉ đổi bản nháp; bấm "Lưu thay đổi" mới ghi (cùng kiểu các card cài đặt khác).
  function toggle(key: ClanFeatureKey, on: boolean) {
    setDisabled(
      on ? disabled.filter((k) => k !== key) : [...new Set([...disabled, key])],
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Tính năng hiển thị`}</CardTitle>
        <CardDescription>
          <Trans>
            <Trans>
              <Trans>
                Tắt bớt tính năng phụ để menu gọn hơn cho dòng họ này. Lõi (Cây,
                Danh bạ, Sự kiện, Hôm nay) luôn bật. Tắt chỉ ẩn khỏi menu — dữ
                liệu cũ vẫn còn, bật lại là hiện.
              </Trans>
            </Trans>
          </Trans>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {CLAN_FEATURES.map((f) => {
          const on = isFeatureEnabled(disabled, f.key);
          return (
            <label
              key={f.key}
              className="flex items-start gap-3 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={on}
                onChange={(e) => toggle(f.key, e.target.checked)}
                disabled={m.isPending}
                className="mt-1 h-5 w-5 accent-primary shrink-0"
              />
              <div>
                <p className="font-medium">{f.label}</p>
                <p className="text-sm text-muted-foreground">{f.description}</p>
              </div>
            </label>
          );
        })}
      </CardContent>
      <CardFooter className="justify-end gap-2">
        {dirty && (
          <Button
            type="button"
            variant="outline"
            disabled={m.isPending}
            onClick={() => setDisabled(saved)}
          >
            {t`Hoàn tác`}
          </Button>
        )}
        <Button
          type="button"
          disabled={!dirty || m.isPending}
          onClick={() => m.mutate(disabled)}
        >
          <IconCheck className="mr-1.5 h-4 w-4" />
          {m.isPending ? t`Đang lưu…` : t`Lưu thay đổi`}
        </Button>
      </CardFooter>
    </Card>
  );
}

/** Thẻ "Chủ đề" của dòng họ (giai đoạn 0 của docs/plan-chu-de-giao-dien.md): một chủ đề cho cả app của họ và trang chia sẻ. */
function ThemeCard({
  clan,
  userId,
  queryClient,
}: {
  clan: { id: string; theme_mode: ClanThemeValue["mode"]; theme_id: string | null; theme_background: string | null };
  userId: string;
  queryClient: ReturnType<typeof useQueryClient>;
}) {
  const toast = useToast();
  const saved = useMemo<ClanThemeValue>(
    () => ({ mode: clan.theme_mode, themeId: clan.theme_id, background: clan.theme_background }),
    [clan.theme_mode, clan.theme_id, clan.theme_background],
  );
  const [draft, setDraft] = useState<ClanThemeValue>(saved);
  useEffect(() => {
    setDraft(saved);
  }, [clan.id, saved]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const m = useMutation({
    mutationFn: (next: ClanThemeValue) =>
      updateClan(clan.id, {
        theme_mode: next.mode,
        theme_id: next.mode === "fixed" ? next.themeId : null,
        theme_background: next.mode === "fixed" ? next.background : null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.clan(clan.id, userId),
      });
      toast.success(t`Đã lưu`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: friendlyError(e) }),
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t`Chủ đề`}</CardTitle>
        <CardDescription>
          {t`Màu sắc và trang trí theo dịp. Áp dụng cho cả app của họ và trang chia sẻ.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ClanThemeFields value={draft} onChange={setDraft} />
      </CardContent>
      <CardFooter className="justify-end gap-2">
        {dirty && (
          <Button
            type="button"
            variant="outline"
            disabled={m.isPending}
            onClick={() => setDraft(saved)}
          >
            {t`Hoàn tác`}
          </Button>
        )}
        <Button
          type="button"
          disabled={!dirty || m.isPending}
          onClick={() => m.mutate(draft)}
        >
          <IconCheck className="mr-1.5 h-4 w-4" />
          {m.isPending ? t`Đang lưu…` : t`Lưu thay đổi`}
        </Button>
      </CardFooter>
    </Card>
  );
}
