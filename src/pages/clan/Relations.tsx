import { CheckControl } from "@/components/ui/check-control";
import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { usePersonFocus } from "@/hooks/usePersonFocus";
import { PersonSelect } from "@/components/PersonSelect";
import { Link, Navigate, useSearchParams } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import { EmptyState } from "@/components/EmptyState";
import {
  IconDownload,
  IconLayers,
  IconTree,
  IconUser,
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
import { SectionCard } from "@/components/SectionCard";
import { SidePanel } from "@/components/SidePanel";
import { Button } from "@/components/ui/button";
import { PanelActionBar } from "@/components/ui/form-actions";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/Toast";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { clampFanGens, fanGenChoices, readFanPrefs } from "@/lib/tree/fanModel";
import {
  ancestorLabel,
  buildRelationsReport,
  deathLabel,
  levelName,
  yearOf,
  type RelationsReport,
  type RelPerson,
} from "@/lib/relations";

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

  const Person = ({ p, children }: { p: RelPerson; children?: string }) => (
    <button
      type="button"
      onClick={() => select(p.id)}
      className="text-left font-medium text-primary hover:underline underline-offset-2"
    >
      {children ?? p.full_name}
    </button>
  );

  return (
    <div className="space-y-3">
      {showDescription && (
        <p className="text-sm text-muted-foreground">
          {relationsDescription()}
        </p>
      )}

      {error && (
        <p className="text-sm text-destructive">{(error as Error).message}</p>
      )}
      {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}

      {data && data.persons.length === 0 && (
        <EmptyState
          icon={<IconUsers className="h-10 w-10" />}
          title={t`Chưa có ai trong dòng họ`}
          description={t`Thêm người vào cây gia phả rồi quay lại đây tra cứu.`}
        />
      )}

      {idx && focal && (
        <>
          {/* Chọn người + xuất PDF cùng một hàng. */}
          <div className="flex items-center gap-2">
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
              className="shrink-0"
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
          <RelationsBody
            clanId={clan.id}
            off={off}
            focal={focal}
            report={report!}
            Person={Person}
          />
        </>
      )}
    </div>
  );
}

/** Ô "Sinh", "Mất", "Quê quán" dùng chung cho mọi bảng người. */
function personCells(p: RelPerson): string[] {
  return [yearOf(p.birth_date) || "—", deathLabel(p), p.birth_place || "—"];
}

/** Bảng cùng kiểu với bảng Con cháu: tiêu đề cột nhỏ nền nhạt, hàng ngăn bằng đường kẻ. */
function RelTable({
  head,
  rows,
  empty,
}: {
  head: string[];
  rows: { key: string; cells: React.ReactNode[] }[];
  empty: string;
}) {
  if (rows.length === 0) {
    return <p className="p-3 text-sm text-muted-foreground sm:p-4">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b bg-muted/30 text-left text-xs text-muted-foreground">
            {head.map((h) => (
              <th key={h} className="whitespace-nowrap px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.key}>
              {r.cells.map((c, i) => (
                <td key={i} className="px-3 py-2 first:whitespace-nowrap">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RelationsBody({
  clanId,
  off,
  focal,
  report,
  Person,
}: {
  clanId: string;
  off: number;
  focal: RelPerson;
  report: RelationsReport;
  Person: (props: { p: RelPerson; children?: string }) => React.ReactElement;
}) {
  const { line, siblings, fatherSiblings, motherSiblings, rows, summary } =
    report;
  const spouses = report.spouses;
  const gen = report.generation;

  return (
    <div className="space-y-3">
      <SectionCard
        id="rel-info"
        icon={<IconUser />}
        title={focal.full_name}
        description={t`Xem người này thuộc đời thứ mấy, sinh năm nào và quê ở đâu.`}
        bodyClassName="p-0"
        footer={
          <Link
            to={`/clans/${clanId}/people/${focal.id}`}
            className="shrink-0 text-sm text-primary hover:underline"
          >
            {t`Mở hồ sơ →`}
          </Link>
        }
      >
        {/* Cùng kiểu bảng với phần Con cháu: tiêu đề cột nhỏ, một hàng thông tin. */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b bg-muted/30 text-left text-xs text-muted-foreground">
                <th className="whitespace-nowrap px-3 py-2 font-medium">{t`Đời`}</th>
                <th className="whitespace-nowrap px-3 py-2 font-medium">
                  {t`Giới tính`}
                </th>
                <th className="whitespace-nowrap px-3 py-2 font-medium">
                  Sinh
                </th>
                <th className="whitespace-nowrap px-3 py-2 font-medium">{t`Mất`}</th>
                <th className="whitespace-nowrap px-3 py-2 font-medium">
                  {t`Hưởng thọ`}
                </th>
                <th className="whitespace-nowrap px-3 py-2 font-medium">
                  {t`Quê quán`}
                </th>
                <th className="whitespace-nowrap px-3 py-2 font-medium">
                  {t`Nơi an táng`}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="whitespace-nowrap px-3 py-2">
                  {gen !== null ? gen : "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  {focal.gender === "M" ? t`Nam` : t`Nữ`}
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  {yearOf(focal.birth_date) || "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  {focal.death_date
                    ? yearOf(focal.death_date)
                    : focal.is_living
                      ? "—"
                      : t`đã mất`}
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  {focal.lifespan_years ? t`${focal.lifespan_years} tuổi` : "—"}
                </td>
                <td className="px-3 py-2">{focal.birth_place || "—"}</td>
                <td className="px-3 py-2">{focal.burial_place || "—"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        id="rel-ancestors"
        icon={<IconTree />}
        title={t`Tổ tiên (dòng cha) (${line.length + (report.mother ? 1 : 0)})`}
        description={t`Xem mẹ và các đời bên cha, cùng năm sinh, năm mất và quê quán.`}
        bodyClassName="p-0"
      >
        <RelTable
          head={[t`Quan hệ`, t`Họ tên`, t`Sinh`, t`Mất`, t`Quê quán`]}
          empty={t`Chưa ghi nhận cha mẹ.`}
          rows={[
            ...line.map((a, i) => ({
              key: a.id,
              cells: [
                ancestorLabel(i + 1),
                <Person key="n" p={a} />,
                ...personCells(a),
              ],
            })),
            ...(report.mother
              ? [
                  {
                    key: report.mother.id,
                    cells: [
                      t`Mẹ`,
                      <Person key="n" p={report.mother} />,
                      ...personCells(report.mother),
                    ],
                  },
                ]
              : []),
          ]}
        />
      </SectionCard>

      <SectionCard
        id="rel-spouses"
        icon={<IconUsers />}
        title={t`Vợ / chồng (${spouses.length})`}
        description={t`Xem tên, năm sinh, năm mất và quê quán của vợ hoặc chồng.`}
        bodyClassName="p-0"
      >
        <RelTable
          head={[t`Họ tên`, t`Sinh`, t`Mất`, t`Quê quán`]}
          empty={t`Chưa ghi nhận vợ/chồng.`}
          rows={spouses.map((sp) => ({
            key: sp.id,
            cells: [<Person key="n" p={sp} />, ...personCells(sp)],
          }))}
        />
      </SectionCard>

      <SectionCard
        id="rel-siblings"
        icon={<IconUsers />}
        title={t`Anh chị em (${siblings.length})`}
        description={t`Xem tên, năm sinh, năm mất và quê quán của anh chị em.`}
        bodyClassName="p-0"
      >
        <RelTable
          head={[t`Họ tên`, t`Giới tính`, t`Sinh`, t`Mất`, t`Quê quán`]}
          empty={t`Không có anh chị em được ghi nhận.`}
          rows={siblings.map((sb) => ({
            key: sb.id,
            cells: [
              <Person key="n" p={sb} />,
              sb.gender === "M" ? t`Nam` : t`Nữ`,
              ...personCells(sb),
            ],
          }))}
        />
      </SectionCard>

      <SectionCard
        id="rel-uncles"
        icon={<IconUsers />}
        title={t`Bác, chú, cô, cậu, dì (${fatherSiblings.length + motherSiblings.length})`}
        description={t`Xem anh chị em của cha mẹ và biết từng người thuộc bên nội hay bên ngoại.`}
        bodyClassName="p-0"
      >
        <RelTable
          head={[t`Bên`, t`Họ tên`, t`Giới tính`, t`Sinh`, t`Mất`, t`Quê quán`]}
          empty={t`Chưa ghi nhận anh chị em của cha mẹ.`}
          rows={[
            ...fatherSiblings.map((u) => ({
              key: `f-${u.id}`,
              cells: [
                t`Bên cha`,
                <Person key="n" p={u} />,
                u.gender === "M" ? t`Nam` : t`Nữ`,
                ...personCells(u),
              ],
            })),
            ...motherSiblings.map((u) => ({
              key: `m-${u.id}`,
              cells: [
                t`Bên mẹ`,
                <Person key="n" p={u} />,
                u.gender === "M" ? t`Nam` : t`Nữ`,
                ...personCells(u),
              ],
            })),
          ]}
        />
      </SectionCard>

      <SectionCard
        id="rel-descendants"
        icon={<IconTree />}
        title={t`Con cháu (${rows.length})`}
        description={t`Xem con cháu theo từng đời và biết cha mẹ của từng người.`}
        bodyClassName="p-0"
      >
        {rows.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {t`Chưa ghi nhận con cháu.`}
          </p>
        ) : (
          <>
            <p className="border-b px-3 py-2 text-sm text-muted-foreground sm:px-4">
              <Trans>Có {summary}.</Trans>
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/30 text-left text-xs text-muted-foreground">
                    <th className="whitespace-nowrap px-3 py-2 font-medium">
                      {t`Đời`}
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">
                      {t`Họ tên`}
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">
                      {t`Năm sinh`}
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">
                      {t`Vợ / chồng`}
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">
                      {t`Quê quán`}
                    </th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">
                      {t`Bố / Mẹ`}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r, i) => {
                    const newLevel = i === 0 || rows[i - 1].level !== r.level;
                    return (
                      <tr
                        key={r.person.id}
                        className={newLevel ? "border-t-2 border-border" : ""}
                      >
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                          {r.person.generation !== null
                            ? r.person.generation - off
                            : "—"}
                          {newLevel && r.level <= 4 && (
                            <span className="ml-1 text-xs">
                              ({levelName(r.level)})
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <Person p={r.person} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {yearOf(r.person.birth_date) || "—"}
                        </td>
                        <td className="px-3 py-2">
                          {r.spouses.length === 0
                            ? "—"
                            : r.spouses.map((s) => (
                                <div key={s.id}>
                                  <Person p={s} />
                                  {yearOf(s.birth_date) && (
                                    <span className="text-muted-foreground">
                                      {" "}
                                      · {yearOf(s.birth_date)}
                                    </span>
                                  )}
                                </div>
                              ))}
                        </td>
                        <td className="px-3 py-2">
                          {r.person.birth_place ??
                            r.spouses.map((s) => s.birth_place).find(Boolean) ??
                            "—"}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {[r.father?.full_name, r.mother?.full_name]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
