import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TextAreaField } from "@/components/form/TextAreaField";
import { useState } from "react";

import { CollapsibleCard } from "@/components/CollapsibleCard";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { CheckRow } from "@/components/form/CheckRow";
import { useConfirm } from "@/components/ConfirmDialog";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import {
  IconBook,
  IconCalendar,
  IconCheck,
  IconList,
  IconMapPin,
  IconMoon,
  IconPencil,
  IconPlus,
  IconScroll,
  IconTrash,
  IconX,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { RichSelect } from "@/components/ui/rich-select";
import { Textarea } from "@/components/ui/textarea";
import { yearToCanChi } from "@/lib/canChi";
import {
  createPersonFact,
  deletePersonFact,
  FACT_TAGS,
  factLabel,
  listPersonFacts,
  lunarLabel,
  updatePersonFact,
  yearsLabel,
  type FactTag,
  type PersonFactInput,
  type PersonFactRow,
} from "@/lib/queries/personFacts";

import { t } from "@lingui/core/macro";

const key = (clanId: string, personId: string) =>
  ["person-facts", clanId, personId] as const;

/**
 * Nghề nghiệp, nơi ở, học vấn, tôn giáo và các sự kiện khác của một người (bảng `person_facts`).
 * RIÊNG TƯ: chỉ thành viên dòng họ xem được (RLS) — chỉ render ở màn dành cho thành viên, không đưa ra trang chia sẻ.
 * Nhập/xuất GEDCOM-VN mang theo các mục này (`OCCU`, `RESI`, `EDUC`, `RELI`, `EVEN`…).
 */
export function PersonFactsCard({
  clanId,
  personId,
  canEdit,
  birthYear,
  deathYear,
}: {
  clanId: string;
  personId: string;
  canEdit: boolean;
  /** Để thu hẹp danh sách năm âm lịch (Can Chi) theo đời người; thiếu thì dùng khoảng rộng. */
  birthYear?: number | null;
  deathYear?: number | null;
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

  const refresh = () =>
    qc.invalidateQueries({ queryKey: key(clanId, personId) });
  const onErr = (e: unknown) =>
    toast.error(t`Không lưu được`, { description: (e as Error).message });

  const saveM = useMutation({
    mutationFn: (input: PersonFactInput) =>
      panel && panel !== "new"
        ? updatePersonFact(panel.id, input)
        : createPersonFact(clanId, personId, {
            ...input,
            sort: rows?.length ?? 0,
          }),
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
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  if (!rows) return null;
  if (rows.length === 0 && !canEdit) return null;

  return (
    <>
      <CollapsibleCard
        description={t`Xem người này từng làm nghề gì, sống ở đâu và có những dịp đáng nhớ nào.`}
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
            <Button size="sm" onClick={() => setPanel("new")}>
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
                    title: t`Bạn có chắc muốn xoá mục này?`,
                    description: [factLabel(r.tag), r.value]
                      .filter(Boolean)
                      .join(": "),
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
            birthYear={birthYear}
            deathYear={deathYear}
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
  const label =
    row.tag === "EVEN" && row.fact_type ? row.fact_type : factLabel(row.tag);
  const years = yearsLabel(row.from_year, row.to_year);
  const detail = [row.value, row.place, years, lunarLabel(row)]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>
        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
        {row.note && (
          <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">
            {row.note}
          </p>
        )}
      </div>
      {canEdit && (
        <div className="flex shrink-0 gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t`Sửa`}
            onClick={onEdit}
          >
            <IconPencil className="h-5 w-5" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t`Xoá`}
            onClick={onDelete}
          >
            <IconTrash className="h-5 w-5" />
          </Button>
        </div>
      )}
    </li>
  );
}

const YEAR_MIN = 1900;
const YEAR_MAX = 9999;

const toYear = (s: string): number | null => {
  const n = Number(s.trim());
  return s.trim() !== "" && Number.isInteger(n) ? n : null;
};

/**
 * Danh sách năm để chọn, nhãn theo Can Chi ("Canh Thân (1980)"): người lớn tuổi hay nhớ năm theo Can Chi. Theo đời người
 * (sinh → mất, hoặc sinh + 110 năm) cho ngắn; không biết năm sinh thì 1600 → nay. Luôn có năm đang chọn.
 */
export function canChiYearOptions(
  birthYear: number | null | undefined,
  deathYear: number | null | undefined,
  selected?: number | null,
) {
  const now = new Date().getFullYear();
  const lo = birthYear ? birthYear - 1 : 1600;
  const hi = deathYear
    ? deathYear + 1
    : birthYear
      ? Math.min(birthYear + 110, now + 1)
      : now + 1;
  const years = new Set<number>();
  for (let y = Math.min(lo, hi); y <= Math.max(lo, hi); y++) years.add(y);
  if (selected) years.add(selected);
  return [
    { value: "", label: t`Không nhớ năm` },
    ...[...years]
      .sort((a, b) => a - b)
      .map((y) => ({ value: String(y), label: `${yearToCanChi(y)} (${y})` })),
  ];
}

/** Chữ gợi ý ở ô "Nội dung" theo loại đang chọn, để người nhập biết nên ghi gì. */
function valuePlaceholder(tag: FactTag): string {
  switch (tag) {
    case "OCCU":
      return t`Vd: Làm ruộng, Giáo viên, Thợ mộc`;
    case "RESI":
      return t`Vd: Nhà thờ họ, làng Mẫu`;
    case "EDUC":
      return t`Vd: Cử nhân Sư phạm, Học chữ Nho`;
    case "RELI":
      return t`Vd: Phật giáo, Công giáo, Thờ cúng tổ tiên`;
    case "NATI":
      return t`Vd: Kinh, Việt Nam`;
    case "PROP":
      return t`Vd: Nhà đất, ruộng hương hoả`;
    case "NCHI":
      return t`Vd: 5`;
    case "EVEN":
      return t`Vd: Chi nhất`;
    default:
      return t`Vd: ghi thêm chi tiết nếu cần`;
  }
}

function FactForm({
  initial,
  birthYear,
  deathYear,
  saving,
  onSave,
  onCancel,
}: {
  initial?: PersonFactRow;
  birthYear?: number | null;
  deathYear?: number | null;
  saving?: boolean;
  onSave: (v: PersonFactInput) => void;
  onCancel: () => void;
}) {
  const [tag, setTag] = useState<FactTag>(initial?.tag ?? "OCCU");
  const [type, setType] = useState(initial?.fact_type ?? "");
  const [value, setValue] = useState(initial?.value ?? "");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [from, setFrom] = useState(
    initial?.from_year != null ? String(initial.from_year) : "",
  );
  const [to, setTo] = useState(
    initial?.to_year != null ? String(initial.to_year) : "",
  );
  const [lYear, setLYear] = useState(
    initial?.lunar_year != null ? String(initial.lunar_year) : "",
  );
  const [lMonth, setLMonth] = useState(
    initial?.lunar_month != null ? String(initial.lunar_month) : "",
  );
  const [lDay, setLDay] = useState(
    initial?.lunar_day != null ? String(initial.lunar_day) : "",
  );
  const [lLeap, setLLeap] = useState(initial?.lunar_is_leap ?? false);
  const [note, setNote] = useState(initial?.note ?? "");

  // Năm nhập mới: 1900–9999. Mục đã có từ trước năm 1900 (vd. nhập từ tệp dòng họ cổ) vẫn sửa được: hạ mức nhỏ nhất xuống năm đó.
  const minYear = Math.min(
    YEAR_MIN,
    initial?.from_year ?? YEAR_MIN,
    initial?.to_year ?? YEAR_MIN,
  );
  const fy = toYear(from);
  const ty = toYear(to);
  const yearInRange = (y: number | null) =>
    y === null || (y >= minYear && y <= YEAR_MAX);
  const yearsOk =
    (from.trim() === "" || fy !== null) &&
    (to.trim() === "" || ty !== null) &&
    yearInRange(fy) &&
    yearInRange(ty) &&
    !(fy !== null && ty !== null && fy > ty);
  const ly = toYear(lYear);
  const lm = toYear(lMonth);
  const ld = toYear(lDay);
  // Ngày âm tuỳ chọn: chỉ năm, hoặc năm + tháng, hoặc tháng + ngày (không nhớ năm) đều được; ngày/nhuận cần có tháng.
  const lunarOk =
    (lYear.trim() === "" || (ly !== null && ly >= 1 && ly <= 9999)) &&
    (lMonth.trim() === "" || (lm !== null && lm >= 1 && lm <= 12)) &&
    (lDay.trim() === "" ||
      (ld !== null && ld >= 1 && ld <= 30 && lm !== null)) &&
    (!lLeap || lm !== null);
  // Phải có ít nhất một nội dung để mục không rỗng; riêng sự kiện (hoả táng, di chúc…) chỉ cần chọn loại.
  const hasContent = !!(
    value.trim() ||
    place.trim() ||
    type.trim() ||
    note.trim() ||
    fy !== null ||
    ty !== null ||
    ly !== null ||
    lm !== null
  );
  const valid =
    yearsOk &&
    lunarOk &&
    (hasContent ||
      ![
        "OCCU",
        "RESI",
        "EDUC",
        "RELI",
        "NATI",
        "PROP",
        "CAST",
        "DSCR",
        "NCHI",
        "EVEN",
      ].includes(tag));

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
          lunar_year: ly,
          lunar_month: lm,
          lunar_day: lm !== null ? ld : null,
          lunar_is_leap: lm !== null && lLeap,
          note: note.trim() || null,
        });
      }}
    >
      <FormSection title={t`Nội dung`} footer={t`Loại mục, nội dung chính và nơi diễn ra.`}>
          <RichSelect variant="row" id="pf-tag" label={t`Loại`} ariaLabel={t`Loại`} value={tag} onChange={(v) => setTag(v as FactTag)} searchable options={FACT_TAGS.map((x) => ({ value: x, label: factLabel(x) }))} />
        {tag === "EVEN" && (
            <TextField
              id="pf-type"
              label={t`Tên sự kiện`}
              placeholder={t`Vd: Lập chi, Chia nhà thờ`}
              icon={<IconScroll />}
              value={type}
              maxLength={100}
              onChange={(e) => setType(e.target.value)}
            />
        )}
          <TextField
            id="pf-value"
            label={t`Nội dung`}
            placeholder={valuePlaceholder(tag)}
            icon={<IconList />}
            value={value}
            maxLength={500}
            autoFocus
            onChange={(e) => setValue(e.target.value)}
          />
          <TextField
            id="pf-place"
            label={t`Nơi`}
            placeholder={t`Vd: xã Mỹ Thọ, huyện Bình Lục, tỉnh Hà Nam`}
            icon={<IconMapPin />}
            value={place}
            maxLength={300}
            onChange={(e) => setPlace(e.target.value)}
          />
      </FormSection>

      <FormSection title={t`Thời gian & ghi chú`} footer={t`Năm, ngày âm lịch và ghi chú — nhớ gì điền nấy.`}>
          <TextField
              id="pf-from"
              label={t`Từ năm`}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={4}
              placeholder={t`vd 1972`}
              icon={<IconCalendar />}
              value={from}
              data-min={minYear}
              data-max={YEAR_MAX}
              title={`${minYear}–${YEAR_MAX}`}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                if (digits === "" || Number(digits) <= YEAR_MAX) setFrom(digits);
              }}
              onBlur={() => { if (from !== "" && Number(from) < minYear) setFrom(""); }}
            />
          <TextField
              id="pf-to"
              label={t`Đến năm`}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={4}
              placeholder={t`vd 2010`}
              icon={<IconCalendar />}
              value={to}
              data-min={minYear}
              data-max={YEAR_MAX}
              title={`${minYear}–${YEAR_MAX}`}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                if (digits === "" || Number(digits) <= YEAR_MAX) setTo(digits);
              }}
              onBlur={() => { if (to !== "" && Number(to) < minYear) setTo(""); }}
            />
        {!yearsOk && (
          <p className="text-sm text-destructive">{t`Năm từ 1900 đến 9999, và "từ năm" không lớn hơn "đến năm".`}</p>
        )}
        <fieldset className="space-y-2">
          <legend className="mb-1 text-base font-medium">{t`Ngày âm lịch (tuỳ chọn)`}</legend>
          <p className="text-sm text-muted-foreground">{t`Chỉ nhớ năm hoặc ngày âm cũng được, không cần đủ cả ngày tháng năm.`}</p>
          {/* Thứ tự nói tự nhiên: Ngày, Tháng (+ nhuận), rồi Năm Can Chi. */}
          <div>
              <TextField
                id="pf-ld"
                label={t`Ngày`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={2}
                placeholder={t`vd 15`}
                icon={<IconMoon />}
                value={lDay}
                data-min={1}
                data-max={30}
                title="1–30"
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 2);
                  if (digits === "" || Number(digits) <= 30) setLDay(digits);
                }}
                onBlur={() => { if (lDay !== "" && Number(lDay) < 1) setLDay(""); }}
              />
              <TextField
                id="pf-lm"
                label={t`Tháng`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={2}
                placeholder={t`vd 4`}
                icon={<IconMoon />}
                value={lMonth}
                data-min={1}
                data-max={12}
                title="1–12"
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 2);
                  if (digits === "" || Number(digits) <= 12) setLMonth(digits);
                }}
                onBlur={() => { if (lMonth !== "" && Number(lMonth) < 1) setLMonth(""); }}
              />
          </div>
          <CheckRow
              label={t`Tháng nhuận`}
              checked={lLeap}
              onChange={(e) => setLLeap(e.target.checked)}
            />
          <RichSelect
            variant="row"
            label={t`Năm âm lịch (Can Chi)`}
            ariaLabel={t`Năm âm lịch`}
            value={lYear}
            onChange={setLYear}
            searchable
            searchPlaceholder={t`Gõ Can Chi hoặc năm để lọc, ví dụ: canh than`}
            options={canChiYearOptions(birthYear, deathYear, toYear(lYear))}
          />
          {!lunarOk && (
            <p className="text-sm text-destructive">{t`Ngày âm không hợp lệ: tháng 1–12, ngày 1–30, và ngày hoặc tháng nhuận cần có tháng.`}</p>
          )}
        </fieldset>
        <TextAreaField id="pf-note" label={t`Ghi chú`} icon={<IconPencil />}>
          <Textarea
            id="pf-note"
            placeholder={t`Vd: Dạy lớp ba suốt ba mươi năm`}
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </TextAreaField>
      </FormSection>

      {/* Luôn thấy lý do nút Lưu bị khoá, kể cả khi thẻ 2 đang thu gọn. */}
      {(!yearsOk || !lunarOk) && (
        <p className="text-sm text-destructive">
          {t`Có ô chưa hợp lệ ở phần "Thời gian & ghi chú" — hãy mở rộng thẻ đó để sửa.`}
        </p>
      )}
      <FormActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          <IconX className="h-4 w-4" />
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
