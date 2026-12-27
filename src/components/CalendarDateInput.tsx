import { useMemo, useState } from "react";

import { CheckRow } from "@/components/form/CheckRow";
import { SegmentedRadio } from "@/components/form/SegmentedRadio";
import { IconChevronRight, IconX } from "@/components/icons";
import { RichSelect } from "@/components/ui/rich-select";
import { NumericInput } from "@/components/ui/numeric-input";
import { Label } from "@/components/ui/label";
import {
  canChiToYears,
  parseCanChi,
  yearToCanChi,
  type CanChi,
} from "@/lib/canChi";
import {
  convertPartsAcrossCalendars,
  type CalendarDateValue,
  type CalendarMode,
} from "@/lib/personDates";
import { formatLunarDate, solarStringToLunar } from "@/lib/lunarDate";
import { dateFromParts, formatPartialDate } from "@/lib/partialDate";

import { t } from "@lingui/core/macro";

const DATE_PART =
  "h-[32px] rounded-none border-0 bg-transparent dark:bg-transparent px-0 text-center text-[20px] font-semibold lg:h-[32px] lg:text-[20px]";

interface Props {
  /** Visible legend, e.g. "Ngày sinh". */
  label: string;
  /** id prefix; each sub-input gets `${idPrefix}-year` etc. */
  idPrefix: string;
  value: CalendarDateValue;
  onChange: (next: CalendarDateValue) => void;
  helperText?: string;
  /** Chế độ xem (chỉ đọc): ẩn lời hướng dẫn và nút chuyển lịch Âm. */
  hideHelp?: boolean;
  /**
   * false = ô này chỉ nhập dương lịch (vd. ngày sinh): ẩn lựa chọn Dương/Âm. Nếu giá trị đang có là âm lịch (bản ghi
   * cũ nhập bằng âm lịch) thì vẫn hiện lựa chọn để xem và đổi lại được, không giấu dữ liệu.
   */
  allowLunar?: boolean;
  /**
   * Year to bias can-chi disambiguation toward (Bính Thìn matches
   * 1856/1916/1976/2036 — we pick the candidate nearest to this).
   * Pass focal's birth year for edit, or focal ± ~25 when adding a
   * child / parent. Defaults to "30 years ago", a reasonable guess
   * for adults in a gia phả.
   */
  referenceYear?: number;
}

/**
 * Calendar-aware date input. A tab strip lets the user pick which
 * calendar they're typing in (Dương = Gregorian, Âm = Vietnamese
 * lunar). The 3 sub-fields stay the same — only the interpretation
 * changes. A "Tháng nhuận" checkbox appears in lunar mode for the
 * rare leap-month case (e.g., nhuận tháng 4).
 *
 * Below the inputs a preview line shows the same date in the OTHER
 * calendar so users orienting by tombstone vs almanac can sanity
 * check. The preview is read-only — typing always goes through the
 * active calendar.
 *
 * Switching tabs re-derives the parts in the new calendar when the
 * conversion is possible (full ymd input). On partial input the
 * inputs reset blank so the user doesn't see a stale value in the
 * wrong calendar.
 */
export function CalendarDateInput({
  label,
  idPrefix,
  value,
  onChange,
  helperText,
  hideHelp = false,
  allowLunar = true,
  referenceYear,
}: Props) {
  const isLunar = value.mode === "lunar";
  // Can-chi: danh sách 60 năm Can Chi chọn được (có ô lọc không dấu), ẩn mặc định vì ô số mới là cách nhập chính
  // (bàn phím số trên điện thoại). Chọn xong thì tự đặt năm gần `referenceYear` nhất, và chip cho đổi đời (±60 năm).
  const [canChiUiOpen, setCanChiUiOpen] = useState(false);
  const [canChiName, setCanChiName] = useState("");
  // Giữ cặp đã phân tích để chip đưa ra các năm cùng Can Chi mà không phải phân tích lại.
  const [canChi, setCanChi] = useState<CanChi | null>(null);
  const defaultReferenceYear = referenceYear ?? new Date().getFullYear() - 30;

  function onCanChiPick(name: string) {
    setCanChiName(name);
    const parsed = name ? parseCanChi(name) : null;
    if (!parsed) {
      setCanChi(null);
      return;
    }
    const years = canChiToYears(parsed);
    if (years.length === 0) return;
    let best = years[0];
    let bestDist = Math.abs(best - defaultReferenceYear);
    for (const y of years) {
      const d = Math.abs(y - defaultReferenceYear);
      if (d < bestDist) {
        best = y;
        bestDist = d;
      }
    }
    setCanChi(parsed);
    onChange({
      ...value,
      parts: { ...value.parts, year: String(best) },
    });
  }

  function setMode(nextMode: CalendarMode) {
    if (nextMode === value.mode) return;
    const converted = convertPartsAcrossCalendars(
      value.parts,
      value.mode,
      value.isLeap,
    );
    if (converted) {
      onChange({
        mode: nextMode,
        parts: converted.parts,
        isLeap: converted.isLeap,
      });
    } else {
      // Không convert được (ngày còn dở/không hợp lệ): CHỈ đổi nhãn lịch
      // và GIỮ nguyên phần đã gõ — tránh xoá trắng làm mất công người dùng.
      onChange({
        mode: nextMode,
        parts: value.parts,
        isLeap: value.isLeap,
      });
    }
  }

  // Preview text — show the same date in the other calendar to help
  // the user orient.
  const preview = useMemo(() => buildPreview(value), [value]);
  const legendId = `${idPrefix}-legend`;
  const showCanChi = !hideHelp && (canChiUiOpen || !!canChi);

  return (
    <div role="group" aria-labelledby={legendId} className="min-w-0 space-y-1.5">
      <span id={legendId} className="block px-1 text-[15px] font-bold">
        {label}
      </span>
      {/* Chọn lịch bằng thanh đoạn (bản vẽ ONhapNgay). Chế độ xem chỉ ghi chú khi là âm lịch. */}
      {hideHelp ? (
        isLunar ? (
          <p className="text-sm text-muted-foreground">{t`Âm lịch`}</p>
        ) : null
      ) : !allowLunar && !isLunar ? null : (
        <SegmentedRadio
          name={`${idPrefix}-calendar`}
          label={t`Chọn lịch`}
          value={isLunar ? "lunar" : "solar"}
          options={[
            ["lunar", t`Âm lịch`],
            ["solar", t`Dương lịch`],
          ]}
          onChange={setMode}
        />
      )}

      {/* Một thẻ: ba ô ngày/tháng/năm, rồi các hàng tháng nhuận và chọn theo Can Chi. */}
      <div className="date-card rounded-[16px] bg-card [&>.check-row]:border-t-[0.5px] [&>.check-row]:border-solid [&>.check-row]:border-[color:var(--ke)]">
      {/* icon-audit: ok — ba ô hẹp dưới 100px, nhãn đã nằm ngay trên, ba icon lịch giống nhau chỉ gây rối */}
      <div className="date-parts grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] [&>div+div]:border-l-[0.5px] [&>div+div]:border-[color:var(--ke)]">
        <div className="grid min-w-0 px-[4px] pb-[5px] pt-[7px] text-center">
          <Label htmlFor={`${idPrefix}-day`} className="text-xs font-normal text-muted-foreground">
            {t`Ngày`}
          </Label>
          <NumericInput
            id={`${idPrefix}-day`}
            value={value.parts.day}
            onChange={(v) =>
              onChange({
                ...value,
                parts: { ...value.parts, day: v },
              })
            }
            min={1}
            max={isLunar ? 30 : 31}
            className={DATE_PART}
            placeholder="—"
          />
        </div>
        {/* icon-audit: ok — xem ghi chú ở ô Ngày phía trên */}
        <div className="grid min-w-0 px-[4px] pb-[5px] pt-[7px] text-center">
          <Label htmlFor={`${idPrefix}-month`} className="text-xs font-normal text-muted-foreground">
            {t`Tháng`}
          </Label>
          <NumericInput
            id={`${idPrefix}-month`}
            value={value.parts.month}
            onChange={(v) =>
              onChange({
                ...value,
                parts: { ...value.parts, month: v },
              })
            }
            min={1}
            max={12}
            className={DATE_PART}
            placeholder="—"
          />
        </div>
        {/* icon-audit: ok — xem ghi chú ở ô Ngày phía trên */}
        <div className="grid min-w-0 px-[4px] pb-[5px] pt-[7px] text-center">
          <Label htmlFor={`${idPrefix}-year`} className="text-xs font-normal text-muted-foreground">
            {t`Năm`}
          </Label>
          <NumericInput
            id={`${idPrefix}-year`}
            data-testid={`${idPrefix}-year-input`}
            value={value.parts.year}
            onChange={(v) =>
              onChange({
                ...value,
                parts: { ...value.parts, year: v },
              })
            }
            min={1}
            max={9999}
            className={DATE_PART}
            placeholder="vd 1980"
          />
        </div>
      </div>

      {isLunar && (
        <CheckRow
          label={t`Tháng nhuận`}
          checked={value.isLeap}
          onChange={(e) => onChange({ ...value, isLeap: e.target.checked })}
        />
      )}
      {!hideHelp &&
        (showCanChi ? (
          // Ô chọn nằm liền trong thẻ ngày: bỏ viền riêng để cao bằng các hàng khác; nút tắt nằm cùng hàng.
          <div className="flex items-center border-t-[0.5px] border-[color:var(--ke)] pr-2 [&_.select-row]:rounded-none [&_.select-row]:border-0 [&_.select-row]:bg-transparent">
            <div className="min-w-0 flex-1">
              <RichSelect
                searchable
                label={t`Năm Can Chi`}
                ariaLabel={t`Năm theo Can Chi`}
                value={canChiName}
                onChange={onCanChiPick}
                searchPlaceholder={t`Gõ để lọc, ví dụ: binh thin`}
                options={[
                  { value: "", label: t`Chọn Can Chi…` },
                  ...CAN_CHI_NAMES.map((n) => ({ value: n, label: n })),
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setCanChi(null);
                setCanChiName("");
                setCanChiUiOpen(false);
              }}
              aria-label={t`Không dùng Can Chi nữa`}
              title={t`Không dùng Can Chi nữa`}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-soft lg:size-8"
            >
              <IconX className="size-[18px]" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setCanChiUiOpen(true)}
            className="flex min-h-12 w-full items-center justify-between gap-2 border-t-[0.5px] border-[color:var(--ke)] px-3.5 text-left text-base"
          >
            {t`Chọn năm theo Can Chi`}
            <IconChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        ))}
      </div>

      {preview && <p className="px-1 text-sm text-muted-foreground">{preview}</p>}
      {!hideHelp && (
        <p className="px-1 text-[13px] text-muted-foreground">
          {helperText ?? t`Chỉ nhớ năm cũng được — bỏ trống ngày, tháng.`}
        </p>
      )}

      {showCanChi && canChi && /^\d+$/.test(value.parts.year) && (
        <CanChiChip
          parsed={canChi}
          pickedYear={Number(value.parts.year)}
          onPick={(y) =>
            onChange({
              ...value,
              parts: { ...value.parts, year: String(y) },
            })
          }
        />
      )}
    </div>
  );
}

/** 60 năm Can Chi theo thứ tự chu kỳ (Giáp Tý … Quý Hợi), lấy từ chu kỳ bắt đầu 1984. */
const CAN_CHI_NAMES = Array.from({ length: 60 }, (_, i) =>
  yearToCanChi(1984 + i),
);

function CanChiChip({
  parsed,
  pickedYear,
  onPick,
}: {
  parsed: CanChi;
  pickedYear: number;
  onPick: (y: number) => void;
}) {
  const label = yearToCanChi(pickedYear);
  // Surface ±1 cycle (60y) on each side of the pick so users can
  // bump to "đời trước" / "đời sau" without re-typing. Showing all
  // 4-5 candidates in [1700, now+5] would be noisy.
  const candidates = canChiToYears(parsed).filter(
    (y) => Math.abs(y - pickedYear) <= 60,
  );
  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <p className="text-base">
        {t`Năm ${label} có thể là năm nào? Bấm vào năm đúng:`}
      </p>
      <div className="flex flex-wrap gap-2">
        {candidates.map((y) => (
          <button
            key={y}
            type="button"
            onClick={() => onPick(y)}
            aria-pressed={y === pickedYear}
            className={`min-h-10 min-w-[4.5rem] rounded-lg border px-3 text-base ${
              y === pickedYear
                ? "border-primary bg-primary font-semibold text-primary-foreground"
                : "bg-card hover:bg-soft"
            }`}
          >
            {y}
          </button>
        ))}
      </div>
    </div>
  );
}

function buildPreview(v: CalendarDateValue): string {
  // For solar mode: show the lunar equivalent when full ymd.
  if (v.mode === "solar") {
    if (!v.parts.year || !v.parts.month || !v.parts.day) return "";
    let solar;
    try {
      solar = dateFromParts(v.parts);
    } catch {
      return "";
    }
    if (!solar.date || solar.precision !== "day") return "";
    const lun = solarStringToLunar(solar.date);
    if (!lun) return "";
    return `= ${formatLunarDate(lun)}`;
  }

  // Lunar mode: show the Gregorian equivalent.
  if (!v.parts.year || !v.parts.month || !v.parts.day) return "";
  const conv = convertPartsAcrossCalendars(v.parts, "lunar", v.isLeap);
  if (!conv) return "";
  const solarStr = formatPartialDate({
    date: `${conv.parts.year.padStart(4, "0")}-${conv.parts.month.padStart(2, "0")}-${conv.parts.day.padStart(2, "0")}`,
    precision: "day",
  });
  return solarStr ? t`= ${solarStr} dương lịch` : "";
}
