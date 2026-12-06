import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { CollapsibleCard } from "@/components/CollapsibleCard";
import { useConfirm } from "@/components/ConfirmDialog";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { IconBook, IconCheck, IconPencil, IconPlus, IconTrash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createPersonFact,
  deletePersonFact,
  FACT_TAGS,
  factLabel,
  listPersonFacts,
  updatePersonFact,
  yearsLabel,
  type FactTag,
  type PersonFactInput,
  type PersonFactRow,
} from "@/lib/queries/personFacts";

import { t } from "@lingui/core/macro";

const key = (clanId: string, personId: string) => ["person-facts", clanId, personId] as const;

/**
 * Nghề nghiệp, nơi ở, học vấn, tôn giáo và các sự kiện khác của một người (bảng `person_facts`).
 * RIÊNG TƯ: chỉ thành viên dòng họ xem được (RLS) — chỉ render ở màn dành cho thành viên, không đưa ra trang chia sẻ.
 * Nhập/xuất GEDCOM-VN mang theo các mục này (`OCCU`, `RESI`, `EDUC`, `RELI`, `EVEN`…).
 */
export function PersonFactsCard({
  clanId,
  personId,
  canEdit,
}: {
  clanId: string;
  personId: string;
  canEdit: boolean;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: rows } = useQuery({
    queryKey: key(clanId, personId),
    queryFn: () => listPersonFacts(clanId, personId),
  });
  // `null` = đóng; `"new"` = thêm; còn lại = đang sửa mục đó.
  const [panel, setPanel] = useState<PersonFactRow | "new" | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: key(clanId, personId) });
  const onErr = (e: unknown) => toast.error(t`Không lưu được`, { description: (e as Error).message });

  const saveM = useMutation({
    mutationFn: (input: PersonFactInput) =>
      panel && panel !== "new" ? updatePersonFact(panel.id, input) : createPersonFact(clanId, personId, { ...input, sort: rows?.length ?? 0 }),
    onSuccess: async () => {
      await refresh();
      setPanel(null);
      toast.success(t`Đã lưu`);
    },
    onError: onErr,
  });
  const delM = useMutation({
    mutationFn: (id: string) => deletePersonFact(id),
    onSuccess: async () => {
      await refresh();
      toast.success(t`Đã xoá`);
    },
    onError: (e) => toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  if (!rows) return null;
  if (rows.length === 0 && !canEdit) return null;

  return (
    <>
      <CollapsibleCard
        title={
          <>
            <IconBook className="h-5 w-5" />
            {t`Nghề nghiệp & sự kiện khác`}
          </>
        }
        titleClassName="inline-flex items-center gap-2"
        contentClassName="space-y-2"
        footer={
          canEdit && (
            <Button onClick={() => setPanel("new")}>
              <IconPlus className="h-4 w-4" />
              {t`Thêm`}
            </Button>
          )
        }
      >
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t`Chưa có mục nào. Nghề nghiệp, nơi ở, tôn giáo… chỉ thành viên dòng họ xem được.`}</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {rows.map((r) => (
              <FactItem
                key={r.id}
                row={r}
                canEdit={canEdit}
                onEdit={() => setPanel(r)}
                onDelete={async () => {
                  const ok = await confirm({
                    title: t`Xoá mục này?`,
                    description: [factLabel(r.tag), r.value].filter(Boolean).join(": "),
                    confirmLabel: t`Xoá`,
                    destructive: true,
                  });
                  if (ok) delM.mutate(r.id);
                }}
              />
            ))}
          </ul>
        )}
      </CollapsibleCard>

      <SidePanel
        open={!!panel}
        title={panel && panel !== "new" ? t`Sửa mục` : t`Thêm mục`}
        subtitle={t`Nghề nghiệp & sự kiện khác`}
        onClose={() => setPanel(null)}
      >
        {panel && (
          <FactForm
            key={panel === "new" ? "new" : panel.id}
            initial={panel === "new" ? undefined : panel}
            saving={saveM.isPending}
            onCancel={() => setPanel(null)}
            onSave={(v) => saveM.mutate(v)}
          />
        )}
      </SidePanel>
    </>
  );
}

function FactItem({
  row,
  canEdit,
  onEdit,
  onDelete,
}: {
  row: PersonFactRow;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const label = row.tag === "EVEN" && row.fact_type ? row.fact_type : factLabel(row.tag);
  const years = yearsLabel(row.from_year, row.to_year);
  const detail = [row.value, row.place, years].filter(Boolean).join(" · ");
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>
        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
        {row.note && <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{row.note}</p>}
      </div>
      {canEdit && (
        <div className="flex shrink-0 gap-1">
          <Button size="icon-sm" variant="ghost" aria-label={t`Sửa`} onClick={onEdit}>
            <IconPencil className="h-5 w-5" />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label={t`Xoá`} onClick={onDelete}>
            <IconTrash className="h-5 w-5" />
          </Button>
        </div>
      )}
    </li>
  );
}

const toYear = (s: string): number | null => {
  const n = Number(s.trim());
  return s.trim() !== "" && Number.isInteger(n) ? n : null;
};

function FactForm({
  initial,
  saving,
  onSave,
  onCancel,
}: {
  initial?: PersonFactRow;
  saving?: boolean;
  onSave: (v: PersonFactInput) => void;
  onCancel: () => void;
}) {
  const [tag, setTag] = useState<FactTag>(initial?.tag ?? "OCCU");
  const [type, setType] = useState(initial?.fact_type ?? "");
  const [value, setValue] = useState(initial?.value ?? "");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [from, setFrom] = useState(initial?.from_year != null ? String(initial.from_year) : "");
  const [to, setTo] = useState(initial?.to_year != null ? String(initial.to_year) : "");
  const [note, setNote] = useState(initial?.note ?? "");

  const fy = toYear(from);
  const ty = toYear(to);
  const yearsOk = (from.trim() === "" || fy !== null) && (to.trim() === "" || ty !== null) && !(fy !== null && ty !== null && fy > ty);
  // Phải có ít nhất một nội dung để mục không rỗng; riêng sự kiện (hoả táng, di chúc…) chỉ cần chọn loại.
  const hasContent = !!(value.trim() || place.trim() || type.trim() || note.trim() || fy !== null || ty !== null);
  const valid = yearsOk && (hasContent || !["OCCU", "RESI", "EDUC", "RELI", "NATI", "PROP", "CAST", "DSCR", "NCHI", "EVEN"].includes(tag));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onSave({
          tag,
          fact_type: tag === "EVEN" ? type.trim() || null : null,
          value: value.trim() || null,
          place: place.trim() || null,
          from_year: fy,
          to_year: ty,
          note: note.trim() || null,
        });
      }}
    >
      <div className="space-y-1.5">
        <Label>{t`Loại`}</Label>
        <Select value={tag} aria-label={t`Loại`} onChange={(e) => setTag(e.target.value as FactTag)}>
          {FACT_TAGS.map((x) => (
            <option key={x} value={x}>
              {factLabel(x)}
            </option>
          ))}
        </Select>
      </div>
      {tag === "EVEN" && (
        <div className="space-y-1.5">
          <Label htmlFor="pf-type">{t`Tên sự kiện`}</Label>
          <Input id="pf-type" value={type} maxLength={100} onChange={(e) => setType(e.target.value)} />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="pf-value">{t`Nội dung`}</Label>
        <Input id="pf-value" value={value} maxLength={500} autoFocus onChange={(e) => setValue(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pf-place">{t`Nơi`}</Label>
        <Input id="pf-place" value={place} maxLength={300} onChange={(e) => setPlace(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="pf-from">{t`Từ năm`}</Label>
          <Input id="pf-from" inputMode="numeric" value={from} maxLength={5} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pf-to">{t`Đến năm`}</Label>
          <Input id="pf-to" inputMode="numeric" value={to} maxLength={5} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      {!yearsOk && <p className="text-sm text-destructive">{t`Năm phải là số, và "từ năm" không lớn hơn "đến năm".`}</p>}
      <div className="space-y-1.5">
        <Label htmlFor="pf-note">{t`Ghi chú`}</Label>
        <Textarea id="pf-note" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <FormActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t`Huỷ`}
        </Button>
        <Button type="submit" disabled={!valid || saving}>
          <IconCheck className="h-4 w-4" />
          {saving ? t`Đang lưu…` : t`Lưu`}
        </Button>
      </FormActions>
    </form>
  );
}
