import { CheckControl } from "@/components/ui/check-control";
import { t } from "@lingui/core/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import { IconCheck, IconRefresh, IconTrash } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

import { ClanShareHelp } from "./ClanShareHelp";
import { communityErrorText, hasDescentClaim, importClan, removeDescentClaim, setDescentClaim, syncClan } from "./api";
import { clanImportPreferencesQuery, communityStatusQuery, descentClaimsQuery } from "./queryOptions";
import { DescentClaimFields, DescentClaimToggle } from "./DescentClaimFields";
import { descentAncestorLabel, descentInput, descentLabel, EMPTY_DESCENT_DRAFT, type DescentDraft } from "./descentClaims";
import type { ClanImportOptions, ClanImportPreferences } from "./types";

/** Chỉ các trường cần dùng: khối Đại gia phả không phụ thuộc truy vấn của dòng họ. */
type Clan = {
  id: string;
  owner_id: string | null;
  visibility: string;
  kind?: string;
  public_show_tree: boolean | null;
  isPlatformAdmin?: boolean;
};

export function ClanCommunitySettingsCard({ clan, userId }: { clan: Clan; userId: string }) {
  // Chủ dòng họ hoặc admin hệ thống (database cũng kiểm đúng như vậy).
  if (clan.owner_id !== userId && !clan.isPlatformAdmin) return null;
  return <CommunitySettings key={clan.id + ":" + userId} clan={clan} userId={userId} />;
}

function CommunitySettings({ clan, userId }: { clan: Clan; userId: string }) {
  const toast = useToast();
  const qc = useQueryClient();
  const status = useQuery(communityStatusQuery(userId));
  const saved = useQuery(clanImportPreferencesQuery(userId, clan.id));
  const [descent, setDescent] = useState<DescentDraft>();
  const claims = useQuery(descentClaimsQuery(userId));
  const claimExists = useQuery({
    queryKey: ["community", "descent-claim-exists", userId, clan.id],
    queryFn: () => hasDescentClaim(clan.id),
    refetchOnMount: "always",
    staleTime: 0,
  });
  const currentClaim = claims.data?.find((claim) => claim.clan_id === clan.id);
  const claimInput = descent && descentInput(descent);
  const claimAction = useMutation({
    mutationFn: (action: { claim: NonNullable<typeof claimInput> } | "remove") =>
      action === "remove" ? removeDescentClaim(clan.id) : setDescentClaim(clan.id, action.claim),
    onSuccess: async (_, action) => {
      setDescent(undefined);
      toast.success(action !== "remove" ? t`Đã công khai lời khai hậu duệ.` : t`Đã gỡ lời khai hậu duệ.`);
      await qc.invalidateQueries({ queryKey: ["community"] });
    },
    onError: (err) => toast.error(communityErrorText(err.message)),
  });
  const [draft, setDraft] = useState<ClanImportPreferences>();
  // Chưa đụng vào thì theo lựa chọn đã lưu: đã lưu "đưa người còn sống" nghĩa là đã xác nhận đồng ý.
  const [consentDraft, setConsent] = useState<boolean>();
  const preferences = draft ?? saved.data;

  const consent = consentDraft ?? saved.data?.include_living ?? false;

  const isPublic = clan.visibility === "public";
  const sourceReady = isPublic && clan.public_show_tree;
  const canClaim = sourceReady && clan.kind !== "historical";
  const account = status.data;
  const mayWrite = !!account?.signed_in && account.allowed && account.rules_accepted && !account.restricted_until;
  const accountIssue = account && (
    !account.signed_in ? t`Bạn cần đăng nhập để đóng góp.` :
      !account.allowed ? t`Tài khoản của bạn đang bị chặn đóng góp vào Đại gia phả.` :
        !account.rules_accepted ? t`Bạn cần đồng ý bộ luật của Đại gia phả trước.` :
          account.restricted_until ? t`Tài khoản của bạn đang bị giới hạn quyền đóng góp vào Đại gia phả.` :
            undefined
  );

  const mutation = useMutation({
    mutationFn: async (action: { kind: "import"; options: ClanImportOptions } | { kind: "sync" }) => {
      if (action.kind === "import") {
        const { imported } = await importClan(clan.id, action.options);
        toast.success(imported > 0
          ? t`Đã lưu lựa chọn công khai và thêm ${imported} người vào Đại gia phả.`
          : t`Đã lưu lựa chọn công khai.`);
      } else {
        const { updated, retired, hidden } = await syncClan(clan.id);
        toast.success(t`Đã đồng bộ: ${updated} cập nhật, ${retired} đã rút khỏi danh bạ, ${hidden} đã ẩn.`);
      }
    },
    onSuccess: async (_, action) => {
      await qc.invalidateQueries({ queryKey: ["community"] });
      if (action.kind === "import") {
        setDraft(undefined);
        setConsent(undefined);
      }
    },
    onError: (err) => toast.error(communityErrorText(err.message)),
  });
  const busy = mutation.isPending || claimAction.isPending;
  const canSave = !!preferences && mayWrite && sourceReady && !status.isError && !saved.isError &&
    !saved.isFetching && !busy && (!preferences.include_living || consent);

  function update(field: keyof ClanImportPreferences, value: boolean) {
    if (preferences) setDraft({ ...preferences, [field]: value });
  }

  function save() {
    if (!preferences || !canSave) return;
    const options: ClanImportOptions = preferences.include_living
      ? { ...preferences, include_living: true, living_consent: true }
      : { ...preferences, include_living: false };
    mutation.mutate({ kind: "import", options });
  }

  return (
    <Card id="dai-gia-pha" tabIndex={-1} className="scroll-mt-20">
      <CardHeader>
        <CardTitle>{t`Đại gia phả`}</CardTitle>
        <CardDescription>
          {saved.data && (saved.data.has_imported_people
            ? t`Đã đưa hồ sơ của dòng họ lên Đại gia phả.`
            : t`Dòng họ chưa có hồ sơ trên Đại gia phả.`)}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ClanShareHelp addLabel={t`Lưu và đưa lên`} />
        {!sourceReady && (
          <Callout tone="info">
            {!isPublic
              ? t`Hãy chuyển dòng họ sang Công khai và bật Cây gia phả & Danh bạ ở trang chia sẻ.`
              : t`Dòng họ đã công khai. Hãy bật Cây gia phả & Danh bạ ở trang chia sẻ.`}{" "}
            <a href="#trang-chia-se" className="font-medium underline">{t`Mở cài đặt chia sẻ`}</a>
          </Callout>
        )}
        {!status.isError && accountIssue && (
          <Callout tone="info">
            {accountIssue}{" "}
            <Link to="/dai-gia-pha#dgp-write-notice" className="font-medium underline">
              {account?.allowed && !account.rules_accepted ? t`Đọc và đồng ý luật` : t`Xem thông báo trên Đại gia phả`}
            </Link>
          </Callout>
        )}
        {(status.isError || saved.isError) && (
          <Callout tone="warning">
            {t`Không tải được cài đặt Đại gia phả.`}{" "}
            <Button size="sm" variant="outline" onClick={() => {
              if (status.isError) void status.refetch();
              if (saved.isError) void saved.refetch();
            }}>{t`Thử lại`}</Button>
          </Callout>
        )}
        {(status.isPending || saved.isPending) && (
          <p role="status" className="text-sm text-muted-foreground">{t`Đang tải…`}</p>
        )}
        {preferences && (
          <fieldset disabled={busy || !sourceReady || !mayWrite || status.isError || saved.isError} className="space-y-3">
            <legend className="mb-2 font-medium">{t`Người còn sống`}</legend>
            <p className="text-sm text-muted-foreground">
              {t`Nếu bật, thông tin được chọn và quan hệ gia đình của người còn sống sẽ công khai cho mọi người.`}
            </p>
            <SettingCheckbox
              checked={consent}
              onChange={(checked) => {
                setConsent(checked);
                if (!checked) update("include_living", false);
              }}
              label={t`Tôi đã được người thân đồng ý công khai thông tin trên Đại gia phả.`}
            />
            <SettingCheckbox
              checked={preferences.include_living}
              disabled={!consent && !preferences.include_living}
              onChange={(checked) => update("include_living", checked)}
              label={t`Đưa cả người còn sống vào Đại gia phả`}
            />
            {preferences.include_living && (
              <div className="space-y-2 pl-8">
                <SettingCheckbox checked={preferences.abbreviate_name} onChange={(checked) => update("abbreviate_name", checked)}
                  label={t`Viết tắt tên (ví dụ: Huỳnh V. H.)`} />
                <SettingCheckbox checked={preferences.hide_birth_year} onChange={(checked) => update("hide_birth_year", checked)}
                  label={t`Ẩn năm sinh`} />
                <SettingCheckbox checked={preferences.hide_birth_place} onChange={(checked) => update("hide_birth_place", checked)}
                  label={t`Ẩn nơi sinh`} />
              </div>
            )}
          </fieldset>
        )}
        {(clan.kind !== "historical" || claimExists.data) && (
          <div className="space-y-3 border-t pt-4">
            <h3 className="font-medium">{t`Lời khai hậu duệ`}</h3>
            {currentClaim && (
              <div className="space-y-1 text-sm">
                <p>{descentAncestorLabel(currentClaim.ancestor_name)} · {descentLabel(currentClaim.gap)}</p>
                <p className="whitespace-pre-wrap break-words text-muted-foreground">{currentClaim.evidence}</p>
              </div>
            )}
            {claimExists.data && !currentClaim && claims.isSuccess && (
              <p className="text-sm text-muted-foreground">{t`Lời khai đang ẩn trên cây.`}</p>
            )}
            {(claimExists.isError || claims.isError) && (
              <Callout tone="warning">{t`Không tải được lời khai hậu duệ.`}</Callout>
            )}
            {canClaim && claimExists.isSuccess && (
              <DescentClaimToggle checked={!!descent} disabled={busy}
                onChange={(checked) => setDescent(checked ? EMPTY_DESCENT_DRAFT : undefined)} />
            )}
            {canClaim && descent && (
              <>
                {claimExists.data && <p className="text-sm text-muted-foreground">{t`Lưu vị tổ sẽ thay thế lời khai hiện tại.`}</p>}
                <DescentClaimFields draft={descent} onChange={setDescent} disabled={busy} />
              </>
            )}
          </div>
        )}
      </CardContent>
      <CardFooter className="flex-wrap justify-end gap-2">
        {claimExists.data && (
          <Button variant="outline" disabled={busy} onClick={() => claimAction.mutate("remove")}>
            <IconTrash className="mr-1.5 h-4 w-4" />{t`Gỡ lời khai`}
          </Button>
        )}
        {canClaim && descent && (
          <Button variant="outline" disabled={busy || !claimInput} onClick={() => claimInput && claimAction.mutate({ claim: claimInput })}>
            <IconCheck className="mr-1.5 h-4 w-4" />{t`Công khai lời khai`}
          </Button>
        )}
        <Button
          variant="outline"
          disabled={busy || !mayWrite || status.isError || saved.isError || !saved.data?.has_imported_people}
          onClick={() => mutation.mutate({ kind: "sync" })}
        >
          <IconRefresh className="mr-1.5 h-4 w-4" />
          {busy && mutation.variables?.kind === "sync" ? t`Đang đồng bộ…` : t`Đồng bộ thông tin`}
        </Button>
        <Button disabled={!canSave} onClick={save}>
          <IconCheck className="mr-1.5 h-4 w-4" />
          {busy && mutation.variables?.kind === "import" ? t`Đang lưu…` : t`Lưu và đưa lên`}
        </Button>
      </CardFooter>
    </Card>
  );
}

function SettingCheckbox({ label, checked, disabled, onChange }: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <CheckControl
        type="checkbox"
        className="mt-0.5"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}
