import { useId } from "react";

import { FormSection } from "@/components/form/FormSection";
import { SegmentedRadio } from "@/components/form/SegmentedRadio";
import { IconUsers } from "@/components/icons";
import { t } from "@lingui/core/macro";

/**
 * Chọn giới tính — MỘT kiểu duy nhất cho mọi form: một hàng có icon và nhãn như mọi ô nhập, bên dưới là thanh hai
 * đoạn Nam / Nữ cùng bề rộng với thanh Âm / Dương. Bên trong vẫn là radio nên bàn phím và trình đọc màn hình dùng
 * như cũ; mỗi nhóm có `name` riêng nên nhiều form không đè nhau.
 */
export function GenderRadioGroup({
  value,
  onChange,
}: {
  value: "M" | "F";
  onChange: (g: "M" | "F") => void;
}) {
  const id = useId();
  return (
    <FormSection>
      <div className="field-row gender-row">
        <span aria-hidden="true" className="field-row-icon">
          <IconUsers />
        </span>
        <span aria-hidden="true" className="field-row-label">{t`Giới tính`}</span>
        <div className="field-row-control">
          <SegmentedRadio
            name={`${id}-gender`}
            label={t`Giới tính`}
            value={value}
            options={[
              ["M", t`Nam`],
              ["F", t`Nữ`],
            ]}
            onChange={onChange}
            className="segmented-radio--sm segmented-radio--pair"
          />
        </div>
      </div>
    </FormSection>
  );
}
