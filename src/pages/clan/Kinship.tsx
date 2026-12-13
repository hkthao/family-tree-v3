import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Navigate, useSearchParams } from "react-router-dom";

import { FilterableSelect } from "@/components/FilterableSelect";
import { IconSwap, IconUser, IconX } from "@/components/icons";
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
import { computeKinship } from "@/lib/kinship";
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
              <ResultByRegion
                nameA={nameOf(personA)}
                nameB={nameOf(personB)}
                aCallsB={result.aCallsB}
                bCallsA={result.bCallsA}
                reason={result.reason}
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

/** Kết quả in sẵn cả ba miền, kèm cách đọc bảng. */
function ResultByRegion({
  nameA,
  nameB,
  aCallsB,
  bCallsA,
  reason,
}: {
  nameA: string;
  nameB: string;
  aCallsB: string;
  bCallsA: string;
  reason: string;
}) {
  const regions: [KinshipRegion, string][] = [
    ["bac", t`Miền Bắc`],
    ["trung", t`Miền Trung`],
    ["nam", t`Miền Nam`],
  ];
  const example = regionalTerm(aCallsB, "bac");
  return (
    <>
      <dl className="space-y-0.5">
        <div className="flex gap-2">
          <dt className="w-6 shrink-0 font-semibold text-primary">A</dt>
          <dd className="font-medium">{nameA}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-6 shrink-0 font-semibold text-primary">B</dt>
          <dd className="font-medium">{nameB}</dd>
        </div>
      </dl>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b text-sm text-muted-foreground">
            <th className="py-2 pr-2 font-medium">{t`Miền`}</th>
            <th className="py-2 pr-2 font-medium">{t`A gọi B là`}</th>
            <th className="py-2 font-medium">{t`B gọi A là`}</th>
          </tr>
        </thead>
        <tbody>
          {regions.map(([id, label]) => (
            <tr key={id} className="border-b last:border-0">
              <th scope="row" className="py-2.5 pr-2 text-sm font-medium">
                {label}
              </th>
              <td className="py-2.5 pr-2 text-xl font-semibold text-primary">
                {regionalTerm(aCallsB, id)}
              </td>
              <td className="py-2.5 text-xl font-semibold text-primary">
                {regionalTerm(bCallsA, id)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="space-y-1 rounded-md bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">{t`Cách đọc kết quả`}</p>
        <ol className="list-decimal space-y-0.5 pl-5">
          <li>{t`Chọn hàng theo cách nói của gia đình bạn: Bắc, Trung hoặc Nam.`}</li>
          <li>{t`Cột “A gọi B là” là từ người A dùng để gọi người B.`}</li>
          <li>{t`Cột “B gọi A là” là từ người B dùng để gọi lại người A.`}</li>
        </ol>
        <p>
          <Trans>
            Ví dụ: {nameA} gọi {nameB} là “{example}”.
          </Trans>
        </p>
        <p>
          <Trans>Lý do: {reason}</Trans>
        </p>
      </div>
    </>
  );
}
