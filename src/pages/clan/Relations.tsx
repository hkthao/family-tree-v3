import { CheckControl } from "@/components/ui/check-control";
import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { usePersonFocus } from "@/hooks/usePersonFocus";
import { PersonSelect } from "@/components/PersonSelect";
import { Navigate, useSearchParams } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import { EmptyState } from "@/components/EmptyState";
import {
  IconDownload,
  IconLayers,
  IconTree,
  IconUsers,
  IconX,
} from "@/components/icons";
import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";
import {
  TAB_BAR_IN_FRAME,
  TabFrame,
  UnderlineTabs,
} from "@/components/ui/underline-tabs";
import { useStageTop } from "@/hooks/useStageTop";
import { BacThangContent } from "@/pages/clan/BacThang";
import { SidePanel } from "@/components/SidePanel";
import { Button } from "@/components/ui/button";
import { PanelActionBar } from "@/components/ui/form-actions";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/Toast";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { clampFanGens, fanGenChoices, readFanPrefs } from "@/lib/tree/fanModel";
import {
  buildRelationsReport,
} from "@/lib/relations";
import { RelationsLookup } from "@/pages/clan/RelationsLookup";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
/**
 * Tra cứu quan hệ của một người — như bảng Excel gia phả: thông tin cá nhân, vợ/chồng, tổ tiên
 * (cha, ông, cụ, kỵ), mẹ, anh chị em, bác–chú–cô–cậu–dì, và bảng con cháu theo từng đời (tải CSV được).
 * Bấm tên bất kỳ để chuyển sang người đó; địa chỉ có `?p=<id>` nên chia sẻ / quay lại được.
 */
export default function Relations() {
  const stageRootRef = useStageTop();
  const { clan } = useClanContext();
  const [params, setParams] = useSearchParams();
  if (effectiveRole(clan) === null)
    return <Navigate to={`/clans/${clan.id}`} replace />;
  const view = params.get("view") === "ladder" ? "ladder" : "table";
  const tabs = [
    { id: "table", label: t`Quan hệ` },
    { id: "ladder", label: t`Bậc thang` },
  ];

  return (
    <div ref={stageRootRef} className="space-y-3">
      <Breadcrumb
        visible
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Quan hệ và dòng dõi` },
        ]}
      />
      <PageHeader
        icon={<IconTree className="h-7 w-7" />}
        title={t`Quan hệ và dòng dõi`}
        description={relationsDescription()}
        helpLink={<PageGuide page="relations" tab={view} tabs={tabs} />}
      />
      {/* Hai cách xem cùng một người (ô chọn người dùng chung, ?p= giữ nguyên khi đổi tab), giống Danh bạ. */}
      <TabFrame
        bar={
          <UnderlineTabs
            ariaLabel={t`Quan hệ và dòng dõi`}
            className={TAB_BAR_IN_FRAME}
            tabs={tabs}
            value={view}
            onChange={(id) => {
              if (id === view) return;
              const next = new URLSearchParams(params);
              if (id === "table") next.delete("view");
              else next.set("view", id);
              setParams(next);
            }}
          />
        }
      >
        {view === "ladder" ? (
          <BacThangContent />
        ) : (
          <RelationsContent showDescription={false} />
        )}
      </TabFrame>
    </div>
  );
}

function relationsDescription() {
  return t`Chọn một người để xem tổ tiên, vợ/chồng, anh chị em và con cháu — dạng bảng hoặc bậc thang các đời.`;
}

export function RelationsContent({
  showDescription = true,
}: {
  showDescription?: boolean;
}) {
  const {
    clan,
    off,
    isMember,
    data,
    idx,
    options,
    focal,
    isLoading,
    error,
    params,
    setParams,
  } = usePersonFocus("root");

  const report = useMemo(
    () => (idx && focal ? buildRelationsReport(idx, focal, off) : null),
    [idx, focal, off],
  );
  const toast = useToast();
  // Tuỳ chọn xuất PDF: kèm trang Biểu đồ quạt quanh người đang xem. Tổ tiên (4–6 đời) và con cháu (3–5 đời) chọn
  // độc lập, có thể kèm cả hai; mỗi loại một trang riêng, tổ tiên trước.
  const [exportOpen, setExportOpen] = useState(false);
  const [ancOn, setAncOn] = useState(false);
  const [descOn, setDescOn] = useState(false);
  const [ancGens, setAncGens] = useState(() =>
    clampFanGens("ancestors", readFanPrefs().gens),
  );
  const [descGens, setDescGens] = useState(() =>
    clampFanGens("descendants", readFanPrefs().gens),
  );
  const pdfM = useMutation({
    mutationFn: async () => {
      if (!report) throw new Error(t`Chưa có dữ liệu để xuất`);
      // @react-pdf/renderer nặng (~1,5MB): chỉ nạp khi bấm xuất.
      const { downloadRelationsPdf } =
        await import("@/lib/pdf/exportRelations");
      return downloadRelationsPdf(
        clan,
        report,
        data && (ancOn || descOn)
          ? {
              pages: [
                ...(ancOn
                  ? [{ direction: "ancestors" as const, gens: ancGens }]
                  : []),
                ...(descOn
                  ? [{ direction: "descendants" as const, gens: descGens }]
                  : []),
              ],
              persons: data.persons,
              families: data.families,
            }
          : null,
      );
    },
    onSuccess: (r) => {
      setExportOpen(false);
      toast.success(t`Đã xuất PDF`, { description: r.filename });
    },
    onError: (e) =>
      toast.error(t`Không xuất được PDF`, {
        description: (e as Error).message,
      }),
  });

  if (!isMember) return <Navigate to={`/clans/${clan.id}`} replace />;

  const select = (id: string) => {
    const next = new URLSearchParams(params);
    next.set("p", id);
    setParams(next, { replace: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-3">
      {showDescription && (
        <p className="text-sm text-muted-foreground">
          {relationsDescription()}
        </p>
      )}

      {error && <p role="alert" data-testid="relations-error" className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive">{(error as Error).message}</p>}
      {isLoading && <div role="status" data-testid="relations-loading" aria-label={t`Đang tải…`} className="space-y-3"><div className="h-48 animate-pulse rounded-[18px] bg-card" /><div className="h-24 animate-pulse rounded-[18px] bg-card" /><div className="h-24 animate-pulse rounded-[18px] bg-card" /></div>}

      {data && data.persons.length === 0 && (
        <EmptyState
          icon={<IconUsers className="h-10 w-10" />}
          title={t`Chưa có ai trong dòng họ`}
          description={t`Thêm người rồi quay lại đây tra cứu.`}
          primary={{ to: `/clans/${clan.id}/people/new`, label: t`Thêm người` }}
        />
      )}

      {idx && focal && (
        <>
          {/* Chọn người + xuất PDF cùng một hàng. */}
          <div className="relative z-20 flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <PersonSelect
                id="relations-person"
                value={focal.id}
                options={options}
                onChange={select}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 min-h-11 shrink-0 whitespace-nowrap rounded-full px-3"
              onClick={() => setExportOpen(true)}
              disabled={pdfM.isPending || !report}
              aria-label={t`Xuất PDF`}
              title={t`Xuất PDF`}
            >
              <IconDownload className="h-4 w-4 sm:mr-1.5" />
              <span className="hidden sm:inline">
                {pdfM.isPending ? t`Đang xuất…` : t`Xuất PDF`}
              </span>
            </Button>
          </div>
          <SidePanel
            open={exportOpen}
            title={t`Xuất PDF`}
            subtitle={t`Tra cứu quan hệ của ${focal.full_name}.`}
            onClose={() => setExportOpen(false)}
            guard={false}
          >
            <div className="flex flex-1 flex-col space-y-3">
              <p className="text-sm font-medium">{t`Biểu đồ quạt`}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                <Trans>
                  Hình quạt quanh {focal.full_name}, mỗi vòng là một đời. Chọn
                  tổ tiên, con cháu hoặc cả hai — mỗi loại một trang riêng ở
                  cuối tài liệu. Nhánh đông người thì khổ trang tự nới ra cho
                  đọc được tên.
                </Trans>
              </p>
              <label className="flex items-start gap-2 text-sm">
                <CheckControl
                  type="checkbox"
                  className="mt-0.5"
                  checked={ancOn}
                  onChange={(e) => setAncOn(e.target.checked)}
                />
                <span>
                  {t`Kèm trang “Biểu đồ quạt tổ tiên”`}
                  <span className="block text-xs leading-relaxed text-muted-foreground">
                    <Trans>
                      Các đời tổ tiên của {focal.full_name}: cha ở nửa bên phải,
                      mẹ ở nửa bên trái, mỗi vòng chia đôi tiếp (ông bà, cụ…). Ô
                      nét đứt là chưa có người trong gia phả.
                    </Trans>
                  </span>
                </span>
              </label>
              {ancOn && (
                <div className="pl-6">
                  <Select
                    aria-label={t`Số đời tổ tiên trong biểu đồ quạt`}
                    value={ancGens}
                    onChange={(e) => setAncGens(Number(e.target.value))}
                    icon={<IconLayers />}
                  >
                    {fanGenChoices("ancestors").map((g) => (
                      <option key={g} value={g}>
                        {t`${g} đời (gồm ${focal.full_name} và ${g - 1} đời tổ tiên)`}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <label className="flex items-start gap-2 text-sm">
                <CheckControl
                  type="checkbox"
                  className="mt-0.5"
                  checked={descOn}
                  onChange={(e) => setDescOn(e.target.checked)}
                />
                <span>
                  {t`Kèm trang “Biểu đồ quạt con cháu”`}
                  <span className="block text-xs leading-relaxed text-muted-foreground">
                    <Trans>
                      Con cháu của {focal.full_name}: con xếp theo từng bà vợ
                      rồi theo thứ tự con, nhánh đông con cháu chiếm góc rộng
                      hơn. Chỉ có con cháu ruột, kể cả con của con gái; vợ/chồng
                      không có trong hình.
                    </Trans>
                  </span>
                </span>
              </label>
              {descOn && (
                <div className="pl-6">
                  <Select
                    aria-label={t`Số đời con cháu trong biểu đồ quạt`}
                    value={descGens}
                    onChange={(e) => setDescGens(Number(e.target.value))}
                    icon={<IconLayers />}
                  >
                    {fanGenChoices("descendants").map((g) => (
                      <option key={g} value={g}>
                        {t`${g} đời (gồm ${focal.full_name} và ${g - 1} đời con cháu)`}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <PanelActionBar>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setExportOpen(false)}
                >
                  <IconX className="h-4 w-4 mr-1.5" />
                  {t`Đóng`}
                </Button>
                <Button
                  type="button"
                  onClick={() => pdfM.mutate()}
                  disabled={pdfM.isPending || !report}
                >
                  <IconDownload className="h-4 w-4 mr-1.5" />
                  {pdfM.isPending ? t`Đang xuất…` : t`Tải PDF`}
                </Button>
              </PanelActionBar>
            </div>
          </SidePanel>
          <RelationsLookup
            clanId={clan.id}
            off={off}
            focal={focal}
            report={report!}
            onSelect={select}
          />
        </>
      )}
    </div>
  );
}

