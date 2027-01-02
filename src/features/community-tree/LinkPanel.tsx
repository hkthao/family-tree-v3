import { Trans } from "@lingui/react/macro";
import { FormSection } from "@/components/form/FormSection";
import { TextAreaField } from "@/components/form/TextAreaField";
import { SelectRow } from "@/components/form/SelectRow";
import { FilterableSelect } from "@/components/FilterableSelect";
import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { IconTree, IconUsers, IconX } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Textarea } from "@/components/ui/textarea";

import { communityErrorText, linkPropose, searchPeople } from "./api";
import type { CommunityListItem, CommunityPerson, LinkMode } from "./types";

/**
 * Ngăn kéo "Nối với người đã có": tìm một người trong cây rồi chọn quan hệ với người đang xem (là con của / là cha mẹ của / là vợ chồng của).
 * Bậc Tin cậy trở lên, hoặc người sở hữu cả hai bên, nối ngay; còn lại gửi ĐỀ XUẤT cho chủ bên kia duyệt. Server kiểm vòng, tuổi, vai còn trống.
 */
export function LinkPanel({
  person,
  onClose,
  onDone,
}: {
  person: CommunityPerson | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [mode, setMode] = useState<LinkMode>("child_of");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<CommunityListItem | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { data } = useQuery({
    queryKey: ["community", "linksearch", q],
    queryFn: () =>
      searchPeople({ query: q, gender: "", sort: "ten", limit: 8, offset: 0 }),
    enabled: !!person && q.trim().length >= 2,
  });
  if (!person)
    return (
      <SidePanel open={false} onClose={onClose} title={t`Nối với người đã có`} subtitle={t`Chọn đúng người để nối.`}>
        {null}
      </SidePanel>
    );

  const items = (data?.items ?? []).filter((i) => i.id !== person.id);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!person || !picked || busy) return;
    setBusy(true);
    try {
      const r =
        mode === "child_of"
          ? await linkPropose("parent", person.id, picked.id, note.trim())
          : mode === "parent_of"
            ? await linkPropose("parent", picked.id, person.id, note.trim())
            : await linkPropose("spouse", person.id, picked.id, note.trim());
      toast.success(
        r.applied
          ? t`Đã nối vào cây.`
          : t`Đã gửi đề xuất nối. Chủ của người kia sẽ xem và chấp nhận.`,
      );
      setPicked(null);
      setQ("");
      setNote("");
      onDone();
      onClose();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SidePanel
      open
      onClose={onClose}
      title={t`Nối với người đã có`}
      subtitle={person.full_name}
    >
      <form onSubmit={submit} className="flex flex-1 flex-col space-y-4">
        <FormSection footer={<Trans>Hệ thống không tự nối khi bạn gửi đề xuất. Nối sai có thể báo cáo và hoàn tác. Cha mẹ phải sinh trước con và không tạo vòng.</Trans>}>
        <SelectRow
          id="ct-link-mode"
          label={t`Quan hệ`}
          icon={<IconTree className="h-4 w-4" />}
          value={mode}
          onChange={(e) => setMode(e.target.value as LinkMode)}
        >
          <option value="child_of">{t`${person.full_name} là con của…`}</option>
          <option value="parent_of">{t`${person.full_name} là cha / mẹ của…`}</option>
          <option value="spouse_of">{t`${person.full_name} là vợ / chồng của…`}</option>
        </SelectRow>
        <FilterableSelect
            id="ct-link-q"
            label={t`Tìm người trong cây`}
            aria-label={t`Tìm người trong cây`}
            icon={<IconUsers />}
            variant="row"
            withinDialog
            value={picked?.id ?? ""}
            onChange={(id) => {
              setPicked(items.find((i) => i.id === id) ?? null);
            }}
            onQueryChange={(query) => {
              setQ(query);
              setPicked(null);
            }}
            options={[...items, ...(picked && !items.some((i) => i.id === picked.id) ? [picked] : [])].map((i) => ({
              value: i.id,
              label: i.full_name,
              description: `${i.birth_year ?? "?"} – ${i.death_year ?? "?"}${i.birth_place ? ` · ${i.birth_place}` : ""}`,
            }))}
            emptyLabel={t`Gõ ít nhất 2 chữ đầu của tên…`}
            filterLabel={t`Tìm người trong cây`}
            filterPlaceholder={t`Gõ ít nhất 2 chữ đầu của tên…`}
          />
        <TextAreaField id="ct-link-note" label={t`Ghi chú`} icon={<IconTree />} note={t`Vì sao bạn nghĩ hai người này có quan hệ? Giúp chủ bên kia duyệt nhanh.`}>
          <Textarea
            id="ct-link-note"
            maxLength={300}
            placeholder={t`Vd: Theo gia phả giấy, cụ là con thứ ba của ông này`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </TextAreaField>
        </FormSection>
        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
            <IconX />
            <Trans>Huỷ</Trans>
          </Button>
          <Button type="submit" disabled={busy || !picked}>
            <IconTree className="mr-1.5 h-4 w-4" />
            {busy ? t`Đang gửi…` : t`Nối / gửi đề xuất`}
          </Button>
        </FormActions>
      </form>
    </SidePanel>
  );
}
