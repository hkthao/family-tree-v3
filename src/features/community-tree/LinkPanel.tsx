import { Trans } from "@lingui/react/macro";
import { TextAreaField } from "@/components/form/TextAreaField";
import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { IconTree } from "@/components/icons";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { FormActions } from "@/components/ui/form-actions";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/select";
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
      <SidePanel open={false} onClose={onClose} title={t`Nối với người đã có`}>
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
        <OptionSelect<LinkMode>
          id="ct-link-mode"
          label={t`Quan hệ`}
          ariaLabel={t`Quan hệ với người được chọn`}
          icon={<IconTree className="h-4 w-4" />}
          value={mode}
          onChange={setMode}
          options={[
            { value: "child_of", label: t`${person.full_name} là con của…` },
            {
              value: "parent_of",
              label: t`${person.full_name} là cha / mẹ của…`,
            },
            {
              value: "spouse_of",
              label: t`${person.full_name} là vợ / chồng của…`,
            },
          ]}
        />
        <div className="space-y-1.5">
          <Label htmlFor="ct-link-q"><Trans>Tìm người trong cây</Trans></Label>
          <SearchInput
            id="ct-link-q"
            label={t`Tìm người để nối`}
            placeholder={t`Gõ ít nhất 2 chữ đầu của tên…`}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPicked(null);
            }}
          />
          {!picked && items.length > 0 && (
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
              {items.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    className="w-full p-3 text-left text-sm hover:bg-soft"
                    onClick={() => setPicked(i)}
                  >
                    <span className="block font-medium">{i.full_name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {i.birth_year ?? "?"} – {i.death_year ?? "?"}
                      {i.birth_place ? ` · ${i.birth_place}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {picked && (
            <Callout tone="success" title={t`Đã chọn`}>
              {picked.full_name} · {picked.birth_year ?? "?"} –{" "}
              {picked.death_year ?? "?"}
            </Callout>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ct-link-note"><Trans>Ghi chú</Trans></Label>
          <p className="text-xs text-muted-foreground">
            <Trans>Vì sao bạn nghĩ hai người này có quan hệ? Giúp chủ bên kia duyệt
            nhanh.</Trans>
          </p>
          <TextAreaField id="ct-link-note" label={t`Ghi chú`}>
          <Textarea
            id="ct-link-note"
            maxLength={300}
            placeholder={t`Vd: Theo gia phả giấy, cụ là con thứ ba của ông này`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          </TextAreaField>
        </div>
        <Callout tone="note">
          <Trans>Hệ thống không bao giờ tự nối. Nối sai có thể báo cáo và hoàn tác. Cha
          mẹ phải sinh trước con và không tạo vòng.</Trans>
        </Callout>
        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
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
