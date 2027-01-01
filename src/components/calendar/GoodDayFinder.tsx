import { useMemo, useState, type ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { Trans } from "@lingui/react/macro";
import { msg, t } from "@lingui/core/macro";

import { lazyMessages } from "@/lib/i18n/lazy";
import { weekdayName } from "@/lib/formatDate";
import { ConvertDay } from "@/components/calendar/ConvertDay";
import { DaySheet } from "@/components/calendar/DaySheet";
import { CardStepper, type CardStep } from "@/components/cards/CardSteps";
import { FoldCard } from "@/components/FoldCard";
import { ChoiceRow } from "@/components/form/ChoiceRow";
import { FieldRow } from "@/components/form/FieldRow";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { type AlmanacPrefs, useAlmanacPrefs } from "@/components/AlmanacDisplayToggles";
import { IconArrowLeft, IconArrowRight, IconBuildings, IconCalendar, IconFlame, IconGrave, IconHelp, IconHome, IconMapPin, IconScroll, IconUsers, IconWallet } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ACTIVITIES, type ActivityKey, type DayInfo, findGoodDays } from "@/lib/almanac";

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function isoOf(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return isoOf(new Date(y, m - 1, d + n));
}

/** Icon outline cho từng loại việc (thay emoji) — dùng bộ icon của app. */
const ACTIVITY_ICON: Record<
  ActivityKey | "all",
  ComponentType<{ className?: string }>
> = {
  all: IconCalendar,
  "cuoi-hoi": IconUsers,
  "nhap-trach": IconHome,
  "dong-tho": IconBuildings,
  "khai-truong": IconWallet,
  "xuat-hanh": IconMapPin,
  "an-tang": IconGrave,
  "cung-le": IconFlame,
  "ky-ket": IconScroll,
};

type RangeMode = "7" | "30" | "90" | "custom";

const RANGE_OPTIONS: { key: RangeMode; label: string }[] = lazyMessages([
  { key: "7", label: msg`7 ngày` },
  { key: "30", label: msg`30 ngày` },
  { key: "90", label: msg`3 tháng` },
  { key: "custom", label: msg`Tùy chọn` },
]) as unknown as { key: RangeMode; label: string }[];

/**
 * Hai tiện ích lịch ở tab "Sự kiện & tiện ích": tìm ngày đẹp cho một việc lớn và đổi ngày âm dương.
 * Ngày đẹp = tính từ lịch cổ truyền (12 trực + ngày hoàng đạo), xem src/lib/almanac.ts.
 */
export function GoodDayFinder({ clanId }: { clanId: string }) {
  const today = useMemo(() => isoOf(new Date()), []);
  const navigate = useNavigate();
  const [activity, setActivity] = useState<ActivityKey | "all">("cuoi-hoi");
  const [range, setRange] = useState<RangeMode>("30");
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(addDays(today, 60));
  const { prefs } = useAlmanacPrefs();
  const [step, setStep] = useState<CardStep>(1);
  const [sheetIso, setSheetIso] = useState(today);
  const { startIso, endIso } = useMemo(() => {
    if (range === "custom") {
      return { startIso: customFrom, endIso: customTo };
    }
    return { startIso: today, endIso: addDays(today, Number(range) - 1) };
  }, [range, customFrom, customTo, today]);
  const results = useMemo(
    () => findGoodDays(startIso, endIso, activity === "all" ? undefined : activity),
    [startIso, endIso, activity],
  );
  const activityLabel =
    activity === "all"
      ? t`ngày tốt chung`
      : ACTIVITIES.find((a) => a.key === activity)?.label.toLowerCase();

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 min-[1100px]:grid-cols-2">
      <FoldCard title={t`Tìm ngày đẹp cho việc lớn`} bodyClassName="space-y-3 py-3">
        <div className="px-4">
          <CardStepper step={step} onStep={setStep} labels={[t`Chọn việc`, t`Thời gian`, t`Kết quả`]} />
        </div>

        {step === 1 && (
          <QuestionList
            question={t`Bạn muốn xem ngày cho việc gì?`}
            name="good-day-activity"
            value={activity}
            onChange={setActivity}
            options={[{ key: "all" as const, label: t`Tất cả ngày tốt` }, ...ACTIVITIES].map((item) => ({ ...item, icon: ACTIVITY_ICON[item.key] }))}
          />
        )}

        {step === 2 && (
          <>
            <QuestionList
              question={t`Trong khoảng thời gian nào?`}
              name="good-day-range"
              value={range}
              onChange={setRange}
              options={RANGE_OPTIONS.map((r) => ({ ...r, icon: IconCalendar }))}
            />
            {range === "custom" && (
              <div className="field-group border-y !rounded-none">
                <FieldRow id="good-day-from" label={t`Từ`} icon={<IconCalendar />}>
                  <DatePicker id="good-day-from" value={customFrom} max={customTo} onChange={setCustomFrom} />
                </FieldRow>
                <FieldRow id="good-day-to" label={t`Đến`} icon={<IconCalendar />}>
                  <DatePicker id="good-day-to" value={customTo} min={customFrom} onChange={setCustomTo} />
                </FieldRow>
              </div>
            )}
          </>
        )}

        {step === 3 && (
          <div className="space-y-3 px-4">
            <p className="text-base">
              {results.length > 0 ? (
                <>
                  Có <strong className="text-primary">{results.length}</strong> ngày đẹp cho <strong>{activityLabel}</strong>.
                </>
              ) : (
                <>{t`Không tìm thấy ngày đẹp phù hợp trong khoảng này.`}</>
              )}
            </p>
            {results.length === 0 ? (
              <Alert>
                <AlertDescription>
                  <Trans>
                    Thử mở rộng khoảng thời gian hoặc chọn việc khác. Những ngày còn lại là ngày bình thường hoặc nên tránh cho việc này.
                  </Trans>
                </AlertDescription>
              </Alert>
            ) : (
              <ul className="space-y-2.5">
                {results.map((d) => (
                  <GoodDayRow key={d.iso} day={d} prefs={prefs} />
                ))}
              </ul>
            )}
          </div>
        )}

        <div className={`flex items-center justify-between gap-2 px-4 ${step === 3 ? "border-t pt-3" : ""}`}>
          {step > 1 ? (
            <Button type="button" variant="outline" className="min-h-11 lg:min-h-9" onClick={() => setStep((step - 1) as CardStep)}>
              <IconArrowLeft className="mr-1.5 h-4 w-4" />
              {t`Quay lại`}
            </Button>
          ) : (
            <span />
          )}
          {step < 3 && (
            <Button type="button" className="min-h-11 lg:min-h-9" onClick={() => setStep((step + 1) as CardStep)}>
              {step === 1 ? t`Tiếp: Thời gian` : t`Xem kết quả`}
              <IconArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          )}
        </div>
      </FoldCard>

      <div className="min-w-0 space-y-3">
        <ConvertDay todayIso={today} onOpen={(iso) => navigate(`/clans/${clanId}/events?muc=am-duong&date=${iso}`)} />
        <DaySheet iso={sheetIso} todayIso={today} onChange={setSheetIso} />
      </div>
    </div>
  );
}

/** Một câu hỏi và danh sách chọn một; bước 1 và bước 2 dùng chung để hai bước giống hệt nhau. */
function QuestionList<T extends string>({ question, name, value, onChange, options }: {
  question: string;
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: { key: T; label: string; icon: ComponentType<{ className?: string }> }[];
}) {
  const id = `${name}-question`;
  return (
    <div role="radiogroup" aria-labelledby={id}>
      <p id={id} className="px-4 pb-2 font-semibold">{question}</p>
      {/* Danh sách nằm thẳng trong thẻ, không thêm khung thứ hai. */}
      <div className="field-group !rounded-none border-y">
        {options.map(({ key, label, icon: Icon }) => (
          <ChoiceRow
            key={key}
            type="radio"
            name={name}
            checked={value === key}
            onChange={() => onChange(key)}
            label={<span className="flex items-center gap-3"><Icon className="size-5 shrink-0 text-muted-foreground" />{label}</span>}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Một hàng ngày đẹp ────────────────────────────────────────────

function GoodDayRow({ day, prefs }: { day: DayInfo; prefs: AlmanacPrefs }) {
  // Giờ tốt rút gọn còn TÊN CHI ("Tý (23h–1h)" → "Tý") cho danh sách gọn.
  const goodChi = day.aus.goodHours.map((h) => h.split(" (")[0]);
  const [showWhy, setShowWhy] = useState(false);

  // Dòng thông tin phụ ghép theo tuỳ chọn hiển thị.
  const meta = [
    t`Âm lịch ${day.lunar.day}/${day.lunar.month}${day.lunar.leap ? t` (nhuận)` : ""}`,
    prefs.truc ? t`Trực ${day.truc.name}` : null,
    prefs.tu ? `Sao ${day.tu.short}` : null,
    prefs.tietKhi && day.tietKhi ? t`Tiết ${day.tietKhi}` : null,
    t`Năm ${day.canChi.year}`,
  ].filter(Boolean);

  return (
    <li className="flex gap-3 rounded-md border bg-card shadow-sm p-3">
      {/* Tờ lịch dương — gọn */}
      <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-md bg-primary/5 py-1 text-primary">
        <span className="text-xs font-semibold uppercase tracking-wide">
          {weekdayName(day.weekday, "short")}
        </span>
        <span className="text-2xl font-bold leading-none tabular-nums">
          {day.solar.day}
        </span>
        <span className="text-xs text-muted-foreground">
          Th{day.solar.month}
        </span>
      </div>

      {/* Chi tiết — mỗi thông tin 1 dòng, không ô bọc */}
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-start gap-1">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 pt-0.5">
          <span className="font-semibold">
            {weekdayName(day.weekday)}, {day.solar.day}/{day.solar.month}
          </span>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {t`Ngày tốt`}
          </span>

          </div>

          {/* Nút (?) — bấm để xem lý do vì sao là ngày tốt (tooltip). */}
          <span className="relative -mr-2 -mt-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowWhy((v) => !v)}
              aria-label={t`Vì sao là ngày tốt?`}
              aria-expanded={showWhy}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-hover hover:text-primary"
            >
              <IconHelp className="h-4 w-4" />
            </button>
            {showWhy && (
              <>
                {/* Nền trong suốt bắt click ra ngoài để đóng. */}
                <button
                  type="button"
                  aria-hidden="true"
                  tabIndex={-1}
                  onClick={() => setShowWhy(false)}
                  className="fixed inset-0 z-10 cursor-default"
                />
                <div
                  role="tooltip"
                  className="absolute left-0 top-7 z-20 w-64 rounded-md border bg-card p-3 text-sm leading-relaxed shadow-lg"
                >
                  <span className="mb-0.5 block font-semibold text-primary">
                    {t`Vì sao đẹp?`}
                  </span>
                  {day.reason}
                  {prefs.tu && (
                    <span className="mt-1.5 block text-muted-foreground">
                      Sao {day.tu.name} (
                      {day.tu.good ? t`cát tinh` : "hung tinh"}) — {day.tu.note}
                    </span>
                  )}
                </div>
              </>
            )}
          </span>
        </div>

        <p className="text-sm text-muted-foreground">{meta.join(" · ")}</p>

        {prefs.hoangDao && goodChi.length > 0 && (
          <p className="text-sm text-muted-foreground">
            <Trans>Giờ tốt: {goodChi.join(" · ")}</Trans>
          </p>
        )}
      </div>
    </li>
  );
}
