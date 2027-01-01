import { useQuery } from "@tanstack/react-query";
import { FormSection } from "@/components/form/FormSection";
import { RichSelect } from "@/components/ui/rich-select";
import { useMemo } from "react";

import { FormGroup } from "@/components/FormGroup";
import { IconSearch, IconX } from "@/components/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
import { useAuth } from "@/hooks/useAuth";
import type { KinshipPerson } from "@/lib/kinship";
import type { RelationDraft } from "@/lib/personRelationsDraft";
import { getPersonRelationships } from "@/lib/queries/families";
import { queryKeys } from "@/lib/queries/keys";
import { getKinshipIndex } from "@/lib/queries/kinship";

import { t } from "@lingui/core/macro";

/**
 * TẠM ẨN nhóm "Quan hệ gia đình" khỏi form Thêm / Sửa người (đang đơn giản hoá: phải đồng bộ bản nháp với dữ liệu hiện có, dễ lỗi). Quan hệ vẫn
 * thêm / gỡ / xếp thứ tự ở mục "Quan hệ" của trang chi tiết. Bật lại = đổi thành `true` (toàn bộ mã + test còn nguyên).
 */
export const SHOW_RELATIONS_IN_PERSON_FORM = false;

const personOption = (p: KinshipPerson) => ({
  value: p.id,
  label: p.full_name,
  description: p.birth_year ? String(p.birth_year) : undefined,
  leading: (size: number) => <PersonAvatar gender={p.gender} size={size} />,
});

/**
 * Chọn người ĐÃ CÓ trong dòng họ bằng hàng chọn có ô tìm (cùng kiểu Tỉnh / Xã phường): danh sách vẽ qua portal nên không
 * bị ngăn kéo hay khung nhóm che. Một người: ô hiện tên người đã chọn (chọn dòng rỗng để bỏ). Nhiều người: thẻ người đã chọn + ô "Thêm …"
 * (chọn xong ô trở về rỗng để thêm tiếp).
 */
function PersonPickField({
  label,
  hint,
  candidates,
  byId,
  selected,
  multiple,
  onChange,
}: {
  label: string;
  hint?: string;
  candidates: KinshipPerson[];
  byId: Map<string, KinshipPerson>;
  selected: string[];
  multiple: boolean;
  onChange: (ids: string[]) => void;
}) {
  const options = useMemo(() => {
    const out = candidates.map(personOption);
    // Một người: giữ người đang chọn trong danh sách để ô hiện đúng tên.
    if (!multiple && selected[0]) {
      const cur = byId.get(selected[0]);
      if (cur && !out.some((o) => o.value === cur.id)) out.unshift(personOption(cur));
    }
    return out;
  }, [candidates, byId, selected, multiple]);
  const lower = label.toLowerCase();
  return (
    <div className="space-y-1.5">
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {multiple && selected.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selected.map((id) => {
            const p = byId.get(id);
            return (
              <li key={id} className="inline-flex items-center gap-2 rounded-full border bg-card py-1 pl-1.5 pr-1 text-sm">
                <PersonAvatar gender={p?.gender ?? "M"} size={22} />
                <span className="max-w-[12rem] truncate">{p?.full_name ?? id}</span>
                {p?.birth_year ? <span className="text-xs text-muted-foreground">{p.birth_year}</span> : null}
                <button
                  type="button"
                  aria-label={t`Bỏ chọn ${p?.full_name ?? ""}`}
                  onClick={() => onChange(selected.filter((x) => x !== id))}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-hover"
                >
                  <IconX className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <FormSection>
        <RichSelect
          variant="row"
          searchable="always"
          label={label}
          ariaLabel={label}
          icon={<IconSearch />}
          value={multiple ? "" : (selected[0] ?? "")}
          onChange={(id) => {
            if (multiple) {
              if (id) onChange([...selected, id]);
            } else onChange(id ? [id] : []);
          }}
          onClear={!multiple && selected[0] ? () => onChange([]) : undefined}
          options={options}
          placeholder={multiple ? t`Thêm ${lower}…` : t`Chọn ${lower}…`}
        />
      </FormSection>
    </div>
  );
}

/**
 * Nhóm "Quan hệ gia đình" trong form Thêm / Sửa người: CHỈ chọn từ danh sách người đã có trong dòng họ (ô chọn có lọc) cho Cha, Mẹ,
 * Vợ/Chồng, Con. Giá trị chọn nằm trong `value`; form cha gọi `applyDraftForPerson` sau khi lưu người. Ở form Sửa còn hiện một dòng
 * quan hệ HIỆN CÓ và loại họ khỏi gợi ý (gỡ quan hệ làm ở trang chi tiết).
 */
export function PersonRelationsFields({
  clanId,
  personId,
  gender,
  value,
  onChange,
  step,
}: {
  clanId: string;
  /** Có = đang sửa người này (loại chính họ + người đã có quan hệ khỏi gợi ý). */
  personId?: string;
  /** Giới tính đang chọn trong form: quyết định vợ hay chồng. */
  gender: "M" | "F";
  value: RelationDraft;
  onChange: (next: RelationDraft) => void;
  step?: number;
}) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const { data: index } = useQuery({
    queryKey: queryKeys.kinshipIndex(clanId, userId),
    queryFn: () => getKinshipIndex(clanId),
    enabled: !!userId && !!clanId,
    staleTime: 5 * 60_000,
  });
  const { data: current } = useQuery({
    queryKey: ["person-relations-current", personId],
    queryFn: () => getPersonRelationships(personId!),
    enabled: !!personId,
  });

  // Loại khỏi gợi ý: chính người này + người đã là vợ/chồng hoặc con (làm cha mẹ họ sẽ thành vòng lặp tổ tiên). Cha mẹ HIỆN CÓ thì
  // KHÔNG loại khỏi ô Cha / Mẹ — để chọn lại (đổi) được; còn ở ô Vợ/Chồng, Con thì loại.
  const existingIds = useMemo(() => {
    const s = new Set<string>();
    if (personId) s.add(personId);
    for (const r of [...(current?.spouses ?? []), ...(current?.children ?? [])]) s.add(r.id);
    return s;
  }, [current, personId]);
  const parentIds = useMemo(() => new Set((current?.parents ?? []).map((r) => r.id)), [current]);
  const chosen = useMemo(() => new Set([value.fatherId, value.motherId, ...value.spouseIds, ...value.childIds].filter(Boolean) as string[]), [value]);

  const byId = index?.byId ?? new Map<string, KinshipPerson>();
  const free = useMemo(() => (index?.ordered ?? []).filter((p) => !existingIds.has(p.id)), [index, existingIds]);
  // Cha / Mẹ: người nam / nữ; không tính chính ô kia đã chọn (cha ≠ mẹ) nhưng cha mẹ hiện có vẫn nằm trong danh sách.
  const fathers = useMemo(() => free.filter((p) => p.gender === "M" && p.id !== value.motherId), [free, value.motherId]);
  const mothers = useMemo(() => free.filter((p) => p.gender === "F" && p.id !== value.fatherId), [free, value.fatherId]);
  // Vợ/Chồng: giới tính ngược lại; không phải cha mẹ hiện có, không trùng ô khác.
  const spouses = useMemo(() => free.filter((p) => p.gender !== gender && !parentIds.has(p.id) && !chosen.has(p.id)), [free, gender, parentIds, chosen]);
  // Con: chỉ người CHƯA có cha mẹ (gắn vào đây không ghi đè quan hệ cha mẹ của ai); không phải cha mẹ hiện có.
  const kids = useMemo(() => free.filter((p) => !p.father_id && !p.mother_id && !parentIds.has(p.id) && !chosen.has(p.id)), [free, parentIds, chosen]);

  const set = (patch: Partial<RelationDraft>) => onChange({ ...value, ...patch });
  const currentLine = (label: string, xs?: { full_name: string }[]) => (xs && xs.length > 0 ? `${label}: ${xs.map((x) => x.full_name).join(", ")}` : null);
  const currentLines = [currentLine(t`Vợ/chồng`, current?.spouses), currentLine(t`Con`, current?.children)].filter(Boolean);

  return (
    <FormGroup step={step} title={t`Quan hệ gia đình`} desc={t`Chọn cha, mẹ, vợ/chồng, con từ danh sách người đã có.`} collapsible>
      <div className="space-y-5">
        {personId && currentLines.length > 0 && (
          <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{t`Hiện có`}:</span> {currentLines.join(" · ")}
          </p>
        )}
        <PersonPickField
          label={t`Cha`}
          candidates={fathers}
          byId={byId}
          selected={value.fatherId ? [value.fatherId] : []}
          multiple={false}
          onChange={(ids) => set({ fatherId: ids[0] ?? null })}
        />
        <PersonPickField
          label={t`Mẹ`}
          hint={personId ? t`Chọn lại để đổi cha mẹ của riêng người này (anh chị em không bị ảnh hưởng). Chọn cả cha và mẹ thì người này thuộc đúng gia đình của hai người.` : t`Chọn cả cha và mẹ thì người này thuộc đúng gia đình của hai người.`}
          candidates={mothers}
          byId={byId}
          selected={value.motherId ? [value.motherId] : []}
          multiple={false}
          onChange={(ids) => set({ motherId: ids[0] ?? null })}
        />
        <PersonPickField
          label={gender === "M" ? t`Vợ` : t`Chồng`}
          hint={t`Chọn nhiều người theo thứ tự (vợ cả trước).`}
          candidates={spouses}
          byId={byId}
          selected={value.spouseIds}
          multiple
          onChange={(ids) => set({ spouseIds: ids })}
        />
        <PersonPickField
          label={t`Con`}
          hint={t`Chỉ hiện những người chưa có cha mẹ.`}
          candidates={kids}
          byId={byId}
          selected={value.childIds}
          multiple
          onChange={(ids) => set({ childIds: ids })}
        />
      </div>
    </FormGroup>
  );
}
