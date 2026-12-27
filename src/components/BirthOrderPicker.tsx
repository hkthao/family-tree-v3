import { useEffect, useState, type ReactNode } from "react";

import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { IconList } from "@/components/icons";
import { RichSelect } from "@/components/ui/rich-select";

import { t } from "@lingui/core/macro";
// Một hàng chọn như mọi ô khác (bản vẽ ONganSuaNguoiCay): Chưa rõ / Con cả / 2–6 / Khác…
// "Khác…" mở thêm một hàng gõ số (≥ 7). Chuỗi rỗng = chưa rõ.

const QUICK_ORDERS = [1, 2, 3, 4, 5, 6];

interface Props {
  value: string;
  onChange: (v: string) => void;
  /** Câu giải thích dưới hàng, nằm trong thẻ. Truyền null để ẩn. */
  helper?: string | null;
  /** DOM id của hàng chọn; ô gõ số dùng `${inputId}_other`. */
  inputId?: string;
  /** Các hàng khác đứng chung thẻ. */
  children?: ReactNode;
}

export function BirthOrderPicker({
  value,
  onChange,
  helper = t`Bỏ trống nếu không rõ — app xếp theo năm sinh.`,
  inputId = "birth_order",
  children,
}: Props) {
  const n = Number(value);
  const hasValue = value !== "" && Number.isFinite(n) && n >= 1;
  const isOther = hasValue && n >= 7;
  const [otherOpen, setOtherOpen] = useState(isOther);

  // Mở lại ô gõ số khi giá trị nạp từ máy chủ / phía cha là từ 7 trở lên.
  useEffect(() => {
    if (isOther) setOtherOpen(true);
  }, [isOther]);

  const showOther = otherOpen || isOther;

  return (
    <FormSection>
      <RichSelect
        variant="row"
        searchable
        icon={<IconList />}
        id={inputId}
        label={t`Con thứ mấy`}
        ariaLabel={t`Con thứ mấy`}
        value={showOther ? "other" : hasValue ? String(n) : "none"}
        onChange={(next) => {
          setOtherOpen(next === "other");
          // Sang "Khác…" thì bỏ số 1–6 để ô gõ bắt đầu trống.
          if (next === "other") {
            if (hasValue && n < 7) onChange("");
          } else onChange(next === "none" ? "" : next);
        }}
        options={[
          { value: "none", label: t`Chưa rõ` },
          ...QUICK_ORDERS.map((k) => ({
            value: String(k),
            label: k === 1 ? t`Con cả` : String(k),
          })),
          { value: "other", label: t`Khác…` },
        ]}
      />
      {showOther && (
        <TextField
          id={`${inputId}_other`}
          label={t`Con thứ (từ 7 trở lên)`}
          icon={<IconList />}
          type="number"
          inputMode="numeric"
          min={7}
          max={50}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t`Nhập số (≥ 7)`}
        />
      )}
      {helper && <p className="field-row-note !pt-0 pl-[46px] pr-3.5">{helper}</p>}
      {children}
    </FormSection>
  );
}
