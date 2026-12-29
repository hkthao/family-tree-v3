import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";

import { FilterableSelect } from "@/components/FilterableSelect";
import { IconSwap, IconUser, IconUsers, IconX, IconChevronDown } from "@/components/icons";
import { KinshipPathCard } from "@/components/KinshipPathCard";
import { LoadingState } from "@/components/LoadingState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { KinshipKind } from "@/lib/kinship";
import { extendedTerms, type ExtendedTerms } from "@/lib/kinshipExtended";
import type { PathStep } from "@/lib/kinshipPath";
import { regionalTerm, type KinshipRegion } from "@/lib/kinshipRegion";
import { cn } from "@/lib/utils";
import type { KinshipIndexPerson } from "@/lib/queries/kinship";

export interface KinshipAnswer {
  kind: KinshipKind;
  aCallsB: string;
  bCallsA: string;
  reason: string;
}

export function KinshipTab({
  loading,
  error,
  people,
  personA,
  personB,
  answer,
  path,
  onPick,
  onClear,
  onSwap,
}: {
  loading: boolean;
  error: Error | null;
  people: KinshipIndexPerson[] | null;
  personA: KinshipIndexPerson | null;
  personB: KinshipIndexPerson | null;
  answer: KinshipAnswer | null;
  path: PathStep[] | null;
  onPick: (slot: "a" | "b", id: string) => void;
  onClear: () => void;
  onSwap: () => void;
}) {
  const options = (people ?? []).map((p) => ({
    value: p.id,
    label: p.full_name,
    description: [p.birth_year && p.death_year ? `${p.birth_year}–${p.death_year}` : p.birth_year ? `sinh ${p.birth_year}` : p.death_year ? `?–${p.death_year}` : "", p.is_root ? t`Thuỷ tổ` : "", p.generation != null ? t`Đời ${p.generation}` : ""]
      .filter(Boolean)
      .join(" · "),
  }));
  const aId = personA?.id ?? "";
  const bId = personB?.id ?? "";

  if (loading) return <LoadingState label={t`Đang tải danh bạ…`} className="py-2" />;
  if (error) return <Alert variant="destructive"><AlertDescription>{error.message || t`Không tải được danh bạ.`}</AlertDescription></Alert>;
  if (people && people.length === 0) {
    return <EmptyState title={t`Chưa có người trong gia phả`} description={t`Thêm thành viên vào danh bạ rồi quay lại tra cứu xưng hô.`} />;
  }

  return (
    <div className="space-y-3">
      {people && <Card collapsible={false} className="overflow-visible border-0 bg-card shadow-none">
        <CardContent className="space-y-2 p-3 sm:p-4">
          <PersonField step={1} label={t`Chọn người thứ nhất`} person={personA} options={options} value={aId} onChange={(id) => onPick("a", id)} />
          <PersonField step={2} label={t`Chọn người thứ hai`} person={personB} options={options} value={bId} onChange={(id) => onPick("b", id)} />
        </CardContent>
        <div className="flex justify-end gap-2 border-t px-3 py-2.5 sm:px-4">
          <Button type="button" variant="outline" className="whitespace-nowrap px-3 sm:px-4" onClick={onClear} disabled={!aId && !bId}>
            <IconX className="h-4 w-4" />{t`Chọn lại`}
          </Button>
          <Button type="button" className="whitespace-nowrap px-3 sm:px-4" onClick={onSwap} disabled={!aId && !bId}>
            <IconSwap className="h-4 w-4" />{t`Đổi chỗ`}
          </Button>
        </div>
      </Card>}

      {answer?.kind === "same" ? (
        <EmptyState title={t`Cùng một người`} description={t`Chọn một người khác để so.`} />
      ) : answer?.kind === "unrelated" ? (
        <EmptyState title={t`Không tìm thấy quan hệ`} description={answer.reason || t`Hai người chưa được nối trong gia phả.`} />
      ) : answer && personA && personB ? (
        <>
          <div role="region" aria-label={t`Kết quả`} className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
            <CallCard from={personName(personA)} to={personName(personB)} term={answer.aCallsB} kind={answer.kind} />
            <CallCard from={personName(personB)} to={personName(personA)} term={answer.bCallsA} kind={answer.kind} />
          </div>
          {path && <KinshipPathCard steps={path} />}
          <p className="px-1 text-sm text-muted-foreground"><Trans>Vì sao: {answer.reason}</Trans></p>
        </>
      ) : people ? (
        <p className="flex items-start gap-2 px-1 text-sm text-muted-foreground"><span aria-hidden="true">ⓘ</span>{t`Chọn đủ hai người để xem kết quả.`}</p>
      ) : null}
    </div>
  );
}

function personName(person: KinshipIndexPerson) {
  return person.full_name;
}

function PersonField({
  step, label, person, options, value, onChange,
}: {
  step: 1 | 2;
  label: string;
  person: KinshipIndexPerson | null;
  options: { value: string; label: string; description: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return <div className="flex min-w-0 items-center gap-2">
    <span aria-hidden="true" className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold", person ? "bg-primary text-primary-foreground" : "bg-soft text-primary")}>{step}</span>
    <FilterableSelect aria-label={label} icon={<IconUser />} value={value} onChange={onChange} options={options}
      emptyLabel={step === 1 ? t`Chọn người thứ nhất` : t`Chọn người thứ hai`}
      displayDescription={false} filterLabel={t`Tìm theo tên`} filterPlaceholder={t`Tìm theo tên`} required
      openClassName="border-primary"
      className="h-11 min-w-0 flex-1 rounded-full border-input bg-card text-base font-normal" />
  </div>;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <section className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-[18px] border bg-card px-4 py-5 text-center">
    <IconUsers className="h-7 w-7 text-muted-foreground" />
    <h2 className="font-serif text-lg font-bold">{title}</h2>
    <p className="text-sm text-muted-foreground">{description}</p>
  </section>;
}

function CallCard({ from, to, term, kind }: { from: string; to: string; term: string; kind: KinshipKind }) {
  const regions: [KinshipRegion, string][] = [["bac", t`Miền Bắc`], ["trung", t`Miền Trung`], ["nam", t`Miền Nam`]];
  const words = regions.map(([id, label]) => [label, regionalTerm(term, id)] as const);
  const same = words.every(([, word]) => word === words[0][1]);
  const other = extendedTerms(term, kind);
  const labels: [keyof ExtendedTerms, string][] = [["hanViet", t`Hán–Việt`], ["khauNgu", t`Khẩu ngữ`], ["tieu", t`Tiếng Hoa (Tiều)`], ["khmer", t`Tiếng Khmer`]];
  const rows = labels.filter(([key]) => other[key]);
  return <section className="overflow-hidden rounded-[18px] bg-card">
    <div className="space-y-2 px-3.5 py-3">
      <p className="text-base text-muted-foreground">{from} gọi {to} là</p>
      <p className="text-[32px] font-bold leading-tight text-primary first-letter:uppercase">{same ? words[0][1] : term}</p>
      {same ? <p className="text-sm text-muted-foreground">{t`Ba miền gọi giống nhau.`}</p> :
        <dl className="grid grid-cols-3 gap-1.5 text-center">{words.map(([label, word]) => <div key={label} className="rounded-xl bg-soft px-1 py-1.5"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-semibold">{word}</dd></div>)}</dl>}
    </div>
    {rows.length > 0 && <details open className="border-t">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-3.5 font-medium [&::-webkit-details-marker]:hidden">{t`Cách gọi khác`}<IconChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform [details[open]_&]:rotate-180" /></summary>
      <dl className="space-y-1 px-3.5 pb-2 text-sm">{rows.map(([key, label]) => <div key={key} className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="text-right font-semibold">{other[key]}</dd></div>)}</dl>
      {rows.some(([key]) => key === "tieu" || key === "khmer") && <p className="border-t px-3.5 py-2 text-xs text-muted-foreground">{t`Tiếng Tiều và Khmer là phiên âm tham khảo, mỗi nhà có thể gọi khác.`}</p>}
    </details>}
  </section>;
}
