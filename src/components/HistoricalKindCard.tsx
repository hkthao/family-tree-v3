import { FilterableSelect } from "@/components/FilterableSelect";
import { FormSection } from "@/components/form/FormSection";
import { SelectRow } from "@/components/form/SelectRow";
import { IconScroll, IconUsers } from "@/components/icons";
import { useEffect, useState } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { UpdateClanInput } from "@/lib/queries/clan-update";
import {
  HISTORICAL_CATEGORY_LABEL,
  type HistoricalCategory,
} from "@/lib/queries/historical";

import { t } from "@lingui/core/macro";

/** Đánh dấu dòng họ lịch sử (vua chúa, quý tộc, quan lại…: có trích dẫn nguồn, trang Hồ sơ lịch sử). Chỉ quản trị hệ thống thấy. */
export function HistoricalKindCard({
  clan,
  onDraftChange,
  resetVersion = 0,
}: {
  clan: {
    id: string;
    kind: "family" | "historical";
    historical_category: HistoricalCategory | null;
  };
  onDraftChange?: (patch: Partial<UpdateClanInput>) => void;
  resetVersion?: number;
}) {
  const [kind, setKind] = useState<"family" | "historical">(clan.kind);
  const [category, setCategory] = useState<HistoricalCategory | "">(
    clan.historical_category ?? "",
  );
  useEffect(() => {
    setKind(clan.kind);
    setCategory(clan.historical_category ?? "");
  }, [clan.id, clan.kind, clan.historical_category, resetVersion]);
  const dirty =
    kind !== clan.kind ||
    (kind === "historical" ? category || null : null) !== clan.historical_category;
  useEffect(() => {
    // Về dòng họ thường thì phải xoá phân loại (ràng buộc DB).
    onDraftChange?.(dirty ? { kind, historical_category: kind === "historical" ? category || null : null } : {});
  }, [kind, category, dirty, onDraftChange]);
  return (
    <Card>
      <CardHeader className="sm:px-4">
        <CardTitle>{t`Loại dòng họ (quản trị hệ thống)`}</CardTitle>
        <CardDescription>
          {t`Chỉ quản trị hệ thống thấy mục này. Dòng họ lịch sử (vua chúa, quý tộc, quan lại…) có trích dẫn nguồn và trang hồ sơ lịch sử; dòng họ thường thì không.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="sm:px-4">
        <FormSection>
          <SelectRow id="clan-kind" label={t`Loại`} aria-label={t`Loại dòng họ`} icon={<IconUsers />} value={kind}
            onChange={(e) => setKind(e.target.value as "family" | "historical")}>
            <option value="family">{t`Dòng họ thường`}</option>
            <option value="historical">{t`Dòng họ lịch sử`}</option>
          </SelectRow>
          {kind === "historical" && (
            <FilterableSelect id="clan-historical-category" variant="row" required icon={<IconScroll />}
              label={t`Phân loại lịch sử`} filterLabel={t`Phân loại dòng họ lịch sử`} emptyLabel={t`Chưa phân loại`}
              value={category || "none"}
              onChange={(v) => setCategory(v === "none" ? "" : (v as HistoricalCategory))}
              options={[
                { value: "none", label: t`Chưa phân loại` },
                ...(Object.keys(HISTORICAL_CATEGORY_LABEL) as HistoricalCategory[]).map((k) => ({ value: k, label: HISTORICAL_CATEGORY_LABEL[k] })),
              ]} />
          )}
        </FormSection>
      </CardContent>
    </Card>
  );
}
