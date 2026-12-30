import { FormSection } from "@/components/form/FormSection";
import { CheckRow } from "@/components/form/CheckRow";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";

import {
  ClanThemeFields,
  type ClanThemeValue,
} from "@/components/ClanThemeFields";
import { PublicSharingCard } from "@/components/PublicSharingCard";
import { friendlyError } from "@/components/ErrorState";
import { IconCheck, IconRefresh } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import {
  CLAN_FEATURES,
  isFeatureEnabled,
  type ClanFeatureKey,
} from "@/lib/clanFeatures";
import { FoldCard } from "@/components/FoldCard";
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
import type { UpdateClanInput } from "@/lib/queries/clan-update";
import { mergeSettingsPatches } from "@/lib/settingsDraft";

import { t } from "@lingui/core/macro";
// Ngoại lệ có chủ ý của quy tắc tách Đại gia phả: chủ dòng họ tự quyết việc công khai ngay trong Cài đặt. Nạp lười.
const ClanCommunitySettingsCard = lazy(() =>
  import("@/features/community-tree/ClanCommunitySettingsCard").then((m) => ({
    default: m.ClanCommunitySettingsCard,
  })),
);

export default function Settings() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const { hash } = useLocation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const userId = user?.id ?? "";

  const [values, setValues] = useState<ClanFormValues>(() =>
    clanFormFromClan(clan),
  );
  // Mỗi thẻ chỉ báo bản nháp khi chính nó đã đổi; thẻ chưa đụng tới để trống, không ghi đè khi lưu.
  const [sectionPatches, setSectionPatches] = useState<Record<string, Partial<UpdateClanInput>>>({});
  const [needsConsent, setNeedsConsent] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const report = useMemo(() => {
    const section = (id: string) => (patch: Partial<UpdateClanInput>) =>
      setSectionPatches((current) => ({ ...current, [id]: patch }));
    const sharing = section("sharing");
    return {
      features: section("features"),
      theme: section("theme"),
      kind: section("kind"),
      sharing: (patch: Partial<UpdateClanInput>, consent: boolean) => {
        sharing(patch);
        setNeedsConsent(consent);
      },
    };
  }, []);
  const savedDisplay = clanFormFromClan(clan);
  const displayPatch: Partial<UpdateClanInput> = {
    ...(values.avatar_frame !== savedDisplay.avatar_frame ? { avatar_frame: values.avatar_frame } : {}),
    ...(values.root_is_gen_zero !== savedDisplay.root_is_gen_zero ? { generation_offset: values.root_is_gen_zero ? 1 : 0 } : {}),
    ...(values.display_death_details !== savedDisplay.display_death_details ? { display_death_details: values.display_death_details } : {}),
    ...(values.display_living_full_dob !== savedDisplay.display_living_full_dob ? { display_living_full_dob: values.display_living_full_dob } : {}),
    ...(values.tree_default_depth !== savedDisplay.tree_default_depth ? { tree_default_depth: values.tree_default_depth } : {}),
  };
  const changedPatch = mergeSettingsPatches(...Object.values(sectionPatches), displayPatch);
  const dirty = Object.keys(changedPatch).length > 0;

  useEffect(() => {
    setValues(clanFormFromClan(clan));
  }, [clan.id, clan.avatar_frame, clan.generation_offset, clan.display_death_details, clan.display_living_full_dob, clan.tree_default_depth]);

  useEffect(() => {
    setSectionPatches({});
    setNeedsConsent(false);
  }, [clan.id]);

  useEffect(() => {
    if (hash === "#dai-gia-pha" || hash === "#trang-chia-se") {
      document.getElementById(hash.slice(1))?.focus();
    }
  }, [clan.id, hash]);

  const mutation = useMutation({
    mutationFn: () =>
      updateClan(clan.id, changedPatch),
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
      await queryClient.invalidateQueries({ queryKey: ["share-sections", clan.id] });
      await queryClient.invalidateQueries({ queryKey: ["community", "importable-clans"] });
      setSectionPatches({});
      setNeedsConsent(false);
      setResetVersion((v) => v + 1);
      toast.success(t`Đã lưu cài đặt`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: friendlyError(e) }),
  });

  if (!isClanAdmin(clan)) {
    return <Navigate to={`/clans/${clan.id}/people`} replace />;
  }

  return (
    <div className="settings-cards">
      <fieldset disabled={mutation.isPending} className="min-w-0 space-y-3">
      <FeaturesCard clan={clan} onDraftChange={report.features} resetVersion={resetVersion} />

      <PublicSharingCard clan={clan} onDraftChange={report.sharing} resetVersion={resetVersion} />

      <Suspense fallback={null}>
        <ClanCommunitySettingsCard clan={clan} userId={userId} />
      </Suspense>

      {/* Chỉ quản trị hệ thống: loại dòng họ (thường / lịch sử). Người khác không thấy và DB cũng chặn. */}
      {clan.isPlatformAdmin && (
        <HistoricalKindCard
          clan={clan}
          onDraftChange={report.kind}
          resetVersion={resetVersion}
        />
      )}

      <ThemeCard clan={clan} onDraftChange={report.theme} resetVersion={resetVersion} />

      <ClanDisplayGroup
        value={values}
        onChange={setValues}
        internalOnly
        defaultOpen
        desc={t`Viền avatar, cách đánh số đời, ngày giỗ, số đời mặc định trên cây. Ai được xem gì chọn ở thẻ “Trang chia sẻ & người xem công khai”. Tên, mô tả và sổ gia phả sửa ở trang “Thông tin & Sổ gia phả”.`}
      />

      <FoldCard title={t`Giới hạn`} subtitle={t`Do quản trị nền tảng đặt, không sửa được ở đây.`}>
        <div className="space-y-1 text-sm">
          <p>{t`Số người tối đa trong cây: ${clan.max_persons}`}</p>
          <p>{t`Số tài khoản tối đa: ${clan.max_users}`}</p>
        </div>
      </FoldCard>

      </fieldset>

      <div className="sticky bottom-[calc(var(--tabbar-h,0px)_+_env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-2 border-t bg-background/95 py-3 backdrop-blur lg:justify-end">
        {mutation.error && (
          <p role="alert" className="w-full text-sm text-destructive lg:w-auto lg:flex-1">{friendlyError(mutation.error)}</p>
        )}
        {needsConsent && (
          <p className="w-full text-sm text-muted-foreground">
            {t`Hãy xác nhận đồng ý trong thẻ Trang chia sẻ trước khi lưu.`}{" "}
            <a href="#trang-chia-se" className="text-primary underline">{t`Đến thẻ chia sẻ`}</a>
          </p>
        )}
        <Button type="button" variant="outline" className="h-12 flex-1 lg:w-[200px] lg:flex-none" disabled={!dirty || mutation.isPending}
          onClick={() => {
            mutation.reset();
            setSectionPatches({});
            setNeedsConsent(false);
            setResetVersion((v) => v + 1);
            setValues(clanFormFromClan(clan));
          }}>
          <IconRefresh className="mr-1.5 h-4 w-4" />
          {t`Hoàn tác`}
        </Button>
        <Button type="button" className="h-12 flex-1 lg:w-[200px] lg:flex-none" disabled={!dirty || needsConsent || mutation.isPending} onClick={() => mutation.mutate()}>
          <IconCheck className="mr-1.5 h-4 w-4" />
          {mutation.isPending ? t`Đang lưu…` : t`Lưu thay đổi`}
        </Button>
      </div>
    </div>
  );
}

// ─── Feature-flags theo dòng họ ───────────────────────────────────

function FeaturesCard({
  clan,
  onDraftChange,
  resetVersion,
}: {
  clan: { id: string; disabled_features: string[] };
  onDraftChange: (patch: Partial<UpdateClanInput>) => void;
  resetVersion: number;
}) {
  const [disabled, setDisabled] = useState<string[]>(
    clan.disabled_features ?? [],
  );
  useEffect(() => {
    setDisabled(clan.disabled_features ?? []);
  }, [clan.id, clan.disabled_features, resetVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const saved = clan.disabled_features ?? [];
  const dirty =
    disabled.length !== saved.length ||
    disabled.some((k) => !saved.includes(k));
  useEffect(() => {
    onDraftChange(dirty ? { disabled_features: disabled } : {});
  }, [disabled, dirty, onDraftChange]);

  // Tick chỉ đổi bản nháp; bấm "Lưu thay đổi" mới ghi (cùng kiểu các card cài đặt khác).
  function toggle(key: ClanFeatureKey, on: boolean) {
    setDisabled(
      on ? disabled.filter((k) => k !== key) : [...new Set([...disabled, key])],
    );
  }

  return (
    <FoldCard title={t`Tính năng hiển thị`} subtitle={t`Tắt bớt tính năng phụ để menu gọn hơn cho dòng họ này. Lõi (Cây, Danh bạ, Sự kiện, Hôm nay) luôn bật. Tắt chỉ ẩn khỏi menu — dữ liệu cũ vẫn còn, bật lại là hiện.`} bodyClassName="space-y-3 px-4 py-3">
        <FormSection>
          {CLAN_FEATURES.map((f) => (
            <CheckRow
              key={f.key}
              checked={isFeatureEnabled(disabled, f.key)}
              onChange={(e) => toggle(f.key, e.target.checked)}
              label={f.label}
              note={f.description}
            />
          ))}
        </FormSection>
    </FoldCard>
  );
}

/** Thẻ "Chủ đề" của dòng họ (giai đoạn 0 của docs/plan-chu-de-giao-dien.md): một chủ đề cho cả app của họ và trang chia sẻ. */
function ThemeCard({
  clan,
  onDraftChange,
  resetVersion,
}: {
  clan: {
    id: string;
    theme_mode: ClanThemeValue["mode"];
    theme_id: string | null;
    theme_background: string | null;
  };
  onDraftChange: (patch: Partial<UpdateClanInput>) => void;
  resetVersion: number;
}) {
  const saved = useMemo<ClanThemeValue>(
    () => ({
      mode: clan.theme_mode,
      themeId: clan.theme_id,
      background: clan.theme_background,
    }),
    [clan.theme_mode, clan.theme_id, clan.theme_background],
  );
  const [draft, setDraft] = useState<ClanThemeValue>(saved);
  useEffect(() => {
    setDraft(saved);
  }, [clan.id, saved, resetVersion]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useEffect(() => {
    onDraftChange(dirty ? { theme_mode: draft.mode, theme_id: draft.mode === "fixed" ? draft.themeId : null, theme_background: draft.mode === "fixed" ? draft.background : null } : {});
  }, [draft, dirty, onDraftChange]);
  return (
    <FoldCard title={t`Chủ đề`} subtitle={t`Màu sắc và trang trí theo dịp. Áp dụng cho cả app của họ và trang chia sẻ.`} bodyClassName="px-4 py-3">
        <ClanThemeFields value={draft} onChange={setDraft} />
    </FoldCard>
  );
}
