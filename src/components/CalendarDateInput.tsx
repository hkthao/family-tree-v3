import { useMemo, useState } from "react";

import "@/components/form/form.css";

import { CheckRow } from "@/components/form/CheckRow";
import { SegmentedRadio } from "@/components/form/SegmentedRadio";
import { IconCalendar, IconChevronRight, IconX } from "@/components/icons";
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
  "h-[28px] w-full min-w-0 rounded-none border-0 bg-transparent px-0 text-[17px] focus:ring-0 lg:h-[28px] lg:text-[17px] dark:bg-transparent";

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

  const hasParts = !!(value.parts.day || value.parts.month || value.parts.year);

  function clearAll() {
    setCanChi(null);
    setCanChiName("");
    onChange({
      ...value,
      parts: { day: "", month: "", year: "" },
      isLeap: false,
    });
    // Nút vừa bấm biến mất: đưa con trỏ bàn phím về ô ngày.
    document.getElementById(`${idPrefix}-day`)?.focus();
  }

  function clearPart(part: "day" | "month" | "year") {
    if (part === "year") {
      setCanChi(null);
      setCanChiName("");
    }
    // Bỏ tháng thì cờ "nhuận" của tháng cũ cũng bỏ theo.
    onChange({
      ...value,
      parts: { ...value.parts, [part]: "" },
      isLeap: part === "month" ? false : value.isLeap,
    });
    document.getElementById(`${idPrefix}-${part}`)?.focus();
  }

  /** Nút ✕ trong ô: chỉ hiện khi ô đang nhập và đã có số (như ô nhập chung). */
  function clearButton(part: "day" | "month" | "year", name: string) {
    if (hideHelp || !value.parts[part]) return null;
    return (
      <button
        type="button"
        className="field-row-clear date-part-clear"
        aria-label={t`Xoá ${name}`}
        // Giữ con trỏ trong ô, để nút không biến mất trước khi bấm xong.
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => clearPart(part)}
      >
        <IconX />
      </button>
    );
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
    <div
      role="group"
      aria-labelledby={legendId}
      className="min-w-0 space-y-1.5"
    >
      {/* Một thẻ (bản vẽ ONhapNgay): hàng ngày có icon và nhãn như mọi ô nhập, rồi chọn lịch, tháng nhuận, Can Chi. */}
      <div className="date-card rounded-[16px] bg-card">
        {/* Hàng đầu: chọn lịch (thanh nhỏ) rồi tháng nhuận; hàng sau mới nhập ngày. Chế độ xem chỉ ghi chú khi là âm lịch. */}
        {hideHelp ? (
          isLunar ? (
            <p className="pt-2 pl-[46px] pr-4 text-sm text-muted-foreground">
              {value.isLeap ? t`Âm lịch, tháng nhuận` : t`Âm lịch`}
            </p>
          ) : null
        ) : !allowLunar && !isLunar ? null : (
          <div className="date-cal flex min-h-12 items-center gap-2 pl-[46px] pr-1">
            <SegmentedRadio
              name={`${idPrefix}-calendar`}
              label={t`Chọn lịch`}
              value={isLunar ? "lunar" : "solar"}
              options={[
                ["lunar", t`Âm`],
                ["solar", t`Dương`],
              ]}
              onChange={setMode}
              className="segmented-radio--sm segmented-radio--pair"
            />
            {/* Tháng nhuận chỉ có ở lịch âm, nên đứng sau phần chọn lịch. */}
            {isLunar && (
              <CheckRow
                label={t`Tháng nhuận`}
                checked={value.isLeap}
                onChange={(e) => onChange({ ...value, isLeap: e.target.checked })}
              />
            )}
          </div>
        )}

        <div className="field-row date-row">
          <span className="field-row-icon" aria-hidden="true">
            <IconCalendar />
          </span>
          <span id={legendId} className="field-row-label">
            {label}
          </span>
          {hasParts && !hideHelp && (
            <button
              type="button"
              onClick={clearAll}
              className="absolute right-1.5 top-0.5 h-7 rounded-full px-2 text-[13px] text-primary hover:bg-soft"
            >
              {t`Xoá ngày`}
            </button>
          )}
          <div className="field-row-control date-parts">
          {/* icon-audit: ok — một icon lịch chung cho cả hàng ở đầu */}
          <div className="date-part w-[4rem]">
            <Label htmlFor={`${idPrefix}-day`} className="sr-only">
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
              placeholder={t`Ngày`}
            />
            {clearButton("day", t`Ngày`)}
          </div>
          {/* icon-audit: ok — một icon lịch chung cho cả hàng ở đầu */}
          <div className="date-part w-[5.5rem]">
            <Label htmlFor={`${idPrefix}-month`} className="sr-only">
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
              placeholder={t`Tháng`}
            />
            {clearButton("month", t`Tháng`)}
          </div>
          {/* icon-audit: ok — một icon lịch chung cho cả hàng ở đầu */}
          <div className="date-part flex-1">
            <Label htmlFor={`${idPrefix}-year`} className="sr-only">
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
              placeholder={t`Năm`}
            />
            {clearButton("year", t`Năm`)}
          </div>
          </div>
        </div>

        {!hideHelp &&
          (showCanChi ? (
            // Ô chọn nằm liền trong thẻ ngày: bỏ viền riêng để cao bằng các hàng khác; nút tắt nằm cùng hàng.
            <div className="date-sub flex items-center pl-8 pr-2 [&_.select-row]:rounded-none [&_.select-row]:border-0 [&_.select-row]:bg-transparent">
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
                  // Đợi hàng "Chọn năm theo Can Chi" hiện lại rồi chuyển con trỏ sang.
                  requestAnimationFrame(() =>
                    document.getElementById(`${idPrefix}-can-chi`)?.focus(),
                  );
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
              id={`${idPrefix}-can-chi`}
              onClick={() => setCanChiUiOpen(true)}
              className="date-sub flex min-h-12 w-full items-center justify-between gap-2 pl-[46px] pr-3.5 text-left text-base"
            >
              {t`Chọn năm theo Can Chi`}
              <IconChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          ))}

        {/* Quy đổi lịch và câu hướng dẫn nằm trong thẻ, thẳng cột chữ. */}
        {(preview || !hideHelp) && (
          <div className="date-sub space-y-1 py-2 pl-[46px] pr-3.5 text-[13px] text-muted-foreground">
            {preview && <p className="text-sm text-foreground">{preview}</p>}
            {!hideHelp && <p>{helperText ?? t`Chỉ nhớ năm cũng được — bỏ trống ngày, tháng.`}</p>}
          </div>
        )}
      </div>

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
