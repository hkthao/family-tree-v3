import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Navigate, useSearchParams } from "react-router-dom";

import { FilterableSelect } from "@/components/FilterableSelect";
import { IconSwap, IconUser, IconX } from "@/components/icons";
import { KinshipPathCard } from "@/components/KinshipPathCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { cn } from "@/lib/utils";
import { computeKinship, type KinshipKind } from "@/lib/kinship";
import { extendedTerms, type ExtendedTerms } from "@/lib/kinshipExtended";
import { kinshipPath } from "@/lib/kinshipPath";
import { regionalTerm, type KinshipRegion } from "@/lib/kinshipRegion";
import { queryKeys } from "@/lib/queries/keys";
import {
  getKinshipIndex,
  type KinshipIndexPerson,
} from "@/lib/queries/kinship";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";

/**
 * "Máy tính xưng hô" — giờ là MỘT CHẾ ĐỘ của trang Danh bạ (nút gạt
 * "Danh bạ | Xưng hô"). `KinshipContent` là phần tái dùng nhúng vào
 * People.tsx. Chọn hai người → tính cách xưng hô theo truyền thống Việt.
 *
 * Deep-link ?a=&b= pre-fill hai ô chọn (nút "Xem xưng hô" ở PersonDetail).
 * Route cũ /kinship chuyển hướng sang /people?view=kinship (giữ link cũ).
 */
export function KinshipContent({
  clanId,
  userId,
}: {
  clanId: string;
  userId: string;
}) {
  const { clan } = useClanContext();
  const isMember = effectiveRole(clan) !== null;
  const [params, setParams] = useSearchParams();
  const aId = params.get("a") ?? "";
  const bId = params.get("b") ?? "";

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.kinshipIndex(clanId, userId),
    queryFn: () => getKinshipIndex(clanId),
    enabled: !!userId && isMember,
    staleTime: 5 * 60_000,
  });

  function setPick(slot: "a" | "b", id: string) {
    const next = new URLSearchParams(params);
    if (id) next.set(slot, id);
    else next.delete(slot);
    setParams(next, { replace: true });
  }

  const result = useMemo(() => {
    if (!data || !aId || !bId) return null;
    return computeKinship(aId, bId, data.byId);
  }, [data, aId, bId]);

  const path = useMemo(() => {
    if (!data || !aId || !bId) return null;
    return kinshipPath(aId, bId, data.byId);
  }, [data, aId, bId]);

  const personA = aId ? (data?.byId.get(aId) ?? null) : null;
  const personB = bId ? (data?.byId.get(bId) ?? null) : null;

  const options = useMemo(
    () => (data?.ordered ?? []).map((p) => ({ value: p.id, label: nameOf(p) })),
    [data],
  );

  function clearPicks() {
    const next = new URLSearchParams(params);
    next.delete("a");
    next.delete("b");
    setParams(next, { replace: true });
  }

  function swap() {
    const next = new URLSearchParams(params);
    if (bId) next.set("a", bId);
    else next.delete("a");
    if (aId) next.set("b", aId);
    else next.delete("b");
    setParams(next, { replace: true });
  }

  if (!isMember) {
    return (
      <p className="text-sm text-muted-foreground">
        {t`Bạn cần là thành viên dòng họ để tra cứu xưng hô.`}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t`Chọn hai người trong họ để xem cách xưng hô theo truyền thống Việt.`}
      </p>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}

      {isLoading && (
        <p className="text-muted-foreground">{t`Đang tải danh bạ…`}</p>
      )}

      {data && (
        <Card collapsible={false}>
          <CardHeader>
            <CardTitle>{t`Chọn hai người`}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <PersonField
              step={1}
              label={t`1. Chọn người thứ nhất (A)`}
              placeholder={t`Chọn người thứ nhất`}
              person={personA}
              options={options}
              value={aId}
              onChange={(id) => setPick("a", id)}
            />
            <PersonField
              step={2}
              label={t`2. Chọn người thứ hai (B)`}
              placeholder={t`Chọn người thứ hai`}
              person={personB}
              options={options}
              value={bId}
              onChange={(id) => setPick("b", id)}
            />
          </CardContent>
          <CardFooter className="justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={clearPicks}
              disabled={!aId && !bId}
            >
              <IconX className="mr-1.5 h-4 w-4" />
              {t`Chọn lại`}
            </Button>
            <Button type="button" onClick={swap} disabled={!aId && !bId}>
              <IconSwap className="mr-1.5 h-4 w-4" />
              {t`Đổi chỗ`}
            </Button>
          </CardFooter>
        </Card>
      )}

      {result && personA && personB ? (
        <Card collapsible={false} role="region" aria-label={t`Kết quả`}>
          <CardHeader>
            <CardTitle>{t`Kết quả`}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {result.kind === "same" ? (
              <p className="text-muted-foreground">{t`Cùng một người.`}</p>
            ) : result.kind === "unrelated" ? (
              <Alert>
                <AlertDescription>{result.reason}</AlertDescription>
              </Alert>
            ) : (
              <KinshipResult
                nameA={nameOf(personA)}
                nameB={nameOf(personB)}
                aCallsB={result.aCallsB}
                bCallsA={result.bCallsA}
                reason={result.reason}
                kind={result.kind}
              />
            )}
          </CardContent>
        </Card>
      ) : (
        data && (
          <p className="rounded-xl border border-dashed px-4 py-4 text-center text-sm text-muted-foreground">
            {t`Chọn đủ hai người để xem kết quả.`}
          </p>
        )
      )}

      {result && path && <KinshipPathCard steps={path} />}
    </div>
  );
}

/** Route cũ /kinship → chuyển sang chế độ xưng hô của trang Danh bạ. */
export default function Kinship() {
  const { clan } = useClanContext();
  return <Navigate to={`/clans/${clan.id}/people?view=kinship`} replace />;
}

// ─── Sub-components ──────────────────────────────────────────────

/** Tên kèm đời trong ngoặc; người chưa có đời thì dùng năm sinh để phân biệt. */
function nameOf(p: KinshipIndexPerson): string {
  const { full_name, generation, birth_year } = p;
  if (generation) return t`${full_name} (Đời ${generation})`;
  return birth_year ? `${full_name} (${birth_year})` : full_name;
}

/** Một bước chọn người: số thứ tự + ô chọn có lọc; chọn rồi thì viền nổi, tên kèm đời trong ngoặc. */
function PersonField({
  step,
  label,
  placeholder,
  person,
  options,
  value,
  onChange,
}: {
  step: 1 | 2;
  label: string;
  placeholder: string;
  person: KinshipIndexPerson | null;
  options: { value: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex items-start gap-2">
      <span
        aria-hidden="true"
        className={`mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
          person
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground"
        }`}
      >
        {step}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <FilterableSelect
          aria-label={label}
          icon={<IconUser />}
          value={value}
          onChange={onChange}
          options={options}
          emptyLabel={placeholder}
          filterLabel={t`Tìm theo tên (không cần dấu)`}
          required
          className={cn(
            // Tên dài (kèm đời) được xuống dòng thay vì cắt cụt.
            "h-auto min-h-10 text-sm [&>span]:whitespace-normal",
            person && "border-primary font-semibold",
          )}
        />
      </div>
    </div>
  );
}

/** Kết quả: hai thẻ "ai gọi ai là gì", mỗi thẻ gom sẵn cách nói ba miền và cách gọi khác. */
function KinshipResult({
  nameA,
  nameB,
  aCallsB,
  bCallsA,
  reason,
  kind,
}: {
  kind: KinshipKind;
  nameA: string;
  nameB: string;
  aCallsB: string;
  bCallsA: string;
  reason: string;
}) {
  const hasForeign = [aCallsB, bCallsA].some((term) => {
    const x = extendedTerms(term, kind);
    return x.tieu || x.khmer;
  });
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        <CallCard from={nameA} to={nameB} term={aCallsB} kind={kind} />
        <CallCard from={nameB} to={nameA} term={bCallsA} kind={kind} />
      </div>
      <p className="rounded-md bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        <Trans>Vì sao: {reason}</Trans>
      </p>
      {hasForeign && (
        <p className="text-xs text-muted-foreground">
          {t`Tiếng Tiều và Khmer là phiên âm tham khảo, mỗi nhà có thể gọi khác.`}
        </p>
      )}
    </>
  );
}

function CallCard({
  from,
  to,
  term,
  kind,
}: {
  from: string;
  to: string;
  term: string;
  kind: KinshipKind;
}) {
  const regions: [KinshipRegion, string][] = [
    ["bac", t`Miền Bắc`],
    ["trung", t`Miền Trung`],
    ["nam", t`Miền Nam`],
  ];
  const words = regions.map(
    ([id, label]) => [label, regionalTerm(term, id)] as const,
  );
  const same = words.every(([, word]) => word === words[0][1]);
  const other = extendedTerms(term, kind);
  const others: [keyof ExtendedTerms, string][] = [
    ["hanViet", t`Hán–Việt`],
    ["khauNgu", t`Khẩu ngữ`],
    ["tieu", t`Tiếng Hoa (Tiều)`],
    ["khmer", t`Tiếng Khmer`],
  ];
  const rows = others.filter(([key]) => other[key]);
  return (
    <section className="flex flex-col gap-3 rounded-xl border p-4">
      <div>
        <p className="text-sm text-muted-foreground">
          <Trans>
            <strong className="text-foreground">{from}</strong> gọi{" "}
            <strong className="text-foreground">{to}</strong> là
          </Trans>
        </p>
        <p className="mt-1 text-3xl font-bold text-primary first-letter:uppercase">
          {same ? words[0][1] : term}
        </p>
      </div>
      {same ? (
        <p className="text-sm text-muted-foreground">{t`Ba miền gọi giống nhau.`}</p>
      ) : (
        <dl className="grid grid-cols-3 gap-2 text-center">
          {words.map(([label, word]) => (
            <div key={label} className="rounded-md bg-muted/50 px-1 py-1.5">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-semibold first-letter:uppercase">{word}</dd>
            </div>
          ))}
        </dl>
      )}
      {rows.length > 0 && (
        <div className="border-t pt-2">
          <p className="text-sm font-medium">{t`Cách gọi khác`}</p>
          <dl className="mt-1 space-y-1 text-sm">
            {rows.map(([key, label]) => (
              <div key={key} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right font-semibold first-letter:uppercase">
                  {other[key]}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
