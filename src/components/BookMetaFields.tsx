import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { msg, t } from "@lingui/core/macro";
import { lazyAs } from "@/lib/i18n/lazy";
import {
  IconBuildings,
  IconCalendar,
  IconClock,
  IconHome,
  IconMapPin,
  IconPhone,
  IconUser,
  IconUsers,
} from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ClanBookTexts } from "@/lib/queries/clan-book";

const FIELDS: {
  key: keyof ClanBookTexts;
  label: string;
  placeholder: string;
  hint?: string;
  max: number;
}[] = lazyAs<{
  key: keyof ClanBookTexts;
  label: string;
  placeholder: string;
  hint?: string;
  max: number;
}[]>([
  {
    key: "place_line",
    label: msg`Địa danh dưới tựa sách`,
    placeholder: msg`Thôn La Cầu, xã Mỹ Thọ, huyện Bình Lục, tỉnh Hà Nam`,
    hint: msg`Ghi từ thôn/xã/huyện đến tỉnh theo địa danh hành chính đương thời để người tìm không nhầm lẫn.`,
    max: 300,
  },
  {
    key: "origin_place",
    label: msg`Nguyên quán / tổ quán`,
    placeholder: msg`Nơi phát tích của dòng họ`,
    max: 300,
  },
  {
    key: "ancestral_hall",
    label: msg`Nhà thờ họ`,
    placeholder: msg`Tên và địa chỉ nhà thờ họ (từ đường)`,
    max: 300,
  },
  {
    key: "ancestor_anniversary",
    label: msg`Ngày giỗ tổ`,
    placeholder: msg`Vd: 10 tháng 3 âm lịch`,
    max: 100,
  },
  {
    key: "chief_name",
    label: msg`Trưởng họ / người chủ trì`,
    placeholder: msg`Họ tên`,
    max: 200,
  },
  {
    key: "compilers",
    label: msg`Ban biên soạn`,
    placeholder: msg`Họ tên những người biên soạn`,
    max: 500,
  },
  {
    key: "compiled_year",
    label: msg`Năm biên soạn`,
    placeholder: "Vd: 2026",
    max: 20,
  },
  {
    key: "contact",
    label: msg`Liên hệ`,
    placeholder: msg`Số điện thoại / email người giữ phả`,
    max: 300,
  },
]);

/** Các ô thông tin biên soạn của sổ gia phả — dùng ở form tạo và trang Sổ gia phả. */
/** Icon từng ô (quy ước: mọi ô nhập có icon — docs/design-language.md). Tách khỏi FIELDS vì lazyAs xử lý chuỗi dịch. */
const FIELD_ICON: Record<string, JSX.Element> = {
  place_line: <IconMapPin />,
  origin_place: <IconHome />,
  ancestral_hall: <IconBuildings />,
  ancestor_anniversary: <IconCalendar />,
  chief_name: <IconUser />,
  compilers: <IconUsers />,
  compiled_year: <IconClock />,
  contact: <IconPhone />,
};

export function BookMetaFields({
  value,
  onChange,
  disabled,
  idPrefix = "meta",
  grouped = false,
}: {
  value: ClanBookTexts;
  onChange: (next: ClanBookTexts) => void;
  disabled?: boolean;
  idPrefix?: string;
  grouped?: boolean;
}) {
  if (grouped) {
    const placeholders: Partial<Record<keyof ClanBookTexts, string>> = {
      place_line: t`Thôn, xã, huyện, tỉnh`,
      ancestral_hall: t`Tên, địa chỉ nhà thờ`,
      compiled_year: t`Vd: 2026`,
      contact: t`Số điện thoại, email`,
    };
    return (
      <FormSection>
        {FIELDS.map((f) => (
          <TextField
            key={f.key}
            id={`${idPrefix}-${f.key}`}
            label={f.label}
            note={f.hint}
            icon={FIELD_ICON[f.key]}
            maxLength={f.max}
            disabled={disabled}
            placeholder={placeholders[f.key] ?? f.placeholder}
            value={value[f.key] ?? ""}
            onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
          />
        ))}
      </FormSection>
    );
  }
  return (
    <div className="space-y-6">
      {FIELDS.map((f) => (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-${f.key}`}>{f.label}</Label>
          {f.hint ? (
            <p className="text-xs text-muted-foreground">{f.hint}</p>
          ) : null}
          <Input
            id={`${idPrefix}-${f.key}`}
            icon={FIELD_ICON[f.key]}
            maxLength={f.max}
            disabled={disabled}
            placeholder={f.placeholder}
            value={value[f.key] ?? ""}
            onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
          />
        </div>
      ))}
    </div>
  );
}
