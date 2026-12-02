import { useState } from "react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichSelect } from "@/components/ui/rich-select";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ItemInput } from "@/lib/queries/occasions";
import {
  addDays,
  CATEGORIES,
  CATEGORY_LABEL,
  type ItemCategory,
} from "@/lib/occasions/templates";

import { t } from "@lingui/core/macro";

const MS = 86_400_000;
const toUtc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
/** Số ngày lệch của `date` so với ngày chính `anchor`. */
export const offsetOf = (anchor: string, date: string) =>
  Math.round((toUtc(date) - toUtc(anchor)) / MS);

/** Form thêm / sửa một việc trong lịch dịp lễ (admin / editor). Ngày nhập dạng lịch, lưu thành số ngày lệch so với ngày chính. */
export function OccasionItemForm({
  anchor,
  initial,
  defaultOffset,
  persons,
  onSave,
  onCancel,
  saving,
}: {
  anchor: string;
  initial?: ItemInput;
  defaultOffset: number;
  persons: { id: string; full_name: string; birth_year: number | null }[];
  onSave: (v: ItemInput) => void;
  onCancel: () => void;
  saving?: boolean;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [date, setDate] = useState(
    addDays(anchor, initial?.offset_days ?? defaultOffset),
  );
  const [time, setTime] = useState(initial?.time_of_day ?? "");
  const [category, setCategory] = useState<ItemCategory>(
    initial?.category ?? "khac",
  );
  const [wholeClan, setWholeClan] = useState(initial?.whole_clan ?? false);
  const [assignee, setAssignee] = useState(initial?.assignee_person_id ?? "");

  const off = offsetOf(anchor, date);
  const valid = title.trim().length > 0 && off >= -120 && off <= 120;

  return (
    <form
      className="space-y-3 rounded-xl border border-primary/40 bg-card p-3 sm:p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onSave({
          title: title.trim(),
          note: note.trim() || null,
          offset_days: off,
          time_of_day: time || null,
          category,
          whole_clan: wholeClan,
          assignee_person_id: wholeClan ? null : assignee || null,
        });
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="oi-title">{t`Tên việc`}</Label>
        <Input
          id="oi-title"
          value={title}
          maxLength={200}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="oi-date">{t`Ngày`}</Label>
          <DatePicker
            id="oi-date"
            value={date}
            onChange={(iso) => iso && setDate(iso)}
          />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="oi-time">{t`Giờ (tuỳ chọn)`}</Label>
          <Input
            id="oi-time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
        <div className="col-span-2 min-w-0 space-y-1.5 sm:col-span-1">
          <Label>{t`Loại`}</Label>
          <Select
            value={category}
            aria-label={t`Loại`}
            onChange={(e) => setCategory(e.target.value as ItemCategory)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="oi-note">{t`Ghi chú`}</Label>
        <Textarea
          id="oi-note"
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <label className="flex cursor-pointer items-center gap-2.5 text-sm">
        <input
          type="checkbox"
          checked={wholeClan}
          onChange={(e) => setWholeClan(e.target.checked)}
          className="h-5 w-5 accent-primary"
        />
        {t`Việc của cả họ (không giao cho một người)`}
      </label>
      {!wholeClan && (
        <RichSelect
          label={t`Người lo`}
          ariaLabel={t`Người lo`}
          value={assignee}
          onChange={setAssignee}
          searchable
          searchPlaceholder={t`Gõ tên để lọc (không cần dấu)`}
          options={[
            { value: "", label: t`Chưa giao` },
            ...persons.map((p) => ({
              value: p.id,
              label: p.full_name,
              description: p.birth_year ? String(p.birth_year) : undefined,
            })),
          ]}
        />
      )}
      <div className="flex justify-end gap-2 border-t pt-3">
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
          type="submit"
          size="sm"
          className="px-3 text-sm"
          disabled={!valid || saving}
        >
          {saving ? t`Đang lưu…` : t`Lưu`}
        </Button>
      </div>
    </form>
  );
}
