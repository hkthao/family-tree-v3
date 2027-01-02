import { useMemo, useState } from "react";

import { FoldCard } from "@/components/FoldCard";
import { CheckRow } from "@/components/form/CheckRow";
import { FieldRow } from "@/components/form/FieldRow";
import { FormSection } from "@/components/form/FormSection";
import { SegmentedRadio } from "@/components/form/SegmentedRadio";
import { TextField } from "@/components/form/TextField";
import { RichSelect } from "@/components/ui/rich-select";

import { IconCalendar, IconMoon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { describeDay } from "@/lib/almanac";
import { chiOfCanChi, lunarToSolarChecked } from "@/lib/calendarView";
import { weekdayName } from "@/lib/formatDate";

import { t } from "@lingui/core/macro";

const dmy = (iso: string) => iso.split("-").reverse().join("/");

/** Kết quả một ngày: thứ, ngày tháng dương, ngày tháng âm, can chi, con giáp, trực, hoàng đạo. */
function Result({
  iso,
  onOpen,
}: {
  iso: string;
  onOpen: (iso: string) => void;
}) {
  const info = describeDay(iso);
  if (!info) return null;
  const animal = chiOfCanChi(info.canChi.day);
  return (
    <div className="space-y-2 rounded-md border bg-muted/30 p-3 text-sm">
      <p className="text-base font-semibold">
        {weekdayName(info.weekday)}, {dmy(iso)}
      </p>
      <p>
        {t`Âm lịch`}:{" "}
        <b className="text-primary">
          {info.lunar.day}/{info.lunar.month}
          {info.lunar.leap ? t` (nhuận)` : ""}
        </b>{" "}
        · {t`năm ${info.canChi.year}`}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {[
          t`Ngày ${info.canChi.day}${animal ? ` (Con ${animal.animal})` : ""}`,
          t`Tháng ${info.canChi.month}`,
          t`Năm ${info.canChi.year}`,
          t`Trực ${info.truc.name}`,
          info.tietKhi ? t`Tiết ${info.tietKhi}` : "",
          info.aus.good ? t`Hoàng đạo` : t`Hắc đạo`,
        ]
          .filter(Boolean)
          .map((x) => (
            <span
              key={x}
              className="rounded-sm border border-primary/25 bg-primary/5 px-2 py-0.5 text-xs font-medium text-primary"
            >
              {x}
            </span>
          ))}
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onOpen(iso)}
      >
        <IconCalendar className="mr-1.5 h-4 w-4" />
        {t`Xem ngày này trên lịch`}
      </Button>
    </div>
  );
}

/** Tab "Đổi ngày": dương → âm và âm → dương, kèm can chi, trực, hoàng đạo; ngày âm không có thật thì báo lỗi, không đoán. */
export function ConvertDay({
  todayIso,
  onOpen,
}: {
  todayIso: string;
  onOpen: (iso: string) => void;
}) {
  const [direction, setDirection] = useState<"solar" | "lunar">("solar");
  const [solar, setSolar] = useState(todayIso);
  const ty = Number(todayIso.slice(0, 4));
  const [ld, setLd] = useState(1);
  const [lm, setLm] = useState(1);
  const [ly, setLy] = useState(String(ty));
  const [leap, setLeap] = useState(false);

  const lunarSolar = useMemo(
    () =>
      lunarToSolarChecked({
        day: ld,
        month: lm,
        year: Number(ly),
        isLeap: leap,
      }),
    [ld, lm, ly, leap],
  );

  return (
    <FoldCard title={t`Đổi ngày âm dương`} bodyClassName="space-y-3 px-3.5 py-3">
      <SegmentedRadio
        name="convert-direction"
        label={t`Chiều đổi ngày`}
        value={direction}
        onChange={setDirection}
        options={[["solar", t`Dương → Âm`], ["lunar", t`Âm → Dương`]]}
      />
      {direction === "solar" ? (
        <>
          <FormSection className="[&_.field-group]:border">
            <FieldRow id="convert-solar" label={t`Ngày dương`} icon={<IconCalendar />}>
              <DatePicker id="convert-solar" value={solar} onChange={setSolar} />
            </FieldRow>
          </FormSection>
          {solar && <Result iso={solar} onOpen={onOpen} />}
        </>
      ) : (
        <>
          <FormSection className="[&_.field-group]:border">
            <RichSelect
              variant="row"
              id="convert-day"
              icon={<IconMoon />}
              label={t`Ngày âm`}
              ariaLabel={t`Ngày âm`}
              value={String(ld)}
              onChange={(v) => setLd(Number(v))}
              options={Array.from({ length: 30 }, (_, i) => ({ value: String(i + 1), label: t`Ngày ${i + 1}` }))}
              searchable
            />
            <RichSelect
              variant="row"
              id="convert-month"
              icon={<IconCalendar />}
              label={t`Tháng âm`}
              ariaLabel={t`Tháng âm`}
              value={String(lm)}
              onChange={(v) => setLm(Number(v))}
              options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: t`Tháng ${i + 1}` }))}
              searchable
            />
            <TextField placeholder={t`Vd: 1985`}
              id="convert-year"
              icon={<IconCalendar />}
              label={t`Năm âm lịch`}
              inputMode="numeric"
              value={ly}
              onChange={(e) => setLy(e.target.value.replace(/\D/g, "").slice(0, 4))}
            />
            <CheckRow icon={<IconCalendar />} label={t`Tháng nhuận`} checked={leap} onChange={(e) => setLeap(e.target.checked)} />
          </FormSection>
          {lunarSolar ? (
            <Result iso={lunarSolar} onOpen={onOpen} />
          ) : (
            <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-400">
              {t`Ngày âm lịch này không có thật (tháng thiếu chỉ có 29 ngày, hoặc năm đó không có tháng nhuận này, hoặc năm ngoài khoảng 1900–2100).`}
            </p>
          )}
        </>
      )}
    </FoldCard>
  );
}
