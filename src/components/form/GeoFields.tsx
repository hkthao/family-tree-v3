import { useLingui } from "@lingui/react/macro";

import { ActionRow } from "@/components/form/ActionRow";
import { TextField } from "@/components/form/TextField";
import { IconCompass, IconMapPin } from "@/components/icons";

/** Toạ độ trên bản đồ: ba hàng của nhóm form (vĩ độ, kinh độ, lấy vị trí hiện tại). Đặt trong một FormSection. */
export function GeoFields({ idPrefix, lat, lng, onLat, onLng, onLocate, note }: {
  idPrefix: string;
  lat: string;
  lng: string;
  onLat: (value: string) => void;
  onLng: (value: string) => void;
  onLocate: () => void;
  note?: string;
}) {
  const { t } = useLingui();
  return (
    <>
      <TextField id={`${idPrefix}-lat`} label={t`Vĩ độ (tuỳ chọn)`} icon={<IconCompass />} inputMode="decimal" placeholder={t`Chạm để nhập`} value={lat} onChange={(e) => onLat(e.target.value)} />
      <TextField id={`${idPrefix}-lng`} label={t`Kinh độ (tuỳ chọn)`} icon={<IconCompass />} inputMode="decimal" placeholder={t`Chạm để nhập`} value={lng} onChange={(e) => onLng(e.target.value)} />
      <ActionRow icon={<IconMapPin />} label={t`Lấy vị trí hiện tại`} note={note} onClick={onLocate} data-edit-only />
    </>
  );
}
