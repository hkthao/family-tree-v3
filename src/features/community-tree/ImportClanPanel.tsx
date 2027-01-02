import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import { SelectRow } from "@/components/form/SelectRow";
import { FormSection } from "@/components/form/FormSection";
import { FilterableSelect } from "@/components/FilterableSelect";
import { IconBuildings, IconCheck, IconRefresh, IconX } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { FormActions } from "@/components/ui/form-actions";
import { useAuth } from "@/hooks/useAuth";

import { ClanShareHelp } from "./ClanShareHelp";
import { communityErrorText, importClan, importClanWithDescent, syncClan } from "./api";
import { clanCommunitySettingsPath, clanImportPreferencesQuery, importableClansQuery } from "./queryOptions";
import { DescentClaimFields, DescentClaimToggle } from "./DescentClaimFields";
import { descentInput, EMPTY_DESCENT_DRAFT, type DescentDraft } from "./descentClaims";
import type { ClanImportPreferences, DescentClaimInput } from "./types";

function savedSummary(preferences: ClanImportPreferences) {
  if (!preferences.include_living) return t`Chỉ thêm người đã mất.`;
  return [
    t`Có thêm người còn sống`,
    preferences.abbreviate_name ? t`Viết tắt tên` : t`Hiện đầy đủ tên`,
    preferences.hide_birth_year ? t`Ẩn năm sinh` : t`Hiện năm sinh`,
    preferences.hide_birth_place ? t`Ẩn nơi sinh` : t`Hiện nơi sinh`,
  ].join(" · ");
}

export function ImportClanPanel({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void | Promise<void>;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [descent, setDescent] = useState<DescentDraft>();
  const claimInput = descent && descentInput(descent);
  const [picked, setPicked] = useState("");

  const clans = useQuery({
    ...importableClansQuery(user?.id),
    enabled: open && !!user,
  });
  const list = clans.data ?? [];
  const current = list.find((clan) => clan.id === picked) ?? (list.length === 1 ? list[0] : undefined);
  const preferences = useQuery(clanImportPreferencesQuery(user?.id, open ? current?.id : undefined));

  const action = useMutation({
    mutationFn: async ({ id, kind, claim }: { id: string; kind: "import" | "sync"; claim?: DescentClaimInput }) => {
      if (kind === "import") {
        const { imported } = await (claim ? importClanWithDescent(id, claim) : importClan(id));
        toast.success(imported > 0
          ? t`Đã thêm ${imported} người vào Đại gia phả.`
          : t`Không có người mới để thêm.`);
        if (claim) toast.success(t`Đã công khai lời khai hậu duệ.`);
      } else {
        const { updated, retired, hidden } = await syncClan(id);
        toast.success(t`Đã đồng bộ: ${updated} cập nhật, ${retired} đã rút khỏi danh bạ, ${hidden} đã ẩn.`);
      }
    },
    onSuccess: async () => {
      setDescent(undefined);
      await onDone();
    },
    onError: (err) => toast.error(communityErrorText(err.message)),
  });

  return (
    <SidePanel open={open} onClose={() => { setDescent(undefined); onClose(); }} guard={false} title={t`Thêm dòng họ vào Đại gia phả`} subtitle={t`Đưa gia phả họ bạn lên.`}>
      <div className="flex flex-1 flex-col space-y-4">
        <ClanShareHelp addLabel={t`Thêm vào`} />
        <FormSection footer={<Trans>Chỉ thêm được dòng họ công khai đang hiện cây.</Trans>}>
        {clans.isLoading && <p className="text-muted-foreground"><Trans>Đang tải…</Trans></p>}
        {clans.isError && (
          <Callout tone="warning">
            {t`Không tải được danh sách dòng họ.`}{" "}
            <Button size="sm" variant="outline" onClick={() => void clans.refetch()}>{t`Thử lại`}</Button>
          </Callout>
        )}
        {clans.isSuccess && list.length === 0 && (
          <p className="field-row-hint">
            <Trans>Bạn chưa có dòng họ công khai đang hiện cây. Hãy bật cả hai trong Cài đặt dòng họ › Trang chia sẻ & người xem công khai.</Trans>
          </p>
        )}
        {list.length > 0 && (
          <div className="space-y-2">
            {list.length < 5 ? <SelectRow
              id="ct-import-clan"
              label={t`Chọn dòng họ muốn thêm vào`}
              icon={<IconBuildings className="h-4 w-4" />}
              value={current?.id ?? ""}
              onChange={(e) => { setPicked(e.target.value); setDescent(undefined); }}
              disabled={action.isPending}
              required
            >
              <option value="">{t`Chọn dòng họ…`}</option>
              {list.map((clan) => <option key={clan.id} value={clan.id}>{t`${clan.name} (${clan.person_count ?? 0} người)`}</option>)}
            </SelectRow> : <FilterableSelect
              variant="row" withinDialog id="ct-import-clan"
              label={t`Chọn dòng họ muốn thêm vào`} aria-label={t`Chọn dòng họ muốn thêm vào`}
              icon={<IconBuildings className="h-4 w-4" />} value={current?.id ?? ""}
              onChange={(value) => { setPicked(value); setDescent(undefined); }}
              disabled={action.isPending} filterPlaceholder={t`Gõ tên dòng họ để tìm (không cần dấu)`}
              placeholder={t`Chọn dòng họ…`}
              emptyLabel={t`Chọn dòng họ…`}
              filterLabel={t`Tìm dòng họ`}
              options={list.map((clan) => ({ value: clan.id, label: t`${clan.name} (${clan.person_count ?? 0} người)` }))}
            />}
          </div>
        )}
        {current && (
          <>
            <p className="field-row-hint">
              {preferences.isError ? t`Không tải được lựa chọn công khai.` :
                preferences.data ? savedSummary(preferences.data) : t`Đang tải lựa chọn công khai…`}{" "}
              <Link to={clanCommunitySettingsPath(current.id)} onClick={() => { setDescent(undefined); onClose(); }} className="font-medium text-primary underline">
                {t`Cài đặt dòng họ › Đại gia phả`}
              </Link>
              {preferences.isError && (
                <Button size="sm" variant="link" onClick={() => void preferences.refetch()}>{t`Thử lại`}</Button>
              )}
            </p>
            {current.kind === "family" && (
              <DescentClaimToggle checked={!!descent} disabled={action.isPending}
                onChange={(checked) => setDescent(checked ? EMPTY_DESCENT_DRAFT : undefined)} />
            )}
            {descent && (
              <>
                <p className="field-row-hint">{t`Lưu vị tổ sẽ thay thế lời khai hiện tại.`}</p>
                <DescentClaimFields draft={descent} onChange={setDescent} disabled={action.isPending} />
              </>
            )}
          </>
        )}
        </FormSection>
        <FormActions>
          <Button type="button" variant="outline" onClick={() => { setDescent(undefined); onClose(); }}><IconX />{t`Huỷ`}</Button>
          {current && <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={action.isPending}
            onClick={() => action.mutate({ id: current.id, kind: "sync" })}
          >
            <IconRefresh className="mr-1.5 h-4 w-4" />
            {action.isPending && action.variables.kind === "sync" ? t`Đang đồng bộ…` : t`Đồng bộ thông tin`}
          </Button>}
          {current && <Button
            type="button"
            size="sm"
            disabled={action.isPending || preferences.isFetching || !preferences.isSuccess || (!!descent && !claimInput)}
            onClick={() => action.mutate({ id: current.id, kind: "import", claim: claimInput })}
          >
            <IconCheck className="mr-1.5 h-4 w-4" />
            {action.isPending && action.variables.kind === "import" ? t`Đang thêm vào…` : t`Thêm vào`}
          </Button>}
        </FormActions>
      </div>
    </SidePanel>
  );
}
