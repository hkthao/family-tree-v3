import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { FilterableSelect } from "@/components/FilterableSelect";
import { FormSection } from "@/components/form/FormSection";
import { IconUserPlus } from "@/components/icons";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { queryKeys } from "@/lib/queries/keys";
import { getKinshipIndex } from "@/lib/queries/kinship";
import { getPersonAddress, savePersonAddress } from "@/lib/queries/personAddresses";

import { t } from "@lingui/core/macro";

/** Gắn một người vào tỉnh đang xem trên Bản đồ (đặt "Nơi ở hiện tại"); xã và số nhà vẫn sửa ở Danh bạ. */
export function AddPersonToProvince({ clanId, userId, provinceCode, provinceName, present, nameOfProvince }: {
  clanId: string;
  userId: string;
  provinceCode: string;
  provinceName: string;
  /** Những người đã ở tỉnh này, không đưa vào danh sách chọn. */
  present: string[];
  nameOfProvince: (code: string) => string;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const askConfirm = useConfirm();
  const { data: index } = useQuery({
    queryKey: queryKeys.kinshipIndex(clanId, userId),
    queryFn: () => getKinshipIndex(clanId),
    enabled: !!userId,
    staleTime: 5 * 60_000,
  });
  const add = useMutation({
    mutationFn: async (personId: string) => {
      const name = index?.byId.get(personId)?.full_name ?? "";
      const old = await getPersonAddress(personId);
      const abroad = !!old && old.country !== "VN";
      // Đang có nơi ở khác: hỏi trước khi ghi đè, vì xã và số nhà cũ không còn đúng.
      if (old && (abroad || (old.province_code && old.province_code !== provinceCode))) {
        const from = abroad ? old.country : nameOfProvince(old.province_code!);
        const ok = await askConfirm({
          title: t`Chuyển ${name} sang ${provinceName}?`,
          description: t`Đang ghi nơi ở tại ${from}. Xã và địa chỉ chi tiết cũ sẽ bị xoá.`,
          confirmLabel: t`Chuyển`,
        });
        if (!ok) return null;
      }
      const same = old?.country === "VN" && old.province_code === provinceCode;
      await savePersonAddress(personId, {
        province_code: provinceCode,
        ward_code: same ? old.ward_code : null,
        street_detail: same || (old && !abroad && !old.province_code) ? old.street_detail : null,
      });
      return { personId, name };
    },
    onSuccess: (done) => {
      if (!done) return;
      qc.invalidateQueries({ queryKey: ["map-people", clanId] });
      qc.invalidateQueries({ queryKey: ["clan-map-stats", clanId] });
      qc.invalidateQueries({ queryKey: ["person-address", done.personId] });
      toast.success(t`Đã thêm ${done.name} vào ${provinceName}`);
    },
    onError: (e) => toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });
  const taken = new Set(present);
  return (
    <FormSection footer={t`Xã và địa chỉ chi tiết sửa ở Danh bạ.`}>
      <FilterableSelect
        id="map-add-person"
        variant="row"
        icon={<IconUserPlus />}
        label={t`Thêm người vào tỉnh này`}
        filterLabel={t`Tìm người`}
        emptyLabel={add.isPending ? t`Đang lưu…` : t`Chọn người`}
        value=""
        onChange={(personId) => { if (personId && !add.isPending) add.mutate(personId); }}
        options={(index?.ordered ?? [])
          .filter((p) => !taken.has(p.id))
          .map((p) => ({ value: p.id, label: p.full_name, description: p.birth_year ? String(p.birth_year) : undefined }))}
      />
    </FormSection>
  );
}
