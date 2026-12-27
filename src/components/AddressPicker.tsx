import { useQuery } from "@tanstack/react-query";
import { FilterableSelect } from "@/components/FilterableSelect";
import { RichSelect } from "@/components/ui/rich-select";
import { IconHome, IconMapPin } from "@/components/icons";
import { Label } from "@/components/ui/label";
import { queryKeys } from "@/lib/queries/keys";
import {
  listProvinces,
  listWardsOfProvince,
  VN_WARD_KIND_LABEL,
} from "@/lib/queries/vnDivisions";

import { t } from "@lingui/core/macro";
export interface AddressValue {
  province_code: string | null;
  ward_code: string | null;
}

/**
 * Chọn Tỉnh/thành → Xã/phường từ danh mục có sẵn (34 tỉnh, 3.321 xã/phường). Đổi tỉnh thì xã bị
 * xoá. Danh sách xã dài (tới vài trăm) nên có ô lọc gõ không dấu. Khoá toàn bộ khi nằm trong
 * `<fieldset disabled>` (chế độ xem) — không cần prop riêng.
 */
export function AddressPicker({
  value,
  onChange,
  idPrefix = "addr",
  rows,
}: {
  /** Hai hàng để đặt trong một `FormSection` (form người); mặc định là hai ô có nhãn ngoài. */
  rows?: boolean;
  value: AddressValue;
  onChange: (next: AddressValue) => void;
  idPrefix?: string;
}) {
  const { data: provinces = [] } = useQuery({
    queryKey: queryKeys.vnProvinces(),
    queryFn: () => listProvinces(),
    staleTime: 60 * 60_000,
  });
  const { data: wards = [] } = useQuery({
    queryKey: ["vn-wards-of", value.province_code],
    queryFn: () => listWardsOfProvince(value.province_code!),
    enabled: !!value.province_code,
    staleTime: 60 * 60_000,
  });

  const wardEmpty = value.province_code ? t`Chưa chọn` : t`Chọn tỉnh / thành trước`;
  const setProvince = (code: string) => onChange({ province_code: code || null, ward_code: null });
  const setWard = (code: string) => onChange({ province_code: value.province_code, ward_code: code || null });
  const provinceOptions = provinces.map((p) => ({ value: p.code, label: p.name }));
  const wardOptions = wards.map((w) => ({ value: w.code, label: `${VN_WARD_KIND_LABEL[w.kind]} ${w.name}` }));

  if (rows) {
    return (
      <>
        <RichSelect
          variant="row"
          searchable
          icon={<IconMapPin />}
          id={`${idPrefix}-province`}
          label={t`Tỉnh / Thành phố`}
          ariaLabel={t`Tỉnh / Thành phố`}
          searchPlaceholder={t`Gõ để lọc tỉnh / thành (không cần dấu)`}
          value={value.province_code ?? ""}
          onChange={setProvince}
          options={[{ value: "", label: t`Chưa chọn` }, ...provinceOptions]}
        />
        <RichSelect
          variant="row"
          searchable
          icon={<IconHome />}
          id={`${idPrefix}-ward`}
          label={t`Xã / Phường`}
          ariaLabel={t`Xã / Phường`}
          searchPlaceholder={t`Gõ để lọc xã / phường (không cần dấu)`}
          disabled={!value.province_code}
          value={value.ward_code ?? ""}
          onChange={setWard}
          options={[{ value: "", label: wardEmpty }, ...wardOptions]}
        />
      </>
    );
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-province`}>{t`Tỉnh / Thành phố`}</Label>
        <FilterableSelect
          id={`${idPrefix}-province`}
          icon={<IconMapPin />}
          value={value.province_code ?? ""}
          onChange={setProvince}
          options={provinceOptions}
          emptyLabel={t`Chưa chọn`}
          filterLabel={t`Lọc tỉnh / thành phố`}
          filterPlaceholder={t`Gõ để lọc tỉnh / thành (không cần dấu)`}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-ward`}>{t`Xã / Phường`}</Label>
        <FilterableSelect
          id={`${idPrefix}-ward`}
          icon={<IconHome />}
          value={value.ward_code ?? ""}
          disabled={!value.province_code}
          onChange={setWard}
          options={wardOptions}
          emptyLabel={wardEmpty}
          filterLabel={t`Lọc xã / phường`}
          filterPlaceholder={t`Gõ để lọc xã / phường (không cần dấu)`}
        />
      </div>
    </div>
  );
}
