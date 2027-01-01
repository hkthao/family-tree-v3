import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Pagination } from "@/components/Pagination";

import { IconChevronDown, IconChevronUp, IconTree, IconUsers } from "@/components/icons";
import type { RelationsReport, RelPerson } from "@/lib/relations";
import { ancestorLabel, deathLabel, yearOf } from "@/lib/relations";
import { t } from "@lingui/core/macro";

function RelationRow({ children, badge, onClick, testId }: { children: ReactNode; badge?: string; onClick?: () => void; testId?: string }) {
  return (
      <div role="button" tabIndex={0} data-testid={testId} onClick={onClick} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onClick?.(); } }} className="relative flex min-h-14 w-full cursor-pointer items-center gap-2 px-3.5 py-2 text-left text-foreground hover:bg-hover">
      <span className="absolute left-3.5 right-3.5 top-0 border-t border-border" />
      <span className="min-w-0 flex-1">{children}</span>
      {badge && <span className="shrink-0 rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-primary">{badge}</span>}
      <span aria-hidden="true" className="text-muted-foreground">›</span>
    </div>
  );
}

function RelationGroup({ title, count, empty, children, icon }: { title: string; count: number; empty: string; children?: ReactNode; icon: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="overflow-hidden rounded-[18px] bg-card shadow-sm" data-testid={`relation-group-${title}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="flex min-h-12 w-full items-center justify-between gap-3 px-3.5 text-left font-semibold">
        <span className="flex min-w-0 items-center gap-2">{icon}<span>{title} ({count} {t`người`})</span></span>
        {open ? <IconChevronUp className="size-4 shrink-0 text-muted-foreground" /> : <IconChevronDown className="size-4 shrink-0 text-muted-foreground" />}
      </button>
      {open && (count ? <div>{children}</div> : <p className="border-t border-border px-3.5 py-3 text-sm text-muted-foreground">{empty}</p>)}
    </section>
  );
}

const DESCENDANT_PAGE_SIZES = [10, 20, 50] as const;

/** Con cháu có thể vài chục tới hàng trăm người: chia trang. Đặt `key` theo người đang xem để về trang đầu. */
function PagedRows<T>({ rows, children }: { rows: T[]; children: (row: T) => ReactNode }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DESCENDANT_PAGE_SIZES[0]);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  return (
    <>
      {rows.slice((current - 1) * pageSize, current * pageSize).map(children)}
      {rows.length > DESCENDANT_PAGE_SIZES[0] && (
        <div className="border-t border-border p-2.5">
          <Pagination page={current} totalPages={totalPages} total={rows.length} pageSize={pageSize} onPageChange={setPage}
            pageSizeOptions={DESCENDANT_PAGE_SIZES} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
        </div>
      )}
    </>
  );
}

function details(p: RelPerson) {
  const lifespan = [p.birth_date ? `${t`sinh`} ${yearOf(p.birth_date)}` : "", deathLabel(p) !== "—" ? deathLabel(p) : ""].filter(Boolean).join("–") || "—";
  return [lifespan, p.gender === "M" ? t`Nam` : p.gender === "F" ? t`Nữ` : "", p.birth_place || ""].filter(Boolean).join(" · ");
}

export function RelationsLookup({ clanId, focal, report, onSelect, off }: {
  clanId: string;
  focal: RelPerson;
  report: RelationsReport;
  onSelect: (id: string) => void;
  off: number;
}) {
  const ancestors = [...report.line.map((person, index) => ({ person, label: ancestorLabel(index + 1) })), ...(report.mother ? [{ person: report.mother, label: t`Mẹ` }] : [])];
  const relatives = report.fatherSiblings.length + report.motherSiblings.length;
  return (
    <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 lg:items-start" data-testid="relations-content">
      {/* Máy tính: con cháu thường đông nên đứng riêng cột phải. Cột trái (và điện thoại) xếp theo vai từ lớn đến
        nhỏ: tổ tiên, bác chú, anh chị em, vợ chồng. */}
      <div className="min-w-0 space-y-2">
      <section className="overflow-hidden rounded-[18px] border-t-4 border-primary bg-card px-3.5 pb-3 shadow-sm" data-testid="relation-person-card">
        <div className="flex min-h-[72px] items-center gap-3">
          <div aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-soft text-sm font-bold text-primary">{focal.full_name.split(/\s+/).map((part) => part[0]).slice(-2).join("")}</div>
          <div className="min-w-0 flex-1"><h2 className="truncate font-serif text-xl font-bold">{focal.full_name}</h2><p className="text-sm text-muted-foreground">{report.generation === null ? "—" : t`Đời ${report.generation}`} · {focal.gender === "M" ? t`Nam` : t`Nữ`}</p></div>
          <Link to={`/clans/${clanId}/people/${focal.id}`} aria-label={t`Mở hồ sơ`} className="grid min-h-11 min-w-11 place-items-center text-muted-foreground hover:text-primary">›</Link>
        </div>
        <div className="grid grid-cols-3 gap-2 border-t border-border pt-2 text-sm">
          <Info label={t`Năm sinh`} value={yearOf(focal.birth_date) || "—"} />
          <Info label={t`Mất`} value={deathLabel(focal)} />
          <Info label={t`Hưởng thọ`} value={focal.lifespan_years ? t`${focal.lifespan_years} tuổi` : "—"} />
          <Info label={t`Quê quán`} value={focal.birth_place || "—"} />
          <Info label={t`Nơi an táng`} value={focal.burial_place || "—"} />
        </div>
      </section>
        <RelationGroup title={t`Tổ tiên (dòng cha)`} count={ancestors.length} empty={t`Chưa ghi nhận cha mẹ.`} icon={<IconTree className="size-4 text-primary" />}>
          {ancestors.map(({ person, label }) => <RelationRow key={person.id} badge={label} onClick={() => onSelect(person.id)}><span className="block font-semibold">{person.full_name}</span><span className="block text-sm text-muted-foreground">{details(person)} · {t`Đời ${person.generation ?? "—"}`}</span></RelationRow>)}
        </RelationGroup>
        <RelationGroup title={t`Bác, chú, cô, cậu, dì`} count={relatives} empty={t`Chưa ghi nhận anh chị em của cha mẹ.`} icon={<IconUsers className="size-4 text-primary" />}>
          {[...report.fatherSiblings.map((person) => ({ person, side: t`Bên cha` })), ...report.motherSiblings.map((person) => ({ person, side: t`Bên mẹ` }))].map(({ person, side }) => <RelationRow key={`${side}-${person.id}`} badge={side} onClick={() => onSelect(person.id)}><span className="block font-semibold">{person.full_name}</span><span className="block text-sm text-muted-foreground">{details(person)} · {t`Đời ${person.generation ?? "—"}`}</span></RelationRow>)}
        </RelationGroup>
        <RelationGroup title={t`Anh chị em`} count={report.siblings.length} empty={t`Không có anh chị em được ghi nhận.`} icon={<IconUsers className="size-4 text-primary" />}>
          {report.siblings.map((person) => <RelationRow key={person.id} onClick={() => onSelect(person.id)}><span className="block font-semibold">{person.full_name}</span><span className="block text-sm text-muted-foreground">{details(person)} · {t`Đời ${person.generation ?? "—"}`}</span></RelationRow>)}
        </RelationGroup>
        <RelationGroup title={t`Vợ / chồng`} count={report.spouses.length} empty={t`Chưa ghi nhận vợ/chồng.`} icon={<IconUsers className="size-4 text-primary" />}>
          {report.spouses.map((person) => <RelationRow key={person.id} onClick={() => onSelect(person.id)}><span className="block font-semibold">{person.full_name}</span><span className="block text-sm text-muted-foreground">{details(person)} · {t`Đời ${person.generation ?? "—"}`}</span></RelationRow>)}
        </RelationGroup>
      </div>
      <div className="min-w-0">
        <RelationGroup title={t`Con cháu`} count={report.rows.length} empty={t`Chưa ghi nhận con cháu.`} icon={<IconTree className="size-4 text-primary" />}>
          <p className="px-3.5 pb-1 pt-2 text-sm text-muted-foreground">{t`Có ${report.summary}.`}</p>
          <PagedRows key={focal.id} rows={report.rows}>{(row) => <RelationRow key={row.person.id} badge={t`Đời ${row.person.generation === null ? "—" : row.person.generation - off}`} onClick={() => onSelect(row.person.id)}><span className="block font-semibold">{row.person.full_name}</span><span className="block text-sm text-muted-foreground">{details(row.person)}{row.spouses.length > 0 && <> · {t`Vợ / chồng`}: {row.spouses.map((s) => `${s.full_name}${s.birth_date ? ` (${yearOf(s.birth_date)})` : ""}${s.death_date ? `–${yearOf(s.death_date)}` : ""}`).join(", ")}</>}{(row.father || row.mother) && <> · {t`Bố / Mẹ`}: {[row.father?.full_name, row.mother?.full_name].filter(Boolean).join(" · ")}</>}</span></RelationRow>}</PagedRows>
        </RelationGroup>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><div className="text-xs text-muted-foreground">{label}</div><div className="truncate font-medium">{value}</div></div>;
}
