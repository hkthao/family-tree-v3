import { CheckControl } from "@/components/ui/check-control";
import { useMemo, useState } from "react";

import { IconCalendar, IconMoon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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
    <div className="space-y-4">
      <section className="space-y-3 rounded-md border bg-card p-3 sm:p-4">
        <h2 className="text-base font-semibold">{t`Dương lịch → Âm lịch`}</h2>
        <DatePicker value={solar} onChange={setSolar} />
        {solar && <Result iso={solar} onOpen={onOpen} />}
      </section>

      <section className="space-y-3 rounded-md border bg-card p-3 sm:p-4">
        <h2 className="text-base font-semibold">{t`Âm lịch → Dương lịch`}</h2>
        <div className="grid grid-cols-2 gap-2">
          <Select
            aria-label={t`Ngày âm`}
            icon={<IconMoon />}
            value={ld}
            onChange={(e) => setLd(Number(e.target.value))}
          >
            {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {t`Ngày ${d}`}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t`Tháng âm`}
            icon={<IconCalendar />}
            value={lm}
            onChange={(e) => setLm(Number(e.target.value))}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {t`Tháng ${m}`}
              </option>
            ))}
          </Select>
          <div className="col-span-2">
            <Input
              aria-label={t`Năm âm lịch`}
              icon={<IconCalendar />}
              inputMode="numeric"
              value={ly}
              onChange={(e) =>
                setLy(e.target.value.replace(/\D/g, "").slice(0, 4))
              }
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <CheckControl
            type="checkbox"
            checked={leap}
            onChange={(e) => setLeap(e.target.checked)}
          />
          {t`Tháng nhuận`}
        </label>
        {lunarSolar ? (
          <Result iso={lunarSolar} onOpen={onOpen} />
        ) : (
          <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-400">
            {t`Ngày âm lịch này không có thật (tháng thiếu chỉ có 29 ngày, hoặc năm đó không có tháng nhuận này, hoặc năm ngoài khoảng 1900–2100).`}
          </p>
        )}
      </section>
    </div>
  );
}
