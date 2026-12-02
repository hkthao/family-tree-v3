import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABEL,
  dayHeading,
  defaultAnchor,
  defaultTitle,
  KIND_LABEL,
  OCCASION_KINDS,
  OCCASION_TEMPLATES,
  REGION_LABEL,
  templateItems,
  type OccasionKind,
  type Region,
} from "@/lib/occasions/templates";

import { t } from "@lingui/core/macro";

export interface CreateValues {
  kind: OccasionKind;
  region: Region | null;
  anchorDate: string;
  title: string;
  includeIdx: number[];
}

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Gợi ý ngày chính sắp tới: dịp năm nay nếu chưa qua, không thì năm sau. */
function suggestAnchor(kind: OccasionKind): string {
  const y = new Date().getFullYear();
  const today = todayIso();
  for (const yr of [y, y + 1]) {
    const a = defaultAnchor(kind, yr);
    if (a && a >= today) return a;
  }
  return today;
}

/** Tạo lịch từ mẫu: ① chọn dịp ② chọn miền (nếu có) ③ ngày chính + tên ④ bỏ tick việc không cần → Tạo. Mọi việc tick sẵn. */
export function OccasionCreate({
  busy,
  onCreate,
  onCancel,
}: {
  busy?: boolean;
  onCreate: (v: CreateValues) => void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<OccasionKind>("tet");
  const [region, setRegion] = useState<Region>("bac");
  const [anchor, setAnchor] = useState(() => suggestAnchor("tet"));
  const [title, setTitle] = useState(() =>
    defaultTitle("tet", Number(suggestAnchor("tet").slice(0, 4))),
  );
  const [off, setOff] = useState<Set<number>>(new Set());

  const tpl = OCCASION_TEMPLATES[kind];
  const reg = tpl.regional ? region : null;
  const items = useMemo(() => templateItems(kind, reg), [kind, reg]);

  function pickKind(k: OccasionKind) {
    setKind(k);
    const a = suggestAnchor(k);
    setAnchor(a);
    setTitle(defaultTitle(k, Number(a.slice(0, 4))));
    setOff(new Set());
  }

  // Nhóm theo ngày để dễ soát.
  const groups = useMemo(() => {
    const m = new Map<number, number[]>();
    items.forEach((it, idx) => {
      m.set(it.offset, [...(m.get(it.offset) ?? []), idx]);
    });
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [items]);

  const chosen = items.map((_, k) => k).filter((k) => !off.has(k));
  const valid = !!anchor && title.trim().length > 0;

  const chip = (active: boolean) =>
    cn(
      "min-h-10 rounded-full border px-4 text-sm font-medium",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "bg-card hover:border-primary",
    );

  return (
    <div className="space-y-5 rounded-lg border bg-card p-4">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">{t`1. Chọn dịp`}</h2>
        <div className="flex flex-wrap gap-2">
          {OCCASION_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => pickKind(k)}
              className={chip(kind === k)}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      {tpl.regional && (
        <div className="space-y-2">
          <h2 className="text-lg font-semibold">{t`2. Chọn miền`}</h2>
          <p className="text-sm text-muted-foreground">
            {t`Quyết định món cúng, hoa, tục lệ trong mẫu. Sửa tuỳ ý sau.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(REGION_LABEL) as Region[]).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={region === r}
                onClick={() => {
                  setRegion(r);
                  setOff(new Set());
                }}
                className={chip(region === r)}
              >
                {REGION_LABEL[r]}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">
          {tpl.regional ? t`3. Ngày & tên lịch` : t`2. Ngày & tên lịch`}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="oc-anchor">
              {kind === "tet" ? t`Ngày mùng 1 (dương lịch)` : t`Ngày chính`}
            </Label>
            <DatePicker
              id="oc-anchor"
              value={anchor}
              onChange={(iso) => iso && setAnchor(iso)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="oc-title">{t`Tên lịch`}</Label>
            <Input
              id="oc-title"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
        </div>
      </div>

      {items.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-lg font-semibold">
            {t`Việc trong mẫu`}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              {t`(${chosen.length}/${items.length} việc, bỏ tick việc không cần)`}
            </span>
          </h2>
          <div className="space-y-3 rounded-lg border p-3 sm:max-h-[28rem] sm:overflow-y-auto">
            {groups.map(([offset, idxs]) => (
              <div key={offset}>
                <div className="mb-1 text-sm font-semibold text-primary">
                  {anchor ? dayHeading(kind, anchor, offset) : offset}
                </div>
                <ul className="space-y-1">
                  {idxs.map((k) => {
                    const it = items[k];
                    return (
                      <li key={k}>
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-md px-1 py-1 text-sm hover:bg-muted/50">
                          <input
                            type="checkbox"
                            checked={!off.has(k)}
                            onChange={(e) => {
                              const n = new Set(off);
                              if (e.target.checked) n.delete(k);
                              else n.add(k);
                              setOff(n);
                            }}
                            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
                          />
                          <span className="min-w-0">
                            {it.time && (
                              <span className="mr-1.5 font-medium text-muted-foreground">
                                {it.time}
                              </span>
                            )}
                            {it.title}
                            <span className="ml-1.5 text-xs text-muted-foreground">
                              · {CATEGORY_LABEL[it.category]}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="px-3 text-sm"
          onClick={onCancel}
        >
          {t`Huỷ`}
        </Button>
        <Button
          type="button"
          size="sm"
          className="px-3 text-sm"
          disabled={!valid || busy}
          onClick={() =>
            onCreate({
              kind,
              region: reg,
              anchorDate: anchor,
              title: title.trim(),
              includeIdx: chosen,
            })
          }
        >
          {busy ? t`Đang tạo…` : t`Tạo lịch`}
        </Button>
      </div>
    </div>
  );
}
